import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash,createPublicKey} from 'node:crypto'
import {execFileSync,spawnSync} from 'node:child_process'

export function exercise(dir,report,failure){
 const binary=process.env.CARGO_TARGET_DIR+'/debug/admission'
 const key=execFileSync('openssl',['genpkey','-algorithm','ED25519'])
 const public_key=createPublicKey(key).export({format:'jwk'}).x
 const write=(name,data)=>writeFileSync(dir+'/'+name,data)
 const bytes=Buffer.from('0061736d01000000','hex')
 const sha=b=>createHash('sha256').update(b).digest('hex')
 const reportHash=r=>sha(JSON.stringify(r,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)
  ?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v))
 const now=Math.floor(Date.now()/1000)
 const policy={version:1,reviewed_by:'test-admin',valid_from:now-60,valid_until:now+3600,
  trusted_issuers:['regentic.local.test'],public_key,revoked_keys:[],revoked_assessments:[],
  profile:'SYNTHETIC-POLICY',revision:'1',source_sha256:sha(readFileSync('fixtures/policy.json')),
  scope:'synthetic-only',reviewer:'sam',approved_report:report.id,report_sha256:reportHash(report),artifact:sha(bytes),
  evidence_version:sha(readFileSync(dir+'/proof')),reassessment_after:0}
 const approval={decision:'APPROVE',scope:'synthetic-only',reviewer:'sam'}
 write("current-policy",JSON.stringify(policy))
 write('module',bytes)
 function issue(row,decision=approval,expiry=now+600){
  write('input',JSON.stringify(row))
  write('approval',JSON.stringify(decision))
  return execFileSync(binary,['issue','module','input','approval',String(expiry)],{cwd:dir,input:key,encoding:'utf8'}).trim()
 }
 const original=issue(report)
 write('historical.jwt',original)
 function check(label,token=original,changes={},allow=false){
  write('policy',JSON.stringify({...policy,...changes}))
  if(token!==null)write('jwt',token)
  const res=spawnSync(binary,['verify','module','policy',token===null?'absent':'jwt'],{cwd:dir,encoding:'utf8'})
  assert.equal(res.status,allow?0:1,label+' '+res.stderr)
  assert.equal(res.stdout.trim(),allow?'ADMIT':'DENY',label)
  console.log(label,res.stdout.trim())
 }
 check('R4-A',original,{},true)
 check('R4-B failure',issue(failure),{approved_report:failure.id,report_sha256:reportHash(failure),evidence_version:failure.snapshot})
 const partial={...report,findings:report.findings.slice(1)}
 check('R4-B missing result',issue(partial),{report_sha256:reportHash(partial)})
 check('R4-B absent',null)
 const parts=original.split('.')
 parts[2]=(parts[2][0]==='A'?'B':'A')+parts[2].slice(1)
 check('R4-B invalid signature',parts.join('.'))
 check('R4-B no approval',issue(report,null))
 check('R4-B scope',issue(report,{...approval,scope:'other'}))
 write('module',Buffer.concat([bytes,Buffer.from([0])]))
 check('R4-C bytes')
 write('module',bytes)
 check('R4-C malformed','!')
 check('R4-C expired',issue(report,approval,now-1))
 for(const changes of [{revision:'2'},{trusted_issuers:[]},{revoked_keys:[public_key]},
  {revoked_assessments:[report.id]},{valid_until:now},{revoked_keys:undefined},
  {revoked_assessments:undefined},{evidence_version:'0'.repeat(64)}])
  check('R4-C '+Object.keys(changes)[0],original,changes)
 check('R4-D reassess',readFileSync(dir+'/historical.jwt','utf8'),{version:2,revision:'2',source_sha256:sha(readFileSync('fixtures/policy-v2.json'))})
 check('R4-D cutoff',original,{version:2,reassessment_after:now+300})
 assert.equal(readFileSync(dir+'/historical.jwt','utf8'),original)
 assert.deepEqual(JSON.parse(readFileSync(dir+'/report.json')),report)
}

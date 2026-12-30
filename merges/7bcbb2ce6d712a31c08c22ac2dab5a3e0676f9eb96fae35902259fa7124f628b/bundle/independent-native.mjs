import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {randomBytes,randomUUID,randomInt,createHash} from 'node:crypto'
import {chmodSync,writeFileSync,readFileSync,watch} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {isDeepStrictEqual as equal} from 'node:util'
const bin='/work/target/debug/regentic',home='/tmp/service',url='http://127.0.0.1:4173',B=Number(process.argv[2])||randomInt(10001,55000)
const hash=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex')
const log=(event,fields={})=>console.log(JSON.stringify({time:new Date().toISOString(),event,...fields}))
let proc
async function stop(){if(proc&&proc.exitCode===null&&!proc.signalCode){const exit=once(proc,'exit');proc.kill('SIGKILL');await exit}}
async function boot(){await stop();proc=spawn(bin,['serve'],{stdio:'ignore'});for(let i=0;i<100;i++){try{if((await fetch(url)).ok)return}catch{}await delay(50)}throw Error('boot')}
const key=()=>randomBytes(32).toString('hex')
async function client(){
 const workspace=randomUUID(),owner=key(),other=key(),reviewer=key(),file=home+'/'+workspace+'.json'
 const send=async(op,fields={},token=owner)=>{
   const r=await fetch(url+'/api',{method:'POST',headers:{origin:url,'content-type':'application/json'},body:JSON.stringify({workspace,key:token,op,...fields}),signal:AbortSignal.timeout(5000)})
   return r.json()
 }
 const get=async(...args)=>{const r=await send(...args); if(r.error||r.locked)throw Error(r.error||'locked');return r}
 const view=async()=> (await get('view')).invoice
 const act=async(action,fields={},token=owner)=>get('invoice',{version:(await view())?.version??null,action,...fields},token)
 const rev=(action,fields={})=>act(action,fields,reviewer)
 const cli=(...args)=>JSON.parse(execFileSync(bin,['invoice',...args],{env:{...process.env,REG_TOKEN:owner,REG_WORKSPACE:workspace},stdio:['ignore','pipe','pipe'],timeout:5000}))
 await view()
 return {get,send,act,view,rev,cli,file,owner,reviewer,other}
}
const ids=['cutoff'+B,'permit'+B,'human'+B],evidence={invoice:'inv-'+B,subject:'private-'+B,amount:B,consent:true,consentSubject:'private-'+B,note:'test note'}
async function project(){
 const c=await client()
 await c.act('create',{name:'Audit '+B})
 await c.act('submit',{limit:B,policyId:'tmp-'+B,ids,evidence})
 await c.get('join',{invite:(await c.get('invite')).invite},c.reviewer)
 await c.rev('approve',{reason:'approved'})
 return c
}
let errors=0
async function test(name,f){try{await f();log(name,{completed:true})}catch(e){errors++;log(name,{error:e.code||'exception',line:e.stack.split('\n').find(s=>s.includes('fresh.mjs')),diagnostic:e.code?'see step':e.message.slice(0,85)})}}
await boot()
log('start',{bound:B})
try{
await test('A01',async()=>{
 const c=await project(),policies=[1,2].map(n=>({original:'policy '+n,digest:hash('policy '+n),revision:n,approval:'reviewer-'+n}))
 const history=[{run:1,finding:'PASS'},{run:2,finding:'FAIL'}]
 const cli={id:'shared',version:1,sources:policies.map(x=>({...x,sha256:x.digest})),runs:history}
 const studio={projects:[{id:'shared',policies,runs:history}]}
 const files=[{name:'cli',raw:JSON.stringify(cli)+'\n'},{name:'studio',raw:JSON.stringify(studio)+'\n'}]
 const action=async action=>(await c.get('archive',{action,files})).archive
 const backup=await action('backup')
 const blocked=await c.send('archive',{action:'migrate'})
 log('A01 conflict',{detected:backup.conflicts,refused:!!blocked.error,unchanged:hash((await c.get('view')).archive)===hash(backup)})
 assert(blocked.error)
 await action('separate')
 const first=await action('migrate'),second=await action('migrate')
 assert.deepEqual(first.copies,second.copies)
 assert.deepEqual(second.copies.map(x=>x.records),[cli,studio])
 const restored=await action('restore')
 await boot()
 const current=await c.get('view')
 assert.deepEqual(current.archive.files,backup.files)
 log('A01 restore',{original:files.map(x=>hash(x.raw)),copies:first.copies.map(x=>x.digest),migratedTwice:hash(first.copies)===hash(second.copies),backupUnchanged:hash(backup.files)===hash(current.archive.files),copiesAfterRestore:restored.copies,active:current.archive.active,reopenedProjects:current.projects.length,restoredHistoricalProject:current.projects.some(x=>x.id==='shared')})
})
await test('A01 native archives',async()=>{
 const src=await client()
 const demo=await src.get('demo')
 await src.get('join',{invite:(await src.get('invite')).invite},src.reviewer)
 const policy=demo.projects[0].policies[1].digest
 await src.get('decision',{digest:policy,approve:true,reason:'test',index:1},src.reviewer)
 await src.get('run',{digest:policy,confirmed:true})
 const studio=readFileSync(src.file,'utf8')
 const cmd=(token,...args)=>execFileSync(bin,['/tmp/legacy',...args],{encoding:'utf8',stdio:['ignore','pipe','pipe'],env:{...process.env,REG_TOKEN:token}}).trim()
 const owner=cmd('','init','owner'),reviewer=cmd(owner,'designate','sam','auditor','retention')
 for(const rev of ['1','2']){
   cmd(owner,'import',rev==='1'?'fixtures/policy.json':'fixtures/policy-v2.json','synthetic-only','team')
   cmd(reviewer,'catalogue','SYNTHETIC-POLICY',rev,'SYN-RET@1,SYN-APP@1','sam','reviewed','sufficient')
 }
 const cli=readFileSync('/tmp/legacy/project.json','utf8')
 const dest=await client()
 const files=[{name:'cli',raw:cli},{name:'studio',raw:studio}]
 const archive=async action=>(await dest.get('archive',{action,files})).archive
 const before=await archive('backup')
 const migrated=await archive('migrate')
 assert.deepEqual(migrated.copies,(await archive('migrate')).copies)
 assert.deepEqual((await archive('restore')).files,before.files)
 await boot()
 const reopened=await dest.get('view')
 await stop()
 const [projectCopy,studioCopy]=reopened.archive.files.map(x=>x.raw)
 writeFileSync('/tmp/legacy/project.json',projectCopy)
 writeFileSync(src.file,studioCopy)
 await boot()
 const exported=JSON.parse(cmd(owner,'export'))
 const oldWorkspace=(await src.get('view')).projects
 log('A01 native file restore',{cliByteEqual:cli===projectCopy,studioByteEqual:studio===studioCopy,reopenedCliSources:exported.sources.length,reopenedStudioPolicies:oldWorkspace[0].policies.length,historyUnchanged:equal(oldWorkspace[0].runs,JSON.parse(studio).projects[0].runs)})
 assert.equal(cli,projectCopy)
 assert.equal(studio,studioCopy)
 assert.deepEqual(exported.sources,JSON.parse(cli).sources)
 assert.deepEqual(oldWorkspace,JSON.parse(studio).projects)
 log('A01 genuine snapshots',{sourcePolicyCounts:[JSON.parse(cli).sources.length,JSON.parse(studio).projects[0].policies.length],originalRuns:JSON.parse(studio).projects[0].runs.length,unchanged:files.every((f,i)=>f.raw===reopened.archive.files[i].raw),restoredProjectCount:reopened.projects.length,legacyStillOpens:(await src.get('view')).projects.length})
})
await test('A03',async()=>{
 const c=await project(),oracle=['PASS','PASS','FAIL','INSUFFICIENT_EVIDENCE','INSUFFICIENT_EVIDENCE','PASS','PASS','PASS']
 let old=[]
 for(let cycle=0;cycle<2;cycle++)for(const [i,amount] of [B-1,B,B+1,undefined,'12',0,B,B].entries()){
   if(i||cycle){await c.act('revise');await c.act('submit',{limit:B,policyId:'tmp-'+B,ids,evidence});await c.rev('approve',{reason:'policy'})}
   const data={...evidence,amount}
   if(i===5)delete data.consent
   if(i===6)data.consentValidUntil=1
   if(i===7)data.consentSubject='other'
   writeFileSync('/tmp/e.json',JSON.stringify(data))
   c.cli('upload','/tmp/e.json')
   await c.rev('evidence')
   const ready=readFileSync(c.file)
   const one=(await c.act('run')).invoice
   const raw=one.findings
   assert.equal(one.policy.id,'tmp-'+B)
   await stop()
   writeFileSync(c.file,ready)
   await boot()
   const twin=(await c.act('run')).invoice
   assert.deepEqual(twin.findings,raw)
   assert.deepEqual(twin.approvals,one.approvals)
   assert.deepEqual(twin.policy,one.policy)
   assert.deepEqual(twin.evidence,one.evidence)
   await c.rev('decide',{result:'PASS',reason:'manual review'})
   const report=c.cli('report'),verdicts=report.findings.map(x=>x.result)
   const expected=[oracle[i],i>=5?'INSUFFICIENT_EVIDENCE':'PASS','PASS']
   assert.deepEqual(verdicts,expected)
   assert.deepEqual(raw.slice(0,2),report.findings.slice(0,2))
   const pin=hash([data,B,ids,report.findings])
   if(cycle)assert.equal(old[i],pin)
   old[i]=pin
   log('A03 oracle',{samePinnedFindings:true,stateSha:hash(ready.toString()),policy:one.policy.id,cycle,i,amount:amount??'missing',expected,verdicts,pin})
 }
 const z=await client()
 await z.act('create',{name:'missing limit'})
 for(const limit of [undefined,'42']){const r=await z.send('invoice',{action:'submit',version:(await z.view()).version,ids,limit,evidence});log('A03 missing or malformed authorized limit',{limit:limit??'absent',denied:!!r.error});assert(r.error)}
})
await test('A04 invoice',async()=>{
 const c=await project()
 await c.rev('evidence')
 const pending=(await c.act('run')).invoice
 assert.equal(pending.findings[2].result,'MANUAL_REVIEW')
 for(const token of [c.owner,c.other]){
   const r=await c.send('invoice',{action:'decide',version:pending.version,result:'PASS',reason:'forbidden'},token)
   assert(r.error||r.locked)
 }
 const run=(await c.rev('decide',{result:'FAIL',reason:'incomplete proof'})).invoice.history[0]
 assert.equal(run.decision.reason,'incomplete proof')
 assert.equal(run.findings[2].result,'FAIL')
 log('A04 manual review',{initial:pending.findings[2].result,ownerAndStrangerDenied:true,decision:run.decision.result,rationaleRetained:true,actorBound:!!run.decision.actor})
})
await test('A04 binding',async()=>{
 const call=(token,...args)=>execFileSync(bin,['/tmp/revisions',...args],{encoding:'utf8',stdio:['ignore','pipe','pipe'],env:{...process.env,REG_TOKEN:token}}).trim()
 const owner=call('','init','owner'),reviewer=call(owner,'designate','sam','auditor','retention')
 const file='/tmp/snapshot.json',policy='SYNTHETIC-POLICY'
 const snapshot=JSON.stringify({fixture_scope:'synthetic-only',evaluation_at:'2026-12-01T12:00:00Z',retention:[{case:'fresh-'+B,created:'2026-11-01',deleted:'2026-11-10',evidence_valid_until:'2027-03-01T12:00:00Z'}]})
 writeFileSync(file,snapshot)
 call(owner,'import','fixtures/policy.json','synthetic-only','team')
 const bind=(actor,n,method)=>call(actor,'review-target',policy,'1','SYN-RET@'+n,'retention',method,file,'v1','sam','reason')
 const approve=n=>call(reviewer,'approve',policy,'1','SYN-RET@'+n,'sam','reviewed','sufficient')
 const assess=pin=>JSON.parse(call(owner,'assess',pin,file))
 assert.throws(()=>bind(reviewer,1,'exclude'))
 approve(1)
 assert.throws(()=>bind(owner,1,'exclude'))
 const exclusion=assess(bind(reviewer,1,'exclude'))
 assert.equal(exclusion.results[0].verdict,'NOT_APPLICABLE')
 const pin=bind(reviewer,1,'retention-days')
 const invalid=key()
 let exportAllowed=false,assessmentAllowed=false
 try{exportAllowed=JSON.parse(call(invalid,'export')).sources.length>0}catch{}
 try{assessmentAllowed=JSON.parse(call(invalid,'assess',pin,file)).results?.length>0}catch{}
 log('A06 legacy local CLI',{wrongTokenExportsPolicy:exportAllowed,wrongTokenAssesses:assessmentAllowed})
 const denials=[]
 for (const secret of [invalid,'']) for(const args of [['export'],['assess',pin,file],['replay-target',pin,file]]) {
  try{call(secret,...args);denials.push(false)}catch(err){denials.push(err.status!==0&&/unauthorised/.test(String(err.stderr)))}
 }
 log('A06 wrong and empty tokens',{denials})
 const old=assess(pin)
 call(owner,'revise',policy,'1','SYN-RET@1','changed-scope','new-team','manual','interpret differently','strict proof')
 assert.throws(()=>bind(reviewer,2,'manual'))
 approve(2)

 assert.throws(()=>bind(reviewer,2,'manual'))
 log('A04 changed scope rejects old snapshot',{denied:true})
 const oldAtNewScope=assess(pin)
 log('A04 old binding after scope revision',{verdict:oldAtNewScope.results?.[0].verdict||oldAtNewScope.verdict,stale:!!oldAtNewScope.stale})
 call(owner,'revise',policy,'1','SYN-RET@2','synthetic-only','new-team','manual','new interpretation','stricter proof')
 approve(3)
 const newer=assess(bind(reviewer,3,'manual'))
 const replay=assess(pin)
 log('A04 same source',{draftAndOwnerDenied:true,exclusion:exclusion.results[0].verdict,sameSource:old.results[0].binding.source_sha256===newer.results[0].binding.source_sha256,old:old.results[0].verdict,new:newer.results[0].verdict,oldAfterRevision:replay.results?.[0].verdict||replay.verdict,oldReportUnchanged:hash(old)===hash(replay),stale:replay.verdict==='BLOCKED'||!!replay.stale})
 const hist=JSON.parse(call(owner,'replay-target',pin,file))
 log('A04 historical replay',{historical:hist.historical_only,stale:hist.stale,verdict:hist.results?.[0].verdict,identical:equal(hist.results,old.results)})
 writeFileSync(file,snapshot+' ')
 const changed=JSON.parse(call(owner,'replay-target',pin,file))
 log('A04 changed bytes',{status:changed.verdict,basis:changed.basis})
})
await test('A06 permissions',async()=>{
 const c=await project(),foreign=await project()
 await c.rev('evidence');await c.act('run');await c.rev('decide',{result:'PASS',reason:'approved'})
 const before=hash(readFileSync(c.file).toString())
 const checks=[]
 for(const [op,body,token] of [['view',{},foreign.owner],['archive',{action:'backup',files:[]},foreign.owner],['invoice',{action:'export'},foreign.owner],['invoice',{action:'export',version:(await c.view()).version},c.reviewer],['archive',{action:'restore'},c.reviewer]]){
 const r=await c.send(op,body,token)
 checks.push({op,role:token===foreign.owner?'foreign':'reviewer',denied:!!(r.error||r.locked),disclosed:Object.keys(r).filter(k=>!['locked','error'].includes(k))})
 }
 const unauthorized=await c.send('invoice',{action:'run',version:1})
 const after=hash(readFileSync(c.file).toString())
 log('A06 access',{checks,before,after,staleVersionDenied:!!unauthorized.error})
 assert.equal(before,after);assert(checks.every(x=>x.denied&&!x.disclosed.length))
})
await test('A06 failure',async()=>{
 const c=await project()
 const initial=await c.view()
 const op={action:'upload',version:initial.version,requestId:randomUUID(),evidence:{...evidence,amount:B+1}}
 const fail=async(operation,label)=>{
   const before=hash(readFileSync(c.file).toString())
   chmodSync(home,0o500)
   let denied=false
   try {const r=await c.send('invoice',operation);denied=!!r.error} catch {denied=true} finally {chmodSync(home,0o700)}
   await boot()
   const after=hash(readFileSync(c.file).toString())
   const state=await c.view()
   log('A06 write fault',{label,denied,before,after,stage:state.stage,history:state.history.length})
   assert(denied);assert.equal(before,after)
 }
 await fail(op,'upload')
 const one=(await c.get('invoice',op)).invoice
 await boot()
 const two=await c.send('invoice',op)
 assert.deepEqual(await c.view(),one)
 log('A06 identical replay',{version:one.version,refused:!!two.error,delta:one.audit.length-initial.audit.length,unchanged:true})
 await c.rev('evidence')
 const assessment={action:'run',version:(await c.view()).version,requestId:randomUUID()}
 await fail(assessment,'assessment')
 const first=(await c.get('invoice',assessment)).invoice
 await boot()
 const repeated=await c.send('invoice',assessment)
 assert.deepEqual(await c.view(),first)
 log('A06 assessment replay',{stage:first.stage,first:first.findings[0].result,history:first.history.length,repeatedDenied:!!repeated.error,unchanged:true})
 await c.rev('decide',{result:'FAIL',reason:'reviewed'})
 const report=c.cli('report')
 await boot()
 assert.deepEqual(c.cli('report'),report)
 log('A06 historical report',{identical:true,digest:hash(report)})
})
await test('A06 interruption',async()=>{
 const c=await project()
 const start=await c.view()
 const op={action:'upload',version:start.version,requestId:randomUUID(),evidence:{...evidence,note:'x'.repeat(240000)}}
 const pid=proc
 const exit=once(pid,'exit')
 let observed=false
 const watcher=watch(home,(kind,file)=>{if(kind==='rename'&&file?.startsWith(c.file.split('/').at(-1).split('.')[0]+'.')&&!file.endsWith('.json')){observed=true;pid.kill('SIGKILL')}})
 try {await c.send('invoice',op)}catch{}
 if(!observed){await delay(150);if(!observed)pid.kill('SIGKILL')}
 const [,signal]=await exit
 watcher.close()
 await boot()
 const recovered=await c.view()
 const response=await c.send('invoice',op)
 const end=await c.view()
 log('A06 interruption',{observedTemporaryWrite:observed,signal,start:start.version,recovered:recovered.version,final:end.version,secondRefused:!!response.error,delta:end.audit.length-start.audit.length,history:end.history.length,exactEvidence:equal(end.evidence,op.evidence)})
 assert(observed);assert.equal(end.version,start.version+1);assert.deepEqual(end.evidence,op.evidence)
})
} finally {await stop()}
log('finish',{errors})
if(errors)process.exitCode=1

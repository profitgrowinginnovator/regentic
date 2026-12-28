import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {createServer} from 'node:http'
import {tmpdir} from 'node:os'
import {resolve} from 'node:path'

const root=resolve(process.argv[2]), file=root+'/reviews.json'
const read=p=>fs.readFileSync(p,'utf8'), sha=s=>createHash('sha256').update(s).digest('hex')
const state=fs.existsSync(file)?JSON.parse(read(file)):{history:[],drafts:[]}
const check=x=>{if(!x) throw Error('Unavailable or invalid')}
const mappings=[['SYN-RET@1','retention','retention-days'],['SYN-APP@1','approvals','prior-human']]
const policy='SYNTHETIC-POLICY'
function archive(d){
  const dir=fs.mkdtempSync(tmpdir()+'/idea-')
  try{
    const files=[]
    function add(path,data){
      const body=typeof data==='string'?data:JSON.stringify(data,null,2)
      fs.writeFileSync(dir+'/'+path,body)
      files.push({path,bytes:Buffer.byteLength(body),sha256:sha(body)})
    }
    add('START.md','Review IDEA.md and evidence.json locally. Human review required before implementation.')
    add('IDEA.md',d.goal+'\nClause '+d.clause+' • '+d.requirement+'\nReviewer '+d.approved+'\nSee evidence.json for the observed failure.')
    add('ACCEPTANCE.md',d.acceptance)
    add('idea.json',{id:d.id,target_repository:d.repository,goal:d.goal,acceptance_ids:['RET-1'],production_access:false,independent_review:'required'})
    add('evidence.json',d)
    add('attachment-manifest.json',{version:'1.0',files})
    return execFileSync('zip',['-q','-','START.md','IDEA.md','ACCEPTANCE.md','idea.json','evidence.json','attachment-manifest.json'],{cwd:dir})
  }finally{fs.rmSync(dir,{recursive:true})}
}
function action({op,token='',rev,name,records,id,repository}){
  const run=(...args)=>execFileSync(process.env.REG_BIN||'target/debug/regentic',[root,...args],{env:{...process.env,REG_TOKEN:token},encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
  const db=JSON.parse(read(root+'/project.json'))
  const owner=()=>check(token && sha(token)===db.owner_key)
  const reviewer=()=>check(name && name!==db.owner && db.keys[name]===sha(token))
  const sources=db.sources.filter(s=>s.policy_id===policy)
  const source=sources.find(s=>s.revision===rev)
  const draft=state.drafts.find(d=>d.id===id)
  const report=state.history.find(r=>r.id===id)
  const stale=r=>r.findings.some(f=>db.stale?.[f.pin]!=null)||sources.some(s=>Number(s.revision)>Number(r.revision))||state.history.at(-1).snapshot!==r.snapshot
  const path=root+'/snapshot-'+sha(records||'')
  switch(op){
    case 'view':
      return {project:root.split('/').pop(),owner:db.owner,policies:['1','2'].map(v=>JSON.parse(read(v==='1'?'fixtures/policy.json':'fixtures/policy-v2.json'))),mappings,
        history:state.history.map(r=>({...r,stale:stale(r)})),drafts:state.drafts}
    case 'import':
      check(['1','2'].includes(rev))
      run('import',rev==='1'?'fixtures/policy.json':'fixtures/policy-v2.json','synthetic-only',db.owner)
      break
    case 'assess':{
      reviewer()
      check(['1','2'].includes(rev)&&source.sha256===sha(read(rev==='1'?'fixtures/policy.json':'fixtures/policy-v2.json')))
      const data=JSON.parse(records)
      for(const [,group] of mappings) for(const row of data[group]){
        check(/^[a-z0-9-]{1,50}$/.test(row.case))
        for(const key of ['created','deleted']) if(row[key]!=null) check(typeof row[key]==='string'&&/^\d{4}-\d\d-\d\d$/.test(row[key]))
      }
      if(!fs.existsSync(path))fs.writeFileSync(path,records,{flag:'wx',mode:0o600})
      check(read(path)===records)
      run('catalogue',policy,rev,mappings.map(m=>m[0]).join(','),name,'Reviewed synthetic clauses','Manual approval of listed mappings')
      const counts={},findings=[]
      for(const mapping of mappings){
        const pin=run('review-target',policy,rev,...mapping,path,sha(records),name,'Authorised synthetic snapshot only')
        const result=JSON.parse(run('assess',pin,path))
        for(const {observed,...row} of result.results){
          counts[row.verdict]=(counts[row.verdict]||0)+1
          findings.push({...row,pin,limitations:result.limitations,applicability:'Applicable to reviewed synthetic scope',
            record:{created:observed.created,deleted:observed.deleted,approvalPresent:!!observed.approval}})
        }
      }
      const body={schema:'regentic.report.v1',project:root.split('/').pop(),revision:rev,rights:source.rights,snapshot:sha(records),counts,findings}
      if(!state.history.some(r=>r.id===sha(JSON.stringify(body))))state.history.push({...body,id:sha(JSON.stringify(body))})
      break
    }
    case 'draft':{
      owner()
      check(report&&!stale(report)&&/^[\w.-]+(\/[\w.-]+)?$/.test(repository)&&typeof repository==='string')
      const failure=report.findings.find(f=>f.case===name&&f.verdict==='FAIL'&&f.binding.method==='retention-days')
      const rule=failure.binding.expected
      const proposal={repository,report:id,author:db.owner,rights:report.rights,failure,clause:rule.clause,requirement:rule.description,
        goal:'Correct deletion scheduling for '+name+' to satisfy '+rule.description,
        acceptance:'RET-1 '+rule.description+' Replay a corrected copy under the original control. Preserve original FAIL and all other outcomes.'}
      proposal.id='RET-'+sha(JSON.stringify(proposal))
      if(!state.drafts.some(d=>d.id===proposal.id))state.drafts.push(proposal)
      break
    }
    case 'approve':
      reviewer()
      check(!draft.approved&&draft.author!==name&&!stale(state.history.find(r=>r.id===draft.report)))
      draft.approved=name
      break
    case 'zip':
      owner()
      check(draft.approved&&!stale(state.history.find(r=>r.id===draft.report)))
      return archive(draft)
    default:throw Error()
  }
  fs.writeFileSync(file+'.new',JSON.stringify(state),{mode:0o600})
  fs.renameSync(file+'.new',file)
  return {}
}
export function handler(port){return async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'")
  try{
    check(req.headers.host==='127.0.0.1:'+port)
    if(req.method==='GET'&&['/','/dashboard.js'].includes(req.url)){
      res.setHeader('Content-Type',req.url==='/'?'text/html; charset=utf-8':'text/javascript')
      return res.end(read(req.url==='/'?'dashboard.html':'dashboard.js'))
    }
    check(req.method==='POST'&&req.headers.origin==='http://'+req.headers.host&&req.headers['content-type']==='application/json')
    let body=''
    req.setEncoding('utf8')
    for await(const chunk of req){body+=chunk;check(body.length<100000)}
    const result=action(JSON.parse(body))
    res.end(Buffer.isBuffer(result)?result:JSON.stringify(result))
  }catch{res.writeHead(403).end('Check credentials, imported revision, evidence and approval status.')}
}}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
const server=createServer((req,res)=>handler(server.address().port)(req,res))
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port))
}
import {pathToFileURL} from "node:url"

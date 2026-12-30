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
 return {workspace,get,send,act,view,rev,cli,file,owner,reviewer,other}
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
 await dest.get("demo")
 const existing=(await dest.get("view")).projects
 await dest.get("join",{invite:(await dest.get("invite")).invite},dest.reviewer)
 const files=[{name:'cli',raw:cli},{name:'studio',raw:studio}]
 const archive=async action=>(await dest.get('archive',{action,files})).archive
 const before=await archive('backup')
 const migrated=await archive('migrate')
 assert.deepEqual(migrated.copies,(await archive('migrate')).copies)
 assert.deepEqual((await archive('restore')).files,before.files)
 await boot()
 const expected=JSON.parse(studio).projects[0]
 const cliExpected=JSON.parse(cli)
 async function check(label){
   const r=await dest.get('view')
   const recovered=r.projects.filter(p=>p.recoveredFrom)
   const old=recovered.find(p=>p.recoveredFrom.startsWith('studio/'))
   const legacy=recovered.find(p=>p.recoveredFrom.startsWith('cli/'))
   assert.equal(r.projects.length,existing.length+2)
   assert.equal(new Set(recovered.map(x=>x.recoveredFrom)).size,2)
   assert.deepEqual(r.projects.filter(p=>!p.recoveredFrom),existing)
   assert.deepEqual(old.runs,expected.runs)
   assert.deepEqual(old.policies,expected.policies)
   assert.deepEqual(legacy.policies,cliExpected.sources)
   assert.deepEqual(r.archive.files,before.files)
   assert.equal(r.archive.restored,true)
   assert.equal(r.archive.active,false)
   log('restored',{label,recovered:recovered.length,identities:recovered.map(x=>x.recoveredFrom),existing:existing.length,policyCounts:[legacy.policies.length,old.policies.length],runs:old.runs.length,original:hash(expected.runs),restored:hash(old.runs),fields:Object.keys(old.runs[0]),unchanged:true})
 }
 await check('first restart')
 for(let i=0;i<2;i++){await archive('restore');await check('repeated restore '+i)}
 await boot()
 await check('second restart')
 const ownerView=await dest.get('view')
 const reviewerView=await dest.get('view',{},dest.reviewer)
 assert.deepEqual(reviewerView.projects,existing)
 assert.equal(reviewerView.archive,null)
 for(const token of [src.owner,src.reviewer,dest.other]){
   const r=await dest.send('view',{},token)
   assert.deepEqual(r,{locked:true})
 }
 const denied=await dest.send('archive',{action:'restore'},dest.reviewer)
 assert(denied.error)
 const write=await dest.send('save',{project:existing.length+1},dest.owner)
 assert(write.error)
 assert.deepEqual(await dest.get('view'),ownerView)
 assert.equal(readFileSync(src.file,'utf8'),studio)
 assert.equal(readFileSync('/tmp/legacy/project.json','utf8'),cli)
 log('isolation',{hiddenFromReviewer:true,foreignAndOriginalCredentialsRejected:3,restoreDenied:true,editDenied:true,viewUnchanged:true,filesUnchanged:true})
 const {createRequire}=await import('node:module')
 const {chromium}=createRequire(import.meta.url)('/opt/ux/node_modules/playwright-core')
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']})
 try{
   for(const [role,credential] of [['owner',dest.owner],['reviewer',dest.reviewer]]){
     const page=await browser.newPage()
     page.setDefaultTimeout(5000)
     await page.addInitScript(([workspace,key])=>{localStorage.invoiceWorkspace=workspace;localStorage.invoiceKey=key},[dest.workspace,credential])
     await page.goto(url,{waitUntil:'networkidle'})
     const title=page.getByRole('heading',{name:'Restored projects'})
     if(role==='owner'){
       await title.waitFor()
       const history=title.locator('..')
       const projects=history.locator(':scope > details')
       assert.equal(await projects.count(),2)
       const old=projects.filter({hasText:'studio/'}).first()
       await old.locator(':scope > summary').click()
       const finding=old.locator('summary').filter({hasText:'Historical run 1'}).first()
       await finding.click()
       const pre=finding.locator('..').locator('pre')
       await pre.waitFor({state:'visible'})
       const shown=JSON.parse(await pre.textContent())
       assert.deepEqual(shown,expected.runs[0])
       log('browser owner',{visible:true,identical:true,runDigest:hash(shown),projectCount:await projects.count()})
     }else{
       assert.equal(await title.count(),0)
       assert.equal(await page.getByText('Historical run 1').count(),0)
       log('browser reviewer',{restoredHistoryVisible:false})
     }
     await page.close()
   }
 }finally{await browser.close()}
})
}finally{await stop()}
log('finish',{errors})
if(errors)process.exitCode=1

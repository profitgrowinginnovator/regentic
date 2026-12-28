import fs from 'node:fs'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
const [tmp,owner,sam]=process.argv.slice(2)
const read=p=>fs.readFileSync(tmp+'/'+p,'utf8')
for(let i=0;i<100&&!read('url').trim();i++)await new Promise(done=>setTimeout(done,50))
const url=read('url').trim()
let fetch=globalThis.fetch
if(process.platform==='darwin'){
 process.argv[2]=tmp+'/web'
 const {handler}=await import('../studio.mjs')
 fetch=async(url,options={})=>{
  let response
  await handler(8181)({method:options.method||'GET',url:'/',headers:{host:new URL(url).host,...options.headers},setEncoding(){},async *[Symbol.asyncIterator](){yield options.body}},
   {status:200,setHeader(){},writeHead(status){this.status=status;return this},end(body){response=new Response(body,{status:this.status})}})
  return response
 }
}
assert.match(await (await fetch(url)).text(),/Assessment history/)
async function call(op,token,extra={},status=200,origin=url){
 const res=await fetch(url,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({op,token,name:'sam',rev:'1',...extra})})
 assert.equal(res.status,status,op)
 if(status===200)return op==='zip'?Buffer.from(await res.arrayBuffer()):res.json()
}
const view=()=>call('view',owner)
const records=read('seven')
await call('import',owner,{},403,'https://example.invalid')
await call('import',owner)
await call('assess',owner,{records},403)
await call('assess',sam,{records})
const [r]=(await view()).history
assert.deepEqual(r.counts,{PASS:2,FAIL:1,INSUFFICIENT_EVIDENCE:4})
assert(!JSON.stringify(r).includes('synthetic-reviewer'))
for(const pin of new Set(r.findings.map(f=>f.pin))){
 const result=JSON.parse(execFileSync(process.env.REG_BIN||process.env.CARGO_TARGET_DIR+'/debug/regentic',[tmp+'/web','assess',pin,tmp+'/seven']))
 for(const {observed,...row} of result.results){
  const {record,applicability,limitations,pin:p,...match}=r.findings.find(f=>f.pin===pin&&f.case===row.case)
  assert.deepEqual(match,row)
  assert.equal(limitations,result.limitations)
 }
}
await call('draft',owner,{id:r.id,name:'timely-25',repository:'example'},403)
await call('draft',owner,{id:r.id,name:'late-31',repository:'example'})
const [{id}]=(await view()).drafts
await call('zip',owner,{id},403)
await call('approve',owner,{id},403)
await call('approve',sam,{id})
fs.writeFileSync(tmp+'/idea.zip',await call('zip',owner,{id}))
const extract=file=>execFileSync('unzip',['-p',tmp+'/idea.zip',file]).toString()
assert.match(extract('ACCEPTANCE.md'),/30 days/)
assert.equal(JSON.parse(extract('evidence.json')).clause,'1')
assert.equal(JSON.parse(extract('attachment-manifest.json')).files.length,5)
const copy=JSON.parse(records)
copy.retention[1].deleted='2026-10-31'
await call('assess',sam,{records:JSON.stringify(copy)})
const [old,corrected]=(await view()).history
assert.deepEqual(old,{...r,stale:true})
assert.equal(read('web/snapshot-'+r.snapshot),records)
assert.equal(corrected.findings[1].verdict,'PASS')
await call('import',owner,{rev:'2'})
assert((await view()).history[1].stale)
await call('assess',sam,{records,rev:'2'})
assert.equal((await view()).history[2].findings[0].verdict,'FAIL')
console.log('HTTP review, replay, approval boundaries, ZIP, history and revision change passed')
delete r.stale
fs.writeFileSync(tmp+'/report.json',JSON.stringify(r))
const replay=()=>execFileSync(process.execPath,['replay.mjs',tmp+'/web',tmp+'/report.json',tmp+'/seven'],{stdio:'pipe'})
console.log(replay().toString())
fs.writeFileSync(tmp+'/report.json',JSON.stringify({...r,counts:{PASS:7}}))
assert.throws(replay)

// Use a fresh snapshot with one passing case per mandatory control.
const data=JSON.parse(records)
const proof=JSON.stringify({...data,retention:data.retention.slice(0,1),approvals:data.approvals.slice(0,1)})
await call('assess',sam,{records:proof})
const pass=(await view()).history.at(-1)
delete pass.stale
assert.deepEqual(pass.counts,{PASS:2})
fs.writeFileSync(tmp+'/proof',proof)
fs.writeFileSync(tmp+'/report.json',JSON.stringify(pass))
execFileSync(process.execPath,['replay.mjs',tmp+'/web',tmp+'/report.json',tmp+'/proof'])
// Keep original bytes and source revision while changing reviewed metadata.
const cli=(token,...args)=>execFileSync(process.env.REG_BIN,[tmp+'/web',...args],
 {env:{...process.env,REG_TOKEN:token},encoding:'utf8',stdio:'pipe'})
const policy='SYNTHETIC-POLICY'
const pin=pass.findings[0].pin
for(const revision of [2,3]){
 cli(owner,'revise',policy,'1','SYN-RET@'+(revision-1),'changed-scope','team','manual',revision===2?'first':'updated','timestamps')
 cli(sam,'approve',policy,'1','SYN-RET@'+revision,'sam','reviewed','confirmed')
 const result=JSON.parse(cli(owner,'assess',pin,tmp+'/proof'))
 assert.equal(result.verdict,'BLOCKED')
 assert.match(result.basis,/STALE/)
 assert.equal(result.results,undefined)
 assert.throws(()=>cli(sam,'review-target',policy,'1','SYN-RET@1','retention','retention-days',tmp+'/proof','v1','sam','again'))
 assert.equal(JSON.parse(cli(owner,'assess',pass.findings[1].pin,tmp+'/proof')).results[0].verdict,'PASS')
 execFileSync(process.execPath,['replay.mjs',tmp+'/web',tmp+'/report.json',tmp+'/proof'])
}
const {exercise}=await import('./signed.mjs')
exercise(tmp,pass,r)

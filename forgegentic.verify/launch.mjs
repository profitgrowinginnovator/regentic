import assert from 'node:assert/strict'
import {execFileSync, spawn, spawnSync} from 'node:child_process'
import {mkdtempSync, cpSync, readFileSync} from 'node:fs'
import {randomBytes,randomUUID} from 'node:crypto'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {once} from 'node:events'

setTimeout(()=>{throw Error("launch timeout")},30000).unref()
const binary=resolve(process.argv[2])
const version=readFileSync('Cargo.toml','utf8').match(/^version\s*=\s*"([\d.]+)"/m)[1]
const cwd=mkdtempSync(join(tmpdir(),'launch-'))
const env={...process.env,REGENTIC_HOME:join(cwd,'new')}
const url='http://127.0.0.1:4173'
const workspace=randomUUID(), key=randomBytes(32).toString('hex')
let invoiceId, original, partial
async function action(op,origin=url,extra={},expected=200) {
  const r=await fetch(url+'/api',{method:'POST',headers:{origin,'content-type':'application/json'},
    body:JSON.stringify({workspace,key,op,...extra})})
  assert.equal(r.status,origin===url?expected:404)
  return r.text()
}
for(const arg of ['--version','help','doctor'])
  assert(execFileSync(binary,[arg],{cwd,env,encoding:'utf8'}).includes('Regentic '+version+' '))
for(const cmd of ['demo','serve','restore']){
  if(cmd==='restore'){
    const copy=join(cwd,'restored')
    cpSync(env.REGENTIC_HOME,copy,{recursive:true})
    env.REGENTIC_HOME=copy
  }
  const child=spawn(binary,[cmd==='demo'?'demo':'serve'],{cwd,env,stdio:['ignore','pipe','inherit']})
  const exit=once(child,'exit')
  try{
    const line=await Promise.race([once(child.stdout,'data'),exit.then(()=>{throw Error('early exit')})])
    assert(String(line[0]).includes(url+'/'))
    assert((await fetch(url)).ok)
    assert((await (await fetch(url+'/studio.js')).text()).includes('Version: "'+version+'"'))
    const conflict=spawnSync(binary,['serve'],{env,cwd,encoding:'utf8',timeout:3000})
    assert(conflict.status>0 && conflict.stderr.includes('Cannot listen on 127.0.0.1:4173'))
    await action('view','https://invalid.example')
    if(cmd==='demo'){await action('view');await action('demo')}
    assert.match(await action('view'),/Synthetic Records/)
    if(cmd==='demo'){
      const current=JSON.parse(await action('view')).projects[0]
      original=JSON.parse(await action('run',url,{confirmed:true,digest:current.policies[0].digest})).projects[0]
      assert.equal(original.runs[0].rows.length,7)
      const raw=JSON.stringify({projects:[original]})
      await action('archive',url,{action:'backup',files:[{name:'studio',raw}]})
      for(const step of ['migrate','restore']) await action('archive',url,{action:step})
      const created=JSON.parse(await action('invoice',url,{action:'create',name:'Restart check'}))
      invoiceId=created.invoice.id
      assert(invoiceId)
      const reviewerKey=randomBytes(32).toString('hex')
      await action('sources',url,{action:'import',rights:'ok',version:0,reviewerKey})
      assert.match(await action('sources',url,{action:'review',version:1},400),/separate authorised account/)
      assert.match(await action('sources',url,{action:'correct',version:1,key:reviewerKey},400),/separate authorised account/)
      partial=JSON.parse(await action('sources',url,{action:'review',version:1,key:reviewerKey,
        selected:[{id:'AC-03',choice:'YES'}],reason:'Only the access clause has been checked'}))
      assert.equal(partial.ready,false)
      assert.equal(partial.eligibility['AC-03'],'Eligible')
    }
    assert.deepEqual(JSON.parse(await action('sources',url,{action:'status'})),partial)
    assert.deepEqual(JSON.parse(await action('sources',url,{action:'status',key:randomBytes(32).toString('hex')})),{locked:true})
    const reopened=JSON.parse(await action('view'))
    assert.equal(reopened.projects.length,2)
    assert.deepEqual(reopened.projects[1],{...original,recoveredFrom:'studio/Synthetic Records'})
    assert.equal(reopened.invoice.id,invoiceId)
    assert.equal(reopened.invoice.stage,'draft')
    const denied=JSON.parse(await action('view',url,{key:randomBytes(32).toString('hex')}))
    assert.deepEqual(denied,{locked:true})
  }finally{
    child.kill('SIGINT')
    await exit
  }
  console.log(cmd,'loopback, version, conflict, origin and synthetic state passed')
}

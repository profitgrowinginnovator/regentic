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
async function action(op,origin=url) {
  const r=await fetch(url+'/api',{method:'POST',headers:{origin,'content-type':'application/json'},
    body:JSON.stringify({workspace,key,op})})
  assert.equal(r.status,origin===url?200:404)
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
  }finally{
    child.kill('SIGINT')
    await exit
  }
  console.log(cmd,'loopback, version, conflict, origin and synthetic state passed')
}

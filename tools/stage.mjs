// Local only. No token, registry client, tag or release mutation.
import { createHash } from 'node:crypto'
import { execFileSync, spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, copyFileSync, existsSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { arch, platform, release } from 'node:os'

import { reconcile, targets, checkMachine } from './reconcile.mjs'
const run = (cmd,...args) => execFileSync(cmd,args,{encoding:'utf8'}).trim()
const sha = path => createHash('sha256').update(readFileSync(path)).digest('hex')
const version = readFileSync('Cargo.toml','utf8').match(/^version\s*=\s*"([\d.]+)"/m)[1]
const commit = run('git','rev-parse','HEAD')
const [mode,dir,out] = process.argv.slice(2)
const root = resolve(dir)
const scratch = () => mkdtempSync(join(tmpdir(),'regentic-'))
const tag = 'v'+version
const archive = target => 'regentic-'+tag+'-'+target+(target.includes('windows')?'.zip':'.tar.gz')
const bins = target => ['regentic','admission'].map(n=>target.includes('windows')?n+'.exe':n)
const files = target => [...bins(target),'NOTICE.md','README.md','LICENSE','THIRD-PARTY.txt']
function check(target) {
  assert(targets.includes(target))
  const name = archive(target)
  const data = JSON.parse(readFileSync(join(root,name+'.json')))
  assert.deepEqual([data.commit,data.version,data.target,data.archive,data.sha256],
    [commit,version,target,name,sha(join(root,name))])
  assert.equal(data.clean,true)
  const zip = name.endsWith('.zip') && platform() !== 'win32'
  const path = join(root,name)
  const list = (zip ? run('unzip','-Z1',path) : run('tar','-tf',path)).split(/\r?\n/)
  assert.deepEqual(list.sort(),files(target).sort())
  for(const f of files(target)) {
    const bytes = execFileSync(zip ? 'unzip' : 'tar',zip ? ['-p',path,f] : ['-xOf',path,f],{maxBuffer:128*1024*1024})
    assert.equal(createHash('sha256').update(bytes).digest('hex'),data.files[f])
    if(bins(target).includes(f)) checkMachine(bytes,target)
    else assert.equal(sha(f),data.files[f])
  }
  return data
}
if(mode==='inspect') {
  // Reconcile all six against an independently retained checksum file.
  assert.equal(run('git','status','--porcelain'),'')
  const rows = targets.map(check)
  reconcile(rows,readFileSync(out,'utf8'),commit,version)
  console.log(JSON.stringify({tag,commit,version,rows},null,2))
} else {
  assert.equal(mode,'stage')
  const target = run('rustc','-vV').match(/host: (\S+)/)[1]
  assert(targets.includes(target))
  assert.equal(arch(),target.startsWith('aarch64')?'arm64':'x64')
  assert.equal(platform(),target.includes('windows')?'win32':target.includes('apple')?'darwin':'linux')
  assert.equal(run('cargo','binstall','-V'),'1.25.3')
  const clean = !run('git','status','--porcelain')
  if(!clean) assert.equal(out,'--rehearsal')
  const name = archive(target)
  const path = join(root,name)
  mkdirSync(root,{recursive:true})
  assert(!existsSync(path) && !existsSync(path+'.json'))
  const temp = scratch()
  const start = Date.now()
  run('cargo','build','--release','--frozen','--bins','--target',target,'--target-dir',temp)
  const buildMs = Date.now()-start
  for(const f of files(target)) copyFileSync(bins(target).includes(f)?join(temp,target,'release',f):f,join(temp,f))
  for(const f of bins(target)) checkMachine(readFileSync(join(temp,f)),target)
  const hashes = Object.fromEntries(files(target).map(f=>[f,sha(join(temp,f))]))
  const executable = bins(target)[0]
  assert(run(join(temp,executable),'--version').startsWith('Regentic '+version+' '))
  run('tar',path.endsWith('.zip')?'-acf':'-czf',path,'-C',temp,...files(target))
  assert.deepEqual(run('tar','-tf',path).split(/\r?\n/).sort(),files(target).sort())
  const prefix = scratch()
  let available = true
  const server = createServer((req,res)=>{
    if(!available || req.url!=='/releases/download/'+tag+'/'+name) return res.writeHead(404).end()
    res.end(readFileSync(path))
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  try {
    const template = readFileSync('Cargo.toml','utf8').match(/^pkg-url = "(.+)"/m)[1]
    const install = async prefix => {
      const child = spawn('cargo',['binstall','regentic','--manifest-path',resolve('Cargo.toml'),
        '--strategies','crate-meta-data','--no-confirm','--no-track','--no-symlinks',
        '--install-path',prefix,'--allow-insecure-http','--pkg-url',
        template.replace('{ repo }','http://127.0.0.1:'+server.address().port)],{stdio:'inherit'})
      return (await once(child,'exit'))[0]
    }
    assert.equal(await install(prefix),0)
    available = false
    const empty = scratch()
    assert((await install(empty)) > 0)
    for(const f of bins(target)) assert(!existsSync(join(empty,f)))
  } finally {server.close()}
  for(const f of bins(target)) assert.equal(sha(join(prefix,f)),hashes[f])
  const data = {commit,clean,version,target,archive:name,executable,sha256:sha(path),files:hashes,
    environment:[platform(),release(),arch(),run('rustc','-V')],binstall:'1.25.3',buildMs,totalMs:Date.now()-start}
  writeFileSync(path+'.json',JSON.stringify(data,null,2)+'\n',{flag:'wx'})
  console.log(data, 'Installed in',prefix)
}

import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {dirname,join} from 'node:path'
const read=f=>readFileSync(f,'utf8')
const manifest=JSON.parse(read('docs/screenshots/manifest.json'))
const cargo=read('Cargo.toml')
assert(cargo.includes('version="'+manifest.version+'"'))
assert(cargo.includes('repository = "https://github.com/profitgrowinginnovator/regentic"'))
assert(cargo.includes('disabled-strategies = ["quick-install", "compile"]'))
assert(cargo.includes('pkg-url = "{ repo }/releases/download/v{ version }/{ name }-v{ version }-{ target }{ archive-suffix }"'))
let images=0
for(const [path,expected] of Object.entries(manifest.sha256)){
  const bytes=readFileSync(path)
  assert.equal(createHash('sha256').update(bytes).digest('hex'),expected,path)
  if(path.endsWith('.png')){
    images++
    assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],path.includes('mobile-')?manifest.mobile:manifest.desktop)
  }
}
assert.equal(images,13)
for(const file of ['README.md','docs/tasks.md','docs/views.md','docs/release.md']){
  for(const [,image,alt,url] of read(file).matchAll(/(!?)\[([^\]]*)\]\(([^)]+)\)/g)){
    if(image) assert(alt.trim() && manifest.sha256[join(dirname(file),url)])
    if(!/^https?:/.test(url)) assert(statSync(join(dirname(file),url)).isFile())
  }
}
console.log('Official archive template, fallback restrictions, capture hashes, dimensions and guide links passed')

import { targets, reconcile, checkMachine } from '../tools/reconcile.mjs'
const armWindows="aarch64-pc-windows-msvc"
assert(targets.includes(armWindows))
assert.deepEqual(targets,[
  'aarch64-apple-darwin','x86_64-apple-darwin',
  'x86_64-unknown-linux-gnu','aarch64-unknown-linux-gnu',
  'x86_64-pc-windows-msvc',armWindows
])
assert(cargo.includes('bin-dir = "{ bin }{ binary-ext }"\npkg-fmt = "tgz"'))
const pe=Buffer.alloc(70)
pe.write('MZ')
pe.writeUInt32LE(64,60)
pe.write('PE',64)
pe.writeUInt16LE(0xaa64,68)
checkMachine(pe,armWindows)
assert.throws(()=>checkMachine(pe,'x86_64-pc-windows-msvc'))
for(const target of [armWindows,"x86_64-pc-windows-msvc"]) {
  assert(cargo.includes(`[package.metadata.binstall.overrides.${target}]\npkg-fmt = "zip"`))
}
const rows=targets.map((target,i)=>{
  const win=target.includes('windows')
  const executable=win?'regentic.exe':'regentic'
  return {target,clean:true,commit:'fixture',version:'1.0.0',binstall:'1.25.3',executable,
    archive:'regentic-v1.0.0-'+target+(win?'.zip':'.tar.gz'),sha256:String(i).repeat(64),
    files:{[executable]:'a'.repeat(64)},buildMs:1,totalMs:2}
})
const checksums=rows=>rows.map(r=>r.sha256+'  '+r.archive+'\n').join('')
const sums=checksums(rows)
const inspect=(candidate,checksums=sums)=>reconcile(candidate,checksums,'fixture','1.0.0')
inspect(rows)
const missingArm=rows.filter(r=>r.target!==armWindows)
assert.throws(()=>inspect(missingArm,checksums(missingArm)))
assert.throws(()=>inspect(rows.slice(1)))
assert.throws(()=>inspect(rows,'f'+sums.slice(1)))
for(const change of [{buildMs:null},{clean:false},{commit:'different'},{version:'1.0.1'},{files:{}}]){
  assert.throws(()=>inspect([{...rows[0],...change},...rows.slice(1)]))
}
console.log('Missing target, checksum mismatch, absent build, dirty source and metadata drift rejected')

// Exercise the publication gate offline against the bytes returned by each URL.
const {mkdtempSync,writeFileSync}=await import('node:fs')
const {tmpdir}=await import('node:os')
const dist=process.env.DIST=mkdtempSync(join(tmpdir(),'release-'))
const commit=process.env.GITHUB_SHA='fixture'
const version=manifest.version, tag='v'+version
const base='https://github.com/profitgrowinginnovator/regentic/releases/download/'+tag+'/'
const put=(name,data)=>writeFileSync(join(dist,name),data)
const candidates=rows.map(row=>{
  const archive=row.archive.replace('1.0.0',version)
  put(archive,row.target)
  return {...row,archive,version,sha256:createHash('sha256').update(row.target).digest('hex')}
})
put('manifest.json',JSON.stringify({commit,version,tag,rows:candidates}))
put('SHA256SUMS',checksums(candidates))
put('notes.md','fixture')
const assets=[...candidates.map(r=>r.archive),'manifest.json','SHA256SUMS','notes.md']
  .map(name=>({browser_download_url:base+name}))
const api='https://api.github.com/repos/profitgrowinginnovator/regentic/'
const token=process.env.GH_TOKEN='fixture-only'
delete process.env.GITHUB_TOKEN
let corrupt=false, status=404
const requests=[]
globalThis.fetch=async (url,options)=>{
  requests.push(url)
  const auth=new Headers(options.headers).get('authorization')
  if(!url.startsWith(api)){
    assert.equal(auth,null)
    if(url==='https://index.crates.io/re/ge/regentic')return Response.json({vers:'0.0.1'})
    assert(url.startsWith(base))
    return new Response(corrupt?'changed':readFileSync(join(dist,url.slice(base.length))))
  }
  assert.equal(auth,'Bearer '+token)
  assert.equal(options.redirect,'error')
  if(process.argv[2]==='preflight')return new Response(token,{status,headers:{'x-ratelimit-remaining':'0'}})
  if(url.endsWith('/releases/tags/'+tag))return Response.json({draft:false,prerelease:false,assets})
  if(url.endsWith('/commits/'+tag))return Response.json({sha:commit})
  assert.fail('unexpected API request')
}
process.argv[2]='preflight'
await import('../tools/public.mjs?absent')
assert.deepEqual(requests.slice(1),[api+'git/ref/tags/'+tag,api+'releases/tags/'+tag])
for(status of [200,403,429,500]){
  await assert.rejects(import('../tools/public.mjs?status='+status),error=>{
    assert(error.message.includes(String(status)))
    assert(!error.message.includes(token))
    if(status===403)assert.match(error.message,/rate limit/i)
    return true
  })
}
delete process.env.GH_TOKEN
await assert.rejects(import('../tools/public.mjs?missing'),/GH_TOKEN/)
process.env.GITHUB_TOKEN=token
process.argv[2]='verify'
await import('../tools/public.mjs?valid')
corrupt=true
await assert.rejects(import('../tools/public.mjs?corrupt'),{code:'ERR_ASSERTION'})
console.log('Offline release gate accepted all nine assets and rejected changed download bytes')

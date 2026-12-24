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

import { targets, reconcile } from '../tools/reconcile.mjs'
const rows=targets.map((target,i)=>{
  const win=target.includes('windows')
  const executable=win?'regentic.exe':'regentic'
  return {target,clean:true,commit:'fixture',version:'1.0.0',binstall:'1.25.3',executable,
    archive:'regentic-v1.0.0-'+target+(win?'.zip':'.tar.gz'),sha256:String(i).repeat(64),
    files:{[executable]:'a'.repeat(64)},buildMs:1,totalMs:2}
})
const sums=rows.map(r=>r.sha256+'  '+r.archive+'\n').join('')
const inspect=(candidate,checksums=sums)=>reconcile(candidate,checksums,'fixture','1.0.0')
inspect(rows)
assert.throws(()=>inspect(rows.slice(1)))
assert.throws(()=>inspect(rows,'f'+sums.slice(1)))
for(const change of [{buildMs:null},{clean:false},{commit:'different'},{version:'1.0.1'},{files:{}}]){
  assert.throws(()=>inspect([{...rows[0],...change},...rows.slice(1)]))
}
console.log('Missing target, checksum mismatch, absent build, dirty source and metadata drift rejected')

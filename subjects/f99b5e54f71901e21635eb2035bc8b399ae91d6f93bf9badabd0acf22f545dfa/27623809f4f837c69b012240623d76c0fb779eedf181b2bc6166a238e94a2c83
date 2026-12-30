import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const hash=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex')
const revision='0c82c1b503beb46176900a732e9d5598d6f783f1'
const tree='1167b7cb0e6c4dd216b1baec8d87d2334a3a7dc5'
const archive=hash('candidate.tar')
assert.equal(archive,'7dcd5a9d0da62ec7759a657a43b6be5a04e4cbcbc28276d657b55e3bf7df11ce')
const binary='5d7e053e0e2004b07e1edbd311563be09a76cf9379222649f3123b050b33d49e'
const runs=['replay'].map(name=>{
 const log=fs.readFileSync(name+'.log','utf8')
 assert(log.includes(revision)&&log.includes(binary))
 const rows=fs.readFileSync(name+'.ndjson','utf8').trim().split('\n').map(JSON.parse)
 const all=e=>rows.filter(r=>r.event===e), one=e=>all(e)[0]
 assert.equal(one('finish').errors,0)
 const boundary=all('A03 oracle')
 assert.equal(boundary.length,16)
 for(const [i,row] of boundary.entries()){
  assert(row.samePinnedFindings&&row.pin===boundary[i%8].pin)
  assert.deepEqual(row.expected,row.verdicts)
 }
 assert.equal(all('A03 missing or malformed authorized limit').filter(r=>r.denied).length,2)
 const historical=one('A04 historical replay'),stale=one('A04 same source')
 assert(stale.sameSource&&stale.oldAfterRevision==='BLOCKED'&&stale.new==='MANUAL_REVIEW'&&stale.exclusion==='NOT_APPLICABLE')
 assert.equal(one('A04 old binding after scope revision').verdict,'BLOCKED')
 assert(historical.stale&&historical.historical&&historical.identical)
 assert.equal(one('A04 changed bytes').status,'BLOCKED')
 assert.equal(one('A06 wrong and empty tokens').denials.filter(Boolean).length,6)
 const acl=one('A06 access')
 assert(acl.before===acl.after&&acl.staleVersionDenied&&acl.checks.length===5&&acl.checks.every(c=>c.denied&&!c.disclosed.length))
 assert.equal(all('A06 write fault').filter(r=>r.denied&&r.before===r.after&&!r.history).length,2)
 assert(one('A06 identical replay').unchanged&&one('A06 assessment replay').unchanged&&one('A06 historical report').identical)
 const interruption=one('A06 interruption')
 assert(interruption.observedTemporaryWrite&&interruption.signal==='SIGKILL'&&interruption.delta===1&&interruption.exactEvidence&&!interruption.history)
 return {name,receipt:hash(name+'.ndjson'),bound:one('start').bound,pairs:boundary.length,historical,interruption}
})
console.log(JSON.stringify({revision,tree,archive,binary,runs},null,2))

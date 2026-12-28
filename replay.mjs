// Offline comparison against a trusted project and separately authorised evidence.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { basename } from 'node:path'

const [project, file, snapshot] = process.argv.slice(2)
const report = JSON.parse(readFileSync(file))
const run = (...args) => JSON.parse(execFileSync(process.env.REG_BIN || 'target/debug/regentic', [project, ...args]))
const db = run('export')
const original = JSON.parse(readFileSync(project + '/reviews.json')).history.find(r => r.id === report.id)
assert.deepEqual(report, original)
const {id, ...body} = original
assert.equal(createHash('sha256').update(JSON.stringify(body)).digest('hex'), id)
assert.equal(report.project, basename(project))
assert.equal(createHash('sha256').update(readFileSync(snapshot)).digest('hex'), report.snapshot)
const pins = new Set(report.findings.map(row => row.pin))
assert.equal(pins.size, 2)
const counts = {}
let index = 0
for (const pin of pins) {
  const result = run('replay-target', pin, snapshot)
  assert.equal(result.pin, pin)
  for (const {observed, ...row} of result.results) {
    const {record, applicability, limitations, pin: saved, ...expected} = report.findings[index++]
    assert.deepEqual(row, expected)
    assert.equal(saved, pin)
    assert.equal(limitations, result.limitations)
    assert.equal(row.binding.revision, report.revision)
    assert.equal(db.sources.find(s => s.sha256 === row.binding.source_sha256).rights, report.rights)
    counts[row.verdict] = (counts[row.verdict] || 0) + 1
  }
}
assert.equal(index, report.findings.length)
assert.deepEqual(counts, report.counts)
console.log('Verified', id, counts)

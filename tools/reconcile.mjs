import assert from 'node:assert/strict'

export const targets = [
  'aarch64-apple-darwin', 'x86_64-apple-darwin',
  'x86_64-unknown-linux-gnu', 'aarch64-unknown-linux-gnu',
  'x86_64-pc-windows-msvc',
]

// Local consistency check only. Never interprets sidecars as publication approval.
export function reconcile(rows, sums, commit, version) {
  assert.deepEqual(rows.map(r => r.target), targets)
  for (const row of rows) {
    const windows = row.target.includes('windows')
    assert.equal(row.clean, true)
    assert.equal(row.commit, commit)
    assert.equal(row.version, version)
    assert.equal(row.binstall, '1.25.3')
    assert.equal(row.executable, windows ? 'regentic.exe' : 'regentic')
    assert.equal(row.archive, 'regentic-v' + version + '-' + row.target + (windows ? '.zip' : '.tar.gz'))
    assert.match(row.sha256, /^[a-f0-9]{64}$/)
    assert.match(row.files[row.executable], /^[a-f0-9]{64}$/)
    assert(Number.isFinite(row.buildMs) && row.buildMs > 0 && row.totalMs >= row.buildMs)
  }
  assert.equal(sums, rows.map(r => r.sha256 + '  ' + r.archive + '\n').join(''))
}

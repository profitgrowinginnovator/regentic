import assert from 'node:assert/strict'

export const targets = [
  'aarch64-apple-darwin', 'x86_64-apple-darwin',
  'x86_64-unknown-linux-gnu', 'aarch64-unknown-linux-gnu',
  'x86_64-pc-windows-msvc', 'aarch64-pc-windows-msvc',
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

// Read the native machine field of a thin, little-endian executable.
export function checkMachine(bytes, target) {
  const arm = target.startsWith('aarch64')
  if (target.includes('windows')) {
    assert.equal(bytes.readUInt16LE(0), 0x5a4d)
    const pe = bytes.readUInt32LE(0x3c)
    assert.equal(bytes.readUInt32LE(pe), 0x4550)
    assert.equal(bytes.readUInt16LE(pe + 4), arm ? 0xaa64 : 0x8664)
  } else if (target.includes('apple')) {
    assert.equal(bytes.readUInt32LE(0), 0xfeedfacf)
    assert.equal(bytes.readUInt32LE(4), arm ? 0x100000c : 0x1000007)
  } else {
    assert.equal(bytes.readUInt32BE(0), 0x7f454c46)
    assert.equal(bytes.readUInt16LE(4), 0x102)
    assert.equal(bytes.readUInt16LE(18), arm ? 183 : 62)
  }
}

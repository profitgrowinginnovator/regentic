import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { appendFileSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { reconcile, targets, checkMachine } from './reconcile.mjs'

const [mode, target] = process.argv.slice(2)
const root = process.env.DIST
const read = name => readFileSync(join(root, name))
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const cargo = readFileSync('Cargo.toml','utf8')
const version = cargo.match(/^version\s*=\s*"([\d.]+)"/m)[1]
const tag = 'v' + version
const repo = 'https://github.com/profitgrowinginnovator/regentic'
const base = repo + '/releases/download/' + tag + '/'
const api = 'https://api.github.com/repos/profitgrowinginnovator/regentic'
const index = 'https://index.crates.io/re/ge/regentic'
const archive = t => 'regentic-' + tag + '-' + t + (t.includes('windows') ? '.zip' : '.tar.gz')

async function download(url, expected = 200) {
  // Only repository metadata uses credentials. Keep public asset and registry
  // downloads anonymous, including their CDN redirects.
  const options = {cache: 'no-store'}
  if (url.startsWith(api + '/')) {
    const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN
    if (!token) throw new Error('GitHub release checks require GH_TOKEN or GITHUB_TOKEN')
    options.headers = {Authorization: 'Bearer ' + token}
    options.redirect = 'error'
  }
  // GitHub can briefly cache the 404 from the preflight request after creation.
  let response
  for (let attempt = 0; ; attempt++) {
    response = await fetch(url, {...options, signal: AbortSignal.timeout(90000)})
    if (mode !== 'verify' || response.status !== 404 || attempt === 7) break
    await response.body?.cancel()
    await delay(Math.min(1000 * 2 ** attempt, 15000))
  }
  if (response.status !== expected) {
    await response.body?.cancel()
    let reason = ''
    if (response.status === 429 || (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0')) {
      reason = ' (rate limit reached, retry after reset)'
    } else if ([401, 403].includes(response.status)) {
      reason = ' (access denied, check workflow token permissions)'
    } else if (expected === 404 && response.status === 200) {
      reason = ' (tag or release already exists)'
    }
    throw new Error(url + ' returned ' + response.status + reason + ', expected ' + expected)
  }
  return Buffer.from(await response.arrayBuffer())
}
async function registryEntry() {
  const bytes = await download(index)
  return bytes.toString().trim().split('\n').map(line => JSON.parse(line)).find(r => r.vers === version)
}

if (mode === 'sums') {
  for (const t of targets) console.log(sha(read(archive(t))) + '  ' + archive(t))
} else if (mode === 'registry') {
  const entry = await registryEntry()
  if (entry) {
    assert.equal(entry.cksum, read('crate.sha256').toString().split(' ')[0])
    assert.equal(entry.yanked, false)
    appendFileSync(process.env.GITHUB_OUTPUT, 'published=true\n')
  }
} else {
  const manifest = JSON.parse(read('manifest.json'))
  const commit = process.env.GITHUB_SHA
  assert.deepEqual([manifest.tag, manifest.version, manifest.commit], [tag, version, commit])
  reconcile(manifest.rows, read('SHA256SUMS').toString(), commit, version)
  for (const row of manifest.rows) {
    const url = cargo.match(/^pkg-url = "(.+)"/m)[1]
      .replace('{ repo }', cargo.match(/^repository = "(.+)"/m)[1])
      .replaceAll('{ version }', version).replace('{ name }', 'regentic')
      .replace('{ target }', row.target).replace('{ archive-suffix }', row.archive.endsWith('.zip') ? '.zip' : '.tar.gz')
    assert.equal(url, base + row.archive)
    assert.equal(sha(read(row.archive)), row.sha256)
  }
  if (mode === 'preflight') {
    assert.equal(await registryEntry(), undefined)
    await download(api + '/git/ref/tags/' + tag, 404)
    await download(api + '/releases/tags/' + tag, 404)
  } else if (mode === 'verify') {
    const release = JSON.parse(await download(api + '/releases/tags/' + tag))
    assert.equal(release.draft, false)
    assert.equal(release.prerelease, false)
    assert.equal(JSON.parse(await download(api + '/commits/' + tag)).sha, commit)
    for (const name of [...targets.map(archive), 'manifest.json', 'SHA256SUMS', 'notes.md']) {
      const url = base + name
      assert(release.assets.some(asset => asset.browser_download_url === url))
      const digest = sha(await download(url))
      assert.equal(digest, sha(read(name)))
      console.log(url, digest)
    }
  } else {
    assert.equal(mode, 'install')
    const row = manifest.rows.find(r => r.target === target)
    assert(row)
    let entry = await registryEntry()
    for (let i = 0; !entry && i < 12; i++) {
      await delay(10000)
      entry = await registryEntry()
    }
    assert.equal(entry.cksum, read('crate.sha256').toString().split(' ')[0])
    assert.equal(entry.yanked, false)
    assert.equal(sha(await download(base + row.archive)), row.sha256)
    for (const spec of ['regentic', 'regentic@=' + version]) {
      const prefix = mkdtempSync(join(tmpdir(), 'official-'))
      execFileSync('cargo', ['binstall', spec, '--no-confirm', '--no-track', '--no-symlinks',
        '--install-path', prefix, ...(spec === 'regentic' ? [] : ['--strategies', 'crate-meta-data'])], {stdio:'inherit'})
      for (const name of [row.executable, row.executable.replace('regentic','admission')]) {
        const bytes = readFileSync(join(prefix, name))
        checkMachine(bytes, target)
        assert.equal(sha(bytes), row.files[name])
        console.log(spec, base + row.archive, name, sha(bytes))
      }
      if (spec === 'regentic') appendFileSync(process.env.GITHUB_OUTPUT, 'binary=' + join(prefix, row.executable) + '\n')
    }
  }
}

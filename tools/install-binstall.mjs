// Fetch only the native installer pinned by this reviewed checkout.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,mkdtempSync,appendFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const target = process.argv[2]
const hashes = JSON.parse(readFileSync('tools/binstall-digests.json'))
const archive = 'cargo-binstall-' + target + (target.includes('linux') ? '.tgz' : '.zip')
assert(Object.hasOwn(hashes, archive))
assert(execFileSync('rustc',['-vV'],{encoding:'utf8'}).includes('host: '+target))
const dir = mkdtempSync(join(tmpdir(),'binstall-'))
const file = join(dir,archive)
const response = await fetch('https://github.com/cargo-bins/cargo-binstall/releases/download/v1.25.3/'+archive,{signal:AbortSignal.timeout(90000)})
assert(response.ok, String(response.status))
const bytes = Buffer.from(await response.arrayBuffer())
assert.equal('sha256:'+createHash('sha256').update(bytes).digest('hex'),hashes[archive])
writeFileSync(file,bytes)
execFileSync('tar',['-xf',file,'-C',dir])
appendFileSync(process.env.GITHUB_PATH,dir+'\n')

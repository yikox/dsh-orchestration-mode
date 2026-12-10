import { execFileSync } from 'node:child_process'
import { globSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const repository = fileURLToPath(new URL('../', import.meta.url))
const registry = 'https://registry.npmjs.org/'
const name = 'dsh-orchestration-mode'
const localName = `@local/${name}`
const { name: sourceName, private: localOnly, ...manifest } = JSON.parse(readFileSync(join(repository, 'package.json'), 'utf8'))
const { version } = manifest
const publish = process.argv[2] === '--publish'

function stableVersionParts(value) {
  if (typeof value !== 'string' || !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(value)) {
    throw new Error('Automatic release requires a stable major.minor.patch version')
  }
  return value.split('.').map(BigInt)
}

if (process.argv.length > (publish ? 3 : 2)) throw new Error('Usage: node scripts/release-npm.mjs [--publish]')
if (sourceName !== localName || localOnly !== true) throw new Error('Expected the private local bundle manifest')
const parts = stableVersionParts(version)

if (publish) {
  const before = process.env.PREVIOUS_COMMIT ?? ''
  if (process.env.GITHUB_REPOSITORY !== `yikox/${name}` || process.env.GITHUB_REF !== 'refs/heads/main'
    || process.env.GITHUB_EVENT_NAME !== 'push' || !/^[0-9a-f]{40}$/.test(before) || /^0+$/.test(before)) {
    throw new Error('Publish only on a push to the existing main branch of yikox/dsh-orchestration-mode')
  }
  const previous = JSON.parse(execFileSync('git', ['show', `${before}:package.json`], { cwd: repository, encoding: 'utf8' }))
  if (previous.version === version) {
    console.log(`Version unchanged (${version}); no release.`)
    process.exit(0)
  }
  const previousParts = stableVersionParts(previous.version)
  const firstChange = parts.findIndex((part, index) => part !== previousParts[index])
  if (parts[firstChange] < previousParts[firstChange]) throw new Error(`Version decreased from ${previous.version} to ${version}`)
  const response = await fetch(new URL(name, registry), {
    headers: { accept: 'application/vnd.npm.install-v1+json', 'cache-control': 'no-cache' },
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) throw new Error(`Unable to check published versions (HTTP ${response.status})`)
  const listing = await response.json()
  if (listing.name !== name || !listing.versions || !listing['dist-tags']?.latest) throw new Error('Invalid npm version listing')
  if (Object.hasOwn(listing.versions, version)) {
    console.log(`${name}@${version} is already public; no release.`)
    process.exit(0)
  }
}

// Never rename the source package: live Desktop profiles link to @local/.
const tempRoot = realpathSync(tmpdir())
const staging = mkdtempSync(join(tempRoot, 'dsh-orchestration-npm-'))
try {
  const files = new Set(['README.md', 'LICENSE'])
  for (const pattern of manifest.files) {
    const matches = globSync(pattern, { cwd: repository })
    if (!matches.length) throw new Error(`No release files match ${pattern}`)
    for (const match of matches) files.add(match)
  }
  for (const file of files) {
    const from = join(repository, file)
    const to = join(staging, file)
    if (!lstatSync(from).isFile() || realpathSync(from) !== from || !to.startsWith(`${staging}/`)) {
      throw new Error(`Invalid release file: ${file}`)
    }
    const contents = readFileSync(from, 'utf8')
    mkdirSync(dirname(to), { recursive: true })
    writeFileSync(to, file === 'client.js' || file === 'cordis.patch.yml' ? contents.replaceAll(localName, name) : contents)
  }
  writeFileSync(join(staging, 'package.json'), `${JSON.stringify({ ...manifest, name, publishConfig: { access: 'public', registry } }, null, 2)}\n`)
  const [packed] = JSON.parse(execFileSync('npm', ['pack', '--ignore-scripts', '--json', '--registry', registry], {
    cwd: staging, encoding: 'utf8', timeout: 60_000,
  }))
  const filename = `${name}-${version}.tgz`
  if (packed.name !== name || packed.version !== version || packed.filename !== filename
    || packed.files.map(file => file.path).sort().join('\n') !== [...files, 'package.json'].sort().join('\n')) {
    throw new Error('npm packed an unexpected name, version, or file list')
  }
  console.log(JSON.stringify({ package: packed.id, integrity: packed.integrity, files: packed.files.map(file => file.path) }, null, 2))
  if (publish) {
    // Leave the tag implicit; npm refuses to move latest to a lower version.
    execFileSync('npm', ['publish', join(staging, filename), '--access', 'public', '--ignore-scripts', '--registry', registry], {
      cwd: staging, stdio: 'inherit', timeout: 90_000,
    })
  } else console.log('Package validated without publishing.')
} finally {
  if (dirname(staging) !== tempRoot || realpathSync(staging) !== staging) throw new Error('Unexpected temporary release directory')
  rmSync(staging, { recursive: true })
}

// Generates THIRD_PARTY_LICENSES.txt: the license texts of every Rust crate
// and npm package that ends up in the app, as MIT, BSD, Apache and similar
// licenses require when a binary is distributed.
//
//   npm run licenses
//
// Rust crates come from `cargo metadata` (all platforms), npm packages from
// package-lock.json (runtime dependencies only, not dev tooling). Texts are
// read from the sources already on disk (~/.cargo/registry, node_modules), so
// run `npm ci` and `cargo fetch` first.

import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUTPUT = join(root, 'THIRD_PARTY_LICENSES.txt')
const LICENSE_FILE = /^(licen[cs]e|copying|unlicense|notice)/i

function licenseFiles(dir) {
  return readdirSync(dir)
    .filter((name) => LICENSE_FILE.test(name) && statSync(join(dir, name)).isFile())
    .sort()
    .map((name) => readFileSync(join(dir, name), 'utf8').trim())
    .filter(Boolean)
}

// --- Rust ---------------------------------------------------------------

// The platforms the app is built for (see .github/workflows/release.yml).
const RUST_TARGETS = [
  'aarch64-apple-darwin',
  'x86_64-apple-darwin',
  'x86_64-pc-windows-msvc',
  'x86_64-unknown-linux-gnu',
]

function rustPackages() {
  const byId = new Map()
  for (const target of RUST_TARGETS) {
    const metadata = JSON.parse(
      execFileSync('cargo', ['metadata', '--format-version', '1', '--locked', '--filter-platform', target], {
        cwd: join(root, 'src-tauri'),
        maxBuffer: 256 * 1024 * 1024,
        encoding: 'utf8',
      })
    )
    const used = new Set(metadata.resolve.nodes.map((n) => n.id))
    for (const p of metadata.packages) {
      if (p.source && used.has(p.id)) byId.set(p.id, p) // no source: the app itself
    }
  }
  return [...byId.values()].map((p) => ({
    name: p.name,
    version: p.version,
    declared: p.license ?? 'unknown',
    url: p.repository ?? `https://crates.io/crates/${p.name}`,
    authors: p.authors,
    texts: licenseFiles(dirname(p.manifest_path)),
  }))
}

const MIT_TEXT = `Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`

// Some crates publish no license file. Where the declared license lets us, fall
// back to the standard text: MIT with the authors from Cargo.toml, or the text
// another package under the very same license expression ships.
function fillMissingTexts(packages) {
  const samples = new Map()
  for (const p of packages) {
    if (p.texts.length && !samples.has(p.declared)) samples.set(p.declared, p.texts)
  }
  for (const p of packages) {
    if (p.texts.length) continue
    if (/\bMIT\b/.test(p.declared)) {
      const holder = p.authors?.length ? p.authors.join(', ') : `${p.name} contributors`
      p.texts = [`MIT License (standard text; this package ships no license file)\n\nCopyright (c) ${holder}\n\n${MIT_TEXT}`]
    } else if (samples.has(p.declared)) {
      p.texts = [...samples.get(p.declared)]
    }
  }
}

// --- npm ----------------------------------------------------------------

function npmPackages() {
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'))
  const result = []
  for (const [path, info] of Object.entries(lock.packages)) {
    if (!path || info.dev) continue
    const dir = join(root, path)
    if (!existsSync(dir)) continue
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
    const repo = typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url
    result.push({
      name: pkg.name,
      version: pkg.version,
      declared: info.license ?? pkg.license ?? 'unknown',
      url: repo?.replace(/^git\+/, '').replace(/\.git$/, '') ?? `https://www.npmjs.com/package/${pkg.name}`,
      texts: licenseFiles(dir),
    })
  }
  return result
}

// --- Output -------------------------------------------------------------

const RULE = '='.repeat(80)

function section(title, packages) {
  const groups = new Map()
  const unlicensed = []
  for (const p of packages) {
    if (p.texts.length === 0) {
      unlicensed.push(p)
      continue
    }
    // One entry per distinct text: Apache-2.0 alone would otherwise repeat for
    // hundreds of packages.
    for (const text of p.texts) {
      if (!groups.has(text)) groups.set(text, [])
      groups.get(text).push(p)
    }
  }

  const label = (p) => `${p.name} ${p.version} (${p.declared})`
  const byName = (a, b) => label(a).localeCompare(label(b))
  const out = [`${RULE}\n${title}\n${RULE}\n`]

  const ordered = [...groups.entries()].sort(
    ([, a], [, b]) => b.length - a.length || label(a[0]).localeCompare(label(b[0]))
  )
  for (const [text, list] of ordered) {
    out.push(list.sort(byName).map(label).join('\n'))
    out.push('-'.repeat(80))
    out.push(text)
    out.push('')
  }

  if (unlicensed.length) {
    out.push(
      'These packages publish no license file; their declared license applies.\n' +
        unlicensed
          .sort(byName)
          .map((p) => `${label(p)} - ${p.url}`)
          .join('\n') +
        '\n'
    )
  }
  return out.join('\n')
}

const rust = rustPackages()
fillMissingTexts(rust)
const npm = npmPackages()

// MPL-2.0 requires that the source of the covered files stays available.
const mpl = rust.filter((p) => p.declared.includes('MPL-2.0'))

const header = `Markdown Live - third-party licenses

Markdown Live is free software under the GNU General Public License v3.0.
It includes the open source components listed below, each under its own
license. This file is generated by scripts/third-party-licenses.mjs.

Source of the MPL-2.0 components (unmodified), as published on crates.io:
${mpl.map((p) => `  ${p.name} ${p.version}: https://crates.io/crates/${p.name}/${p.version}`).join('\n')}
`

writeFileSync(
  OUTPUT,
  [header, section('RUST CRATES', rust), section('NPM PACKAGES', npm)].join('\n') + '\n'
)
console.log(`${OUTPUT}: ${rust.length} crates, ${npm.length} npm packages`)
const missing = [...rust, ...npm].filter((p) => p.texts.length === 0)
if (missing.length) console.log(`${missing.length} without a license file: ${missing.map((p) => p.name).join(', ')}`)

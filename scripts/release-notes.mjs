// Prints the CHANGELOG.md section of a release, for use as GitHub Release notes.
//
//   node scripts/release-notes.mjs v1.0.5
//
// Fails when the version has no section, or an empty one, so a release cannot
// go out without notes. In GitHub Actions the text is also written to the
// step output `body`.

import { appendFileSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const version = (process.argv[2] ?? '').replace(/^v/, '')
if (!version) {
  console.error('usage: node scripts/release-notes.mjs <tag, e.g. v1.0.5>')
  process.exit(2)
}

const lines = readFileSync(join(root, 'CHANGELOG.md'), 'utf8').split('\n')
const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const start = lines.findIndex((l) => new RegExp(`^## \\[${escaped}\\]`).test(l))
if (start === -1) {
  console.error(`CHANGELOG.md has no section "## [${version}] - date". Add release notes before tagging.`)
  process.exit(1)
}

let end = lines.findIndex((l, i) => i > start && /^## \[/.test(l))
if (end === -1) end = lines.length
const body = lines.slice(start + 1, end).join('\n').trim()
if (!body) {
  console.error(`The CHANGELOG.md section for ${version} is empty.`)
  process.exit(1)
}

const notes = `${body}\n\n---\nDownload the installer for your platform from the assets below.`
console.log(notes)

if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `body<<RELEASE_NOTES_EOF\n${notes}\nRELEASE_NOTES_EOF\n`)
}

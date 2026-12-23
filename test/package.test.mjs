import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))

test('the npm package contains the skill and nothing else', () => {
  const out = JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))
  const files = (Array.isArray(out) ? out[0] : Object.values(out)[0]).files.map(f => f.path)
  assert.deepEqual(files.filter(f => !f.startsWith('skills/bass/')).sort(), ['LICENSE', 'README.md', 'package.json'])
  for (const f of ['SKILL.md', 'LICENSE', 'scripts/bass.mjs', 'themes/default.json']) assert.ok(files.includes(`skills/bass/${f}`), f)
})

test('the Claude Code marketplace points to the skill', () => {
  const { plugins } = JSON.parse(fs.readFileSync(`${root}/.claude-plugin/marketplace.json`, 'utf8'))
  for (const p of plugins) assert.ok(fs.existsSync(`${root}/${p.source}/SKILL.md`), p.source)
})

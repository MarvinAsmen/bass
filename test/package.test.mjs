import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { normalize } from '../skills/bass/scripts/theme.mjs'
import { agents } from '../skills/bass/scripts/adapters/agents.mjs'
import { conformance } from './helpers.mjs'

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

test('"bass show" lists the colours of a surface with their contrast', () => {
  const show = (...names) => execFileSync('node', [`${root}/skills/bass/scripts/bass.mjs`, 'show', `${root}/docs/bass.theme.json`, ...names], { encoding: 'utf8' })
  assert.match(show(), /^light \(default\)\n  base-primary  #ffffff.*\n    fg      strong #2c2c2c 14\.0/); assert.match(show(), /More modes: .*dark/)
  assert.match(show('dark', 'base-primary'), /^dark\n  base-primary .*(\n    .*){4}\nMore/); assert.throws(() => show('nope'))
})

test('"bass list" gives agents names and descriptions, but no colours', () => {
  const list = file => execFileSync('node', [`${root}/skills/bass/scripts/bass.mjs`, 'list', `${root}/${file}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  const starter = list('skills/bass/themes/default.json')
  assert.match(starter, /\| `bg-action-primary` \| The one thing people should do here \|/); assert.match(starter, /`fg-base-primary` \| Titles and normal text\. Used when no role is given\./)
  for (const f of ['skills/bass/themes/default.json', 'docs/bass.theme.json', 'demo/theme/bass.theme.json']) assert.doesNotMatch(list(f), /#[0-9a-f]{3,8}\b|rgb|oklch/i)
  assert.match(list('demo/theme/bass.theme.json'), /\*\*Web\*\*[\s\S]*\*\*SwiftUI\*\*[\s\S]*\*\*Compose\*\*/)
})

test('the list names the states and hides the parts of actions', () => {
  const json = structuredClone(conformance.states.theme); json.about = { 'bg-page': 'The page', 'bg-night': 'Emphasis', 'action-chip': 'One of several options' }
  const web = agents(normalize(json))['bass.md'], swift = agents(normalize(json), { targets: ['swiftui'] })['bass.md'], shadcn = agents(normalize(json), { targets: ['tailwind', 'shadcn'] })['bass.md']
  assert.match(web, /\| `bg-action-chip` \| `hover`, `selected` \| One of several options \|/); assert.match(web, /such as `bg-button`, are parts of actions\. Do not use them directly/); assert.doesNotMatch(web, /\| `bg-button`/)
  assert.match(swift, /`\.buttonSurface\(…, in: shape\)`/); assert.match(swift, /\| `\.actionChip` \|/); assert.match(shadcn, /`text-text`/)
})

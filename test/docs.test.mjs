import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { loadTheme, normalize, check } from '../skills/bass/scripts/theme.mjs'
import { css } from '../skills/bass/scripts/adapters/css.mjs'

const root = path.resolve(import.meta.dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8')

test('the playground uses the current output of its theme (npm run playground)', () => {
  assert.equal(read('docs/bass.css'), css(loadTheme(path.join(root, 'docs/bass.theme.json')), { full: true })['bass.css'])
})

test('links and images in the documentation exist', () => {
  for (const file of ['README.md', 'CHANGELOG.md', 'CONTRIBUTING.md', 'docs/concept.md', 'docs/getting-started.md', 'docs/design-tools.md', 'demo/README.md', ...fs.readdirSync(path.join(root, 'skills/bass')).filter(f => f.endsWith('.md')).map(f => `skills/bass/${f}`)]) {
    for (const [, a, b] of read(file).matchAll(/\]\(([^)]+)\)|(?:src|href)="([^"]+)"/g)) {
      const link = (a ?? b).replace(/#.*/, '')
      if (link && !/^https?:/.test(link)) assert.ok(fs.existsSync(path.join(root, path.dirname(file), link)), `${file}: ${link}`)
    }
  }
})

test('the theme in the getting started guide is valid and has no warnings', () => {
  const theme = normalize(JSON.parse(read('docs/getting-started.md').match(/```json\n(\{\n  "defaultText"[\s\S]*?)\n```/)[1]))
  assert.deepEqual(check(theme), [])
})

test('the examples for states in the documentation are valid', () => {
  const json = JSON.parse(read('docs/getting-started.md').match(/```json\n(\{\n  "defaultText"[\s\S]*?)\n```/)[1])
  const snippet = (file, start) => JSON.parse(`{${read(file).match(new RegExp('```json\\n(' + start + '[\\s\\S]*?)\\n```'))[1]}}`)
  const { accent } = snippet('docs/getting-started.md', '"accent"'), { about } = snippet('docs/getting-started.md', '"about"'), { chip } = snippet('skills/bass/SPEC.md', '"chip"')
  Object.assign(json.modes.light.accent, accent); json.modes.light.chip = chip; json.about = about
  const theme = normalize(json); assert.deepEqual(Object.keys(theme.modes.light.chip.states), ['hover', 'focus', 'selected', 'hover selected'])
  assert.deepEqual(check(theme).filter(w => w.type === 'contrast'), [])
})

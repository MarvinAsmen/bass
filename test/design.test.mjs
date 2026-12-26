import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { temp } from './helpers.mjs'
import { normalize } from '../skills/bass/scripts/theme.mjs'
import { css } from '../skills/bass/scripts/adapters/css.mjs'
import { figma, penpot } from '../skills/bass/scripts/adapters/design.mjs'
import { importDesign, replace, unpack } from '../skills/bass/scripts/import.mjs'

const read = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8')
const themes = { playground: read('../docs/bass.theme.json'), starter: read('../skills/bass/themes/default.json'), demo: read('../demo/theme/bass.theme.json'), states: JSON.stringify(JSON.parse(read('../skills/bass/conformance.json')).states.theme, null, 2) }
const load = text => normalize(JSON.parse(text))
const themeFiles = theme => Object.entries(figma(theme)).filter(([n]) => n.includes('BASS theme')).map(([name, text]) => ({ name, text }))
const change = (files, mode, path, value) => files.map(f => { if (!f.name.endsWith(`/${mode}.tokens.json`)) return f; const j = JSON.parse(f.text); let at = j; for (const k of path) at = at[k]; at.$value = value; return { ...f, text: JSON.stringify(j) } })
const srgb = (r, g, b, alpha = 1) => ({ colorSpace: 'srgb', components: [r, g, b], alpha })

for (const [name, text] of Object.entries(themes)) test(`${name}: out to Figma or Penpot and back changes nothing`, () => {
  const theme = load(text), out = penpot(theme)
  for (const files of [themeFiles(theme), [{ name: 'penpot.tokens.json', text: out['penpot.tokens.json'] }]]) {
    const r = importDesign(text, files)
    assert.deepEqual(r.changes, []); assert.equal(r.text, text); assert.deepEqual(r.notes, [])
  }
})

test('Figma: every alias points at a token that exists, and all files of a collection have the same tokens', () => {
  for (const text of Object.values(themes)) {
    const files = figma(load(text)), paths = (n, at = [], out = []) => { for (const [k, v] of Object.entries(n)) if (!k.startsWith('$')) v.$value ? out.push([[...at, k].join('/'), v]) : paths(v, [...at, k], out); return out }
    const groups = Object.groupBy(Object.entries(files), ([n]) => n.split('/')[1]), names = c => groups[c].map(([, t]) => paths(JSON.parse(t)))
    const colours = names('1 BASS theme'), surfaces = names('2 BASS surface'), known = new Set(colours[0].map(([p]) => p))
    for (const group of [colours, surfaces]) for (const g of group) assert.deepEqual(g.map(([p]) => p).sort(), group[0].map(([p]) => p).sort())
    for (const [p, v] of colours.flat()) if (typeof v.$value === 'string') assert.ok(known.has(v.$value.slice(1, -1).replaceAll('.', '/')), p)
    for (const [p, v] of surfaces.flat()) assert.ok(known.has(v.$extensions['com.figma.aliasData'].targetVariableName), p)
  }
})

test('a colour changed in Figma changes only that colour, also when other modes extend it', () => {
  const text = themes.playground, files = change(themeFiles(load(text)), 'light', ['contrast-primary', 'bg'], srgb(1, 0, 0, .5)), r = importDesign(text, files)
  const a = load(text), b = load(r.text)
  assert.equal(b.modes.light['contrast-primary'].bg.css, '#ff000080')
  // The toggle builds on it and also still has the old colour in the file.
  assert.equal(b.modes.light['toggle-on-contrast'].bg.css, '#2c2c2c')
  a.modes.light['contrast-primary'].bg = b.modes.light['contrast-primary'].bg
  // Colour-blind takes this surface from light, but its file still has the old colour, so it keeps it.
  assert.equal(b.modes.colorblind['contrast-primary'].bg.css, '#2c2c2c')
  assert.equal(css(a)['bass.css'], css(b)['bass.css'])
  assert.equal(r.text.split('\n').length, text.split('\n').length); assert.equal(r.text.split('\n').filter((l, i) => l !== text.split('\n')[i]).length, 4, 'the surface and the toggle that builds on it, in light and in colour-blind')
})

test('a surface with "states.hover" on a parent with "hover" can be imported', () => {
  const fg = { t: '#000000' }, text = JSON.stringify({ defaultText: 't', modes: { light: { card: { bg: '#ffffff', hover: '#eeeeee', fg }, toggle: { $extends: 'card', states: { hover: { bg: '#dddddd' } } } } } })
  const { toggle } = JSON.parse(importDesign(text, change(themeFiles(load(text)), 'light', ['toggle', 'bg'], '#ff0000')).text).modes.light
  assert.deepEqual(toggle, { $extends: 'card', states: { hover: { bg: '#dddddd' } }, bg: '#ff0000' })
})

test('a palette name is kept when the new colour is in the palette', () => {
  const r = importDesign(themes.starter, change(themeFiles(load(themes.starter)), 'light', ['base-primary', 'fg', 'base-secondary'], '#374151'))
  assert.equal(JSON.parse(r.text).modes.light['base-primary'].fg['base-secondary'], '{gray-700}'); assert.equal(r.changes.length, 1)
})

test('a button can be pointed at another surface, but not get a colour of its own', () => {
  const text = themes.playground, at = ['base-primary', 'action', 'primary', 'bg'], files = themeFiles(load(text))
  const r = importDesign(text, change(files, 'light', at, '{accent-primary.bg}'))
  assert.equal(load(r.text).modes.light['base-primary'].actions.primary, 'accent-primary'); assert.equal(load(r.text).modes.neobrutal['base-primary'].actions.primary, 'accent-secondary')
  const no = importDesign(text, change(files, 'light', at, '#123456'))
  assert.deepEqual(no.changes, []); assert.match(no.notes[0], /takes its colours from a surface/)
})

test('gaps stay gaps, gradients keep their other stops', () => {
  const text = JSON.stringify({ defaultText: 'strong', palette: { sun: '#ffcc00' }, modes: { light: { page: { bg: '#fff', fg: { strong: '#111', link: '#00f' } }, hot: { bg: { gradient: ['{sun}', '#ff0000'], angle: 45 }, fg: { strong: '#222' } } } } })
  let files = change(themeFiles(load(text)), 'light', ['hot', 'fg', 'strong'], '#333333'); files = change(files, 'light', ['hot', 'bg-stop-2'], '#00ff00')
  const { modes: { light: { hot } } } = JSON.parse(importDesign(text, files).text)
  assert.deepEqual(hot, { bg: { gradient: ['{sun}', '#00ff00'], angle: 45 }, fg: { strong: '#333333' } })
})

test('unknown tokens, unreadable colours and files without a mode are reported', () => {
  const text = themes.playground, files = change(themeFiles(load(text)), 'light', ['base-primary', 'bg'], { colorSpace: 'display-p3', components: [1, 0, 0] })
  const extra = files.map(f => ({ ...f, text: f.text.replace('{', '{ "new-one": { "bg": { "$type": "color", "$value": "#fff" } },') }))
  const { notes, changes } = importDesign(text, extra)
  assert.deepEqual(changes, []); assert.ok(notes.some(n => /new-one\/bg: not in the theme/.test(n))); assert.ok(notes.some(n => /base-primary\/bg: the value is not a colour/.test(n)))
  assert.throws(() => importDesign(text, [{ name: 'x.json', text: '{}' }]), /cannot tell the mode/)
  // The names Figma or a plugin gives its exports.
  assert.deepEqual(importDesign(text, [{ name: 'BASS theme.Light.tokens.json', text: JSON.stringify({ 'base-primary': { bg: { $value: '#fefefe' } } }) }]).changes.map(c => c.where), ['light/base-primary/bg'])
})

test('replacing a value keeps the rest of the text', () => {
  assert.equal(replace('{ "a": {"b": "x}\\"", "c": [1, {"d": 2}]},\n  "e": 3 }', ['e'], 4), '{ "a": {"b": "x}\\"", "c": [1, {"d": 2}]},\n  "e": 4 }')
  assert.equal(replace('{"a": {}}', ['a', 'b', 'c'], 'x'), '{"a": {"b": { "c": "x" }}}'); assert.equal(replace('{\n  "a": 1\n}', ['b'], 2), '{\n  "a": 1, "b": 2\n}')
})

// Shape and rounding copied from a real export, December 2026: 32-bit floats, upper case hex without alpha, scopes and ids, all in a ZIP.
test('a real Figma export, packed as ZIP, is read', { skip: process.platform === 'win32' }, () => {
  const text = themes.playground, dir = temp(), file = path.join(dir, 'light.tokens.json'), json = JSON.parse(themeFiles(load(text)).find(f => f.name.includes('light')).text)
  const walk = n => { for (const [k, v] of Object.entries(n)) if (!k.startsWith('$')) { if (!v.$value) { walk(v); continue } v.$extensions = { 'com.figma.variableId': 'VariableID:1:54', 'com.figma.scopes': ['ALL_SCOPES'] }; if (v.$value.hex) v.$value = { ...v.$value, components: v.$value.components.map(Math.fround), alpha: Math.fround(v.$value.alpha), hex: v.$value.hex.toUpperCase() } } }
  walk(json)
  json['contrast-primary'].bg.$value = { colorSpace: 'srgb', components: [0.07058823853731155, 0.22745098173618317, 0.3607843220233917], alpha: 1, hex: '#123A5C' }
  json['base-secondary'].border.line.$value = { colorSpace: 'srgb', components: [0, 0, 0], alpha: 0.11999999731779099, hex: '#000000' }
  json['base-primary'].action.primary.bg.$value = '{accent-primary.bg}'
  fs.writeFileSync(file, JSON.stringify(json))
  for (const level of ['-0', '-9']) {
    const zip = path.join(dir, `export${level}.zip`); execFileSync('zip', ['-qj', level, zip, file])
    const { changes, notes } = importDesign(text, unpack('export.zip', fs.readFileSync(zip)))
    assert.deepEqual(changes.map(c => `${c.where} ${c.to}`), ['light/base-primary/action-primary accent-primary', 'light/base-secondary/border/line #0000001f', 'light/contrast-primary/bg #123a5c',
      // These build on the changed ones and still look as before in the file.
      'light/toggle-on-base/action-primary contrast-primary', 'light/toggle-on-contrast/bg #2c2c2c'])
    assert.ok(notes.every(n => /extends another mode/.test(n)))
  }
})

// Shape copied from a real export, December 2026: every token has a description, themes have ids.
test('a real Penpot export is read, as one file and as ZIP', { skip: process.platform === 'win32' }, () => {
  const text = themes.playground, json = JSON.parse(penpot(load(text))['penpot.tokens.json']), dir = temp()
  const walk = n => { for (const [k, v] of Object.entries(n)) if (!k.startsWith('$')) v.$value ? v.$description = '' : walk(v) }
  walk(json); json.$themes = json.$themes.map(t => ({ ...t, id: '9de319fd-78e6-808e-8009-2325d2ed2a79', description: '', isSource: false }))
  json.light['accent-primary'].bg.$value = 'rgba(240, 192, 64, 0.5)'
  const names = Object.keys(json).map(k => { const f = path.join(dir, `${k}.json`); fs.writeFileSync(f, JSON.stringify(json[k])); return f }), zip = path.join(dir, 'export.zip')
  execFileSync('zip', ['-qj', zip, ...names])
  for (const files of [[{ name: 'tokens.json', text: JSON.stringify(json) }], unpack('export.zip', fs.readFileSync(zip))]) {
    const { changes, notes } = importDesign(text, files)
    assert.deepEqual(changes.map(c => `${c.where} ${c.to}`), ['light/accent-primary/bg #f0c04080', 'light/toggle-on-accent/bg #6b1a2a', 'dark/accent-primary/bg #851a2f', 'dark/toggle-on-accent/bg #851a2f', 'colorblind/accent-primary/bg #174a94', 'colorblind/toggle-on-accent/bg #174a94']); assert.deepEqual(changes.map(c => c.kept), [false, true, true, true, true, true]); assert.deepEqual(notes, [])
  }
})
test('a surface that extends another one keeps its look when only the parent changed', () => {
  const text = JSON.stringify({ modes: { light: { page: { bg: '#ffffff', hover: '#eeeeee', fg: { 'base-primary': '#000000', muted: '#666666' } }, card: { $extends: 'page' }, note: { $extends: 'card', fg: { muted: '#555555' } } } } })
  const look = t => { const m = load(t).modes.light; return Object.fromEntries(Object.entries(m).map(([k, s]) => [k, [s.bg.css, s.hover?.css, s.fg.muted.css]])) }
  const files = themeFiles(load(text))
  assert.equal(importDesign(text, files).text, text, 'nothing changed')
  const parent = importDesign(text, change(files, 'light', ['page', 'fg', 'muted'], '#777777'))
  assert.deepEqual(parent.changes.map(c => [c.where, c.kept]), [['light/page/fg/muted', false], ['light/card/fg/muted', true]])
  assert.deepEqual(look(parent.text), { page: ['#ffffff', '#eeeeee', '#777777'], card: ['#ffffff', '#eeeeee', '#666666'], note: ['#ffffff', '#eeeeee', '#555555'] })
  const child = importDesign(text, change(files, 'light', ['card', 'bg'], '#fafafa'))
  assert.deepEqual(look(child.text), { page: ['#ffffff', '#eeeeee', '#666666'], card: ['#fafafa', '#eeeeee', '#666666'], note: ['#ffffff', '#eeeeee', '#555555'] })
})

test('states and ring colours come back from a design tool', () => {
  const text = themes.states, files = themeFiles(load(text)), light = JSON.parse(files.find(f => f.name.endsWith('/light.tokens.json')).text)
  assert.deepEqual(Object.keys(light.chip.state).sort(), ['hover', 'hover-selected', 'selected']); assert.equal(light.field.outline.$value.hex, '#ff8000')
  let r = importDesign(text, change(files, 'light', ['chip', 'state', 'hover-selected', 'bg'], '#123456'))
  assert.equal(JSON.parse(r.text).modes.light.chip.states['hover selected'].bg, '#123456'); assert.equal(r.changes[0].where, 'light/chip/state/hover-selected/bg')
  assert.equal(load(r.text).modes.dark.chip.states['hover selected'].bg.css, '#600060', 'the file of the other mode still has the old colour')
  // A new background must not lose the states that came with the old one.
  const night = JSON.stringify({ defaultText: 't', modes: { light: { a: { bg: '#ffffff', fg: { t: '#000000' }, states: { hover: { bg: '#eeeeee' }, focus: { outline: '#0000ff' } } }, b: { $extends: 'a' } } } })
  r = importDesign(night, change(themeFiles(load(night)), 'light', ['b', 'bg'], '#ffff00'))
  assert.deepEqual(JSON.parse(r.text).modes.light.b, { $extends: 'a', bg: '#ffff00', states: { hover: { bg: '#eeeeee' } } }); assert.deepEqual(Object.keys(load(r.text).modes.light.b.states), ['hover', 'focus'])
})

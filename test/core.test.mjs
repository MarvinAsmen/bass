import path from 'node:path'
import { temp } from './helpers.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs, { readFileSync } from 'node:fs'
import { normalize, check, loadTheme, ThemeError, inStates, hasStates, looksOf } from '../skills/bass/scripts/theme.mjs'
import { parse, contrast, toHex } from '../skills/bass/scripts/color.mjs'
import { lint, usage, relevance, inCode } from '../skills/bass/scripts/lint.mjs'
import { css } from '../skills/bass/scripts/adapters/css.mjs'
import { compose, androidResources } from '../skills/bass/scripts/adapters/compose.mjs'
import { fromMaterial } from '../skills/bass/scripts/material.mjs'
import { swiftui } from '../skills/bass/scripts/adapters/swiftui.mjs'

const redBlue = new URL('./red-blue.theme.json', import.meta.url), starter = new URL('../skills/bass/themes/default.json', import.meta.url)
const one = surfaces => ({ modes: { light: surfaces } })

test('colours are read correctly', () => {
  assert.equal(toHex(parse('#abc')), '#aabbcc'); assert.equal(toHex(parse('rgb(1 2 3 / 50%)')), '#01020380')
  assert.equal(toHex(parse('oklch(0.628 0.2577 29.23)')), '#ff0000'); assert.equal(Math.round(contrast(parse('white'), parse('black'))), 21)
  for (const bad of ['#12', 'reddish', 'rgb(1,2)', 'url(x)', 'red; } body {', 'constructor']) assert.equal(parse(bad), null, bad)
})
test('designer values reach the output unchanged, however hard to read', () => {
  const theme = loadTheme(redBlue), out = css(theme)['bass.css']
  assert.match(out, /--bass-base-primary--bg: red;/); assert.match(out, /--bass-base-primary--fg-base-primary: blue;/)
  assert.ok(check(theme).some(w => w.type === 'contrast' && w.where === 'light/base-primary/fg-base-primary'))
})
test('fill only touches empty values', () => {
  const json = one({ a: { bg: '#fff', fg: { 'base-primary': '#eee', link: '#ccc' } }, b: { bg: '#000' } })
  assert.throws(() => normalize(json), /needs "fg.base-primary"/)
  const t = normalize(json, { fill: true }).modes.light
  assert.equal(t.a.fg['base-primary'].css, '#eee'); assert.equal(t.a.fg.link.css, '#ccc'); assert.deepEqual(t.a.filled, ['hover'])
  assert.equal(t.b.fg['base-primary'].css, '#ffffff'); assert.ok(t.b.fg.link)
})
test('fill off and fill on: the theme file decides unless the caller does', () => {
  const json = { fill: true, ...one({ a: { bg: '#fff' } }) }
  assert.ok(normalize(json)); assert.throws(() => normalize(json, { fill: false }))
})
test('gaps, missing surfaces and shapeless actions are warnings', () => {
  const t = normalize({ modes: { light: { a: { bg: '#fff', fg: { 'base-primary': '#000', link: '#00f' }, actions: { go: 'a' } }, b: { bg: '#fff', fg: { 'base-primary': '#000' } } }, dark: { a: { bg: '#000', fg: { 'base-primary': '#fff' } } } } })
  const w = check(t).map(x => `${x.type} ${x.where}`)
  for (const x of ['gap light/b/fg-link', 'gap dark/b', 'shape light/a/action-go', 'gap light/b/action-go']) assert.ok(w.includes(x), x + '\n' + w.join('\n'))
})
test('mistakes in the file are errors with a location', () => {
  const fg = { 'base-primary': '#000' }
  for (const [json, message] of [[{}, /at least one mode/], [one({ a: { bg: '{x}', fg } }), /light\/a\/bg: "\{x\}" is not in the palette/], [one({ a: { bg: 'nope', fg } }), /not a colour/], [one({ 'A b': { bg: '#fff', fg } }), /lowercase/],
    [one({ a: { bg: '#fff', fg, actions: { go: 'zz' } } }), /no surface "zz"/], [one({ a: { bg: '#fff', fg, foo: 1 } }), /unknown key "foo"/], [{ palette: { a: '{b}', b: '{a}' }, ...one({ s: { bg: '{a}', fg } }) }, /refers to itself/]])
    assert.throws(() => normalize(json), e => e instanceof ThemeError && message.test(e.message), String(message))
})
test('the starter theme has no warnings', () => assert.deepEqual(check(loadTheme(starter)), []))
test('SwiftUI refuses names that collide', () => assert.throws(() => swiftui(normalize(one({ 'a-b': { bg: '#fff', fg: { 'base-primary': '#000' } }, b: { bg: '#fff', fg: { 'base-primary': '#000', 'x-y1': '#000', 'x-y-1': '#000' } } }))), /become|same Swift name/))
test('Compose output: package, keywords and colour order', () => {
  const t = normalize({ fixed: { red: 'rgb(255 0 0 / 50%)' }, modes: { light: { when: { bg: '#123456', fg: { 'base-primary': '#fff' } } } } }), kt = compose(t, { package: 'com.example.app' })['Bass.kt']
  assert.match(kt, /^package com\.example\.app$/m); assert.match(kt, /val `when` = BassSurfaceName\("when"\)/); assert.match(kt, /Color\(0xFF123456\)/); assert.match(kt, /val red = Color\(0x80FF0000\)/)
  assert.throws(() => compose(t, { package: 'x; import y' }), ThemeError)
})
test('a mode can extend another one and change palette values', () => {
  const t = normalize({ palette: { ok: 'green', bad: 'red' }, modes: { light: { a: { bg: '#fff', fg: { 'base-primary': '#000', ok: '{ok}', bad: '{bad}' } }, b: { bg: '#eee', fg: { 'base-primary': '#111' } } },
    calm: { $extends: 'light', $palette: { ok: 'blue' }, b: { bg: '#ddd' } }, night: { $extends: 'calm', $scheme: 'dark' } } })
  assert.equal(t.modes.calm.a.fg.ok.css, 'blue'); assert.equal(t.modes.light.a.fg.ok.css, 'green'); assert.equal(t.modes.night.a.fg.ok.css, 'blue')
  assert.equal(t.modes.calm.b.bg.css, '#ddd'); assert.equal(t.modes.calm.b.fg['base-primary'].css, '#111'); assert.deepEqual(t.schemes, { light: 'light', calm: 'light', night: 'dark' })
  assert.equal(normalize({ modes: { light: { a: { bg: '#fff', fg: { 'base-primary': '#000' } } }, dark: { $extends: 'light' } } }).schemes.dark, 'dark')
  const bad = extra => () => normalize({ modes: { light: { a: { bg: '#fff', fg: { 'base-primary': '#000' } } }, x: extra } })
  assert.throws(bad({ $extends: 'nope' }), /not a mode/); assert.throws(bad({ $extends: 'x' }), /circle/); assert.throws(bad({ $foo: 1 }), /unknown key/); assert.throws(bad({ $scheme: 'grey' }), /"light" or "dark"/)
})
test('shadows: per mode, per surface, layers, opacity steps and gaps', () => {
  const fg = { 'base-primary': '#000' }
  const t = normalize({ palette: { ink: '#102030' }, modes: { light: { $shadow: { raised: { y: 2, blur: 4, color: '{ink/50%}' } }, a: { bg: '#fff', fg }, b: { bg: '#eee', fg, shadow: { raised: 'none', high: [{ y: 1, color: 'red' }, { y: 9, color: '{ink}' }] } } }, dim: { $extends: 'light', $palette: { ink: '#ffffff' } } } })
  assert.deepEqual(t.shadows, ['raised', 'high']); assert.equal(t.modes.light.a.shadow.raised[0].css, '#10203080'); assert.equal(t.modes.dim.a.shadow.raised[0].css, '#ffffff80'); assert.deepEqual(t.modes.light.b.shadow.raised, []); assert.equal(t.modes.light.b.shadow.high.length, 2)
  assert.ok(check(t).some(w => w.where === 'light/a/shadow-high')); assert.ok(!check(t).some(w => w.where === 'light/b/shadow-raised'))
  for (const [shadow, message] of [[{ x: 1 }, /color: expected a colour/], [{ blur: -1, color: 'red' }, /0 or more/], [{ size: 1, color: 'red' }, /unknown key "size"/], ['big', /expected "none"/]]) assert.throws(() => normalize(one({ a: { bg: '#fff', fg, shadow: { raised: shadow } } })), message)
})
test('start window colours follow the first surface in light and dark', () => {
  const t = normalize({ modes: { light: { a: { bg: '#ffeedd', fg: { 'base-primary': '#000' } } }, dark: { a: { bg: '#112233', fg: { 'base-primary': '#fff' } } }, 'extra-one': { $extends: 'light' } } }), android = androidResources(t)
  assert.match(android['values/bass.xml'], /"bass_launch">#ffeedd</); assert.match(android['values-night/bass.xml'], /"bass_launch">#112233</); assert.match(android['values/bass.xml'], /"bass_launch_extra_one">#ffeedd</)
  const colors = JSON.parse(swiftui(t)['Bass.xcassets/BassLaunch.colorset/Contents.json']).colors; assert.equal(colors[0].color.components.red, '1.0000'); assert.equal(colors[1].appearances[0].value, 'dark'); assert.equal(colors[1].color.components.blue, '0.2000')
})
test('a quiet action can be accepted', () => {
  const run = minimums => check(normalize({ minimums, modes: { light: { a: { bg: '#fff', fg: { 'base-primary': '#000' }, actions: { quiet: 'a' } } } } }))
  assert.match(run({})[0].message, /1\.00:1/); assert.deepEqual(run({ 'action-quiet': 1 }), [])
})
test('typos at the top level are errors', () => {
  const m = one({ a: { bg: '#fff', fg: { 'base-primary': '#000' } } })
  assert.throws(() => normalize({ palete: {}, ...m }), /unknown key "palete"/); assert.throws(() => normalize({ minimums: { 'fg-foo': 9 }, ...m }), /no role "fg-foo"/)
})
test('pairs that must stay distinct are checked for colour blindness', () => {
  const run = (ok, bad) => check(normalize({ modes: { light: { $distinct: [['fg-ok', 'fg-bad']], a: { bg: '#fff', fg: { 'base-primary': '#000', ok, bad } } } } })).filter(w => w.type === 'distinct')
  assert.equal(run('#14613b', '#a02616').length, 1); assert.equal(run('#004f85', '#a02616').length, 0)
  assert.throws(() => normalize({ modes: { light: { $distinct: [['fg-x', 'bg-a']], a: { bg: '#fff', fg: { 'base-primary': '#000' } } } } }), /must name two roles/)
})
test('lint covers typos, more raw colours, Swift, Kotlin and CSS', () => {
  const theme = loadTheme(starter), found = (s, type = 'jsx') => lint(s, theme, type).map(w => w.message).join('|')
  for (const [s, type] of [['<p className="bg-crad">'], ['<p className="border-strnog">'], ['<p className="bg-action-primry">'], ['<p className="divide-red-500">'], ['<p className="shadow-red-500/50">'], ['<p className="accent-pink-500">'], ['<p className="text-[red]">'], ['<p className="text-[color:#f00]">'],
    ["<p style={{ color: 'red' }}>"], ['<svg fill="#ff0000">'], ['const cls = "bg-red-500"'], ['Text("x").foregroundStyle(Color.red)', 'swift'], ['.foregroundStyle(.red)', 'swift'], ['Color(red: 1, green: 0, blue: 0)', 'swift'], ['color = Color.Red', 'kt'], ['Color(0xFFFF0000)', 'kt'], ['MaterialTheme.colorScheme.primary', 'kt'], ['a { color: #ff0000 }', 'css'], ['a { background: red }', 'css'], ['<p className="shadow-md">'], ['<p className="fg-nope/50">'], ["const c = on ? 'bg-crad' : 'p-2'"], ["const c = on ? 'p-2' : 'fg-basee'"], ['.shadow(radius: 4)', 'swift'], ['Modifier.shadow(4.dp)', 'kt']])
    assert.notEqual(found(s, type), '', s)
  for (const [s, type] of [['<p className="shadow-raised hover:shadow-floating shadow-none fg-base-primary/50 border-base-primary/20">'], ['<p className="bg-cover bg-center bg-[url(x)] border-2 border-b border-x-4 border-dashed bg-transparent">'], ['<div className="bg-base-primary"><div className={`bg-${a}`}><div className="bg-base-primary"></div></div></div>'], ['const a = "text-to-speech"; const b = "to-do"'], ["<p style={{ width: 'red' }}>"], ["const c = 'bg-base-primary fg-base-primary/50 border-2 bg-cover'; const id = 'border-'; const k = `bg-${x}`"],
    ['Color.clear // Color.red', 'swift'], ['.foregroundStyle(.fgBasePrimary)', 'swift'], ['Color.Transparent', 'kt'], ['val c: Color = BassFg.basePrimary', 'kt'], ['a { white-space: nowrap; color: inherit }', 'css'], ['/* Generated by BASS from "x" */ a { color: red }', 'css']])
    assert.equal(found(s, type), '', s)
  assert.throws(() => lint('', theme, 'dart'), /cannot read ".dart"/)
})
test('lint finds colours outside the theme and shapeless surfaces', () => {
  const theme = loadTheme(starter), found = s => lint(s, theme).map(w => w.message).join('|')
  assert.match(found('<p class="text-red-500">'), /outside the theme/); assert.match(found('<p className={cn("hover:bg-[#fff]", x > 1 && "p-2")}>'), /outside the theme/)
  assert.match(found('<p class="fg-nope">'), /no such text role/); assert.match(found('<p style="color:#fff">'), /raw colour/)
  assert.match(found('<div class="bg-base-primary"><p><button class="bg-base-primary">x</button></p></div>'), /shape is invisible/)
  for (const ok of ['<p style="color:#fff" data-raw="photo">', '<div class="bg-base-primary"><input class="bg-base-primary border"></div>', '<div class="bg-base-primary"></div><div class="bg-base-primary"></div>', '<div class="bg-base-primary"><b class="bg-contrast-primary"><i class="bg-base-primary">x</i></b></div>', '<div class="bg-base-primary"><img src="x"><b class="bg-action-primary fg-fixed-red text-sm">x</b></div>', '<!-- <p class="text-red-500"> -->']) assert.equal(found(ok), '', ok)
})
test('a surface can extend another one, in every mode', () => {
  const fg = { 'base-primary': '#000', muted: '#666' }
  const t = normalize({ modes: {
    light: { page: { bg: '#fff', hover: '#eee', fg, border: { line: '#ddd' }, actions: { go: 'loud' } }, card: { $extends: 'page', bg: '#f7f7f7' }, note: { $extends: 'card', fg: { muted: '#555' } }, loud: { bg: '#00f', fg: { 'base-primary': '#fff' } } },
    dark: { $extends: 'light', page: { bg: '#000', fg: { 'base-primary': '#fff', muted: '#aaa' } }, card: { bg: '#222' } } } }), { light, dark } = t.modes
  assert.equal(light.card.bg.css, '#f7f7f7'); assert.equal(light.card.fg.muted.css, '#666'); assert.equal(light.card.border.line.css, '#ddd'); assert.equal(light.card.actions.go, 'loud')
  assert.equal(light.note.bg.css, '#f7f7f7'); assert.equal(light.note.fg.muted.css, '#555'); assert.equal(light.note.fg['base-primary'].css, '#000')
  assert.equal(light.card.hover, null, 'the hover colour belongs to the background of the parent')
  assert.equal(dark.card.bg.css, '#222'); assert.equal(dark.card.fg.muted.css, '#aaa', 'follows its parent in the dark mode'); assert.equal(dark.note.bg.css, '#222'); assert.equal(dark.note.fg['base-primary'].css, '#fff')
  const bad = card => () => normalize(one({ page: { $extends: 'card', bg: '#fff', fg }, card }))
  assert.throws(bad({ $extends: 'page' }), /goes in a circle/); assert.throws(bad({ $extends: 'nope', bg: '#fff', fg }), /light\/card: "\$extends" names "nope"/)
})
test('nothing lies behind a gradient that lets the background through', () => {
  const run = gradient => css(normalize(one({ a: { bg: { gradient }, fg: { 'base-primary': '#000' } } })))['bass.css'].match(/--bass-a--bg: (.*);/)[1]
  assert.equal(run(['#000000cc', '#00000000']), 'transparent'); assert.equal(run(['#000', '#fff']), '#000')
})
test('check can tell which warnings matter for the code', () => {
  const fg = { 'base-primary': '#000' }, t = normalize(one({ page: { bg: '#fff', fg: { ...fg, muted: '#eee', bad: '#fee', faint: '#ddd' }, actions: { go: 'loud' } }, card: { bg: '#f7f7f7', fg: { ...fg, muted: '#eee', bad: '#fee' } }, loud: { bg: '#00f', fg: { 'base-primary': '#00e' } }, gone: { bg: '#000', fg } }))
  const sort = (...files) => { const used = usage(files.map(([source, type = 'jsx'], i) => ({ name: `f${i}`, source, type })), t); return Object.fromEntries(check(t).map(w => [w.where, relevance(w, used)])) }
  const r = sort(['<main className="bg-page"><p className="hover:fg-muted/50">x</p><Card className="bg-card"><b className="fg-bad">x</b><button className="bg-action-go">x</button></Card></main>'], ['<i className="fg-muted">x</i>'])
  assert.equal(r['light/page/fg-muted'], 'found'); assert.equal(r['light/card/fg-bad'], 'found'); assert.equal(r['light/card/action-go'], 'found')
  assert.equal(r['light/loud/fg-base-primary'], 'found', 'the text of the button'); assert.equal(r['light/card/fg-muted'], 'maybe', 'nesting across files is unknown'); assert.equal(r['light/page/fg-bad'], 'unused', 'its only place is on the card')
  assert.equal(r['light/page/fg-faint'], 'unused'); assert.equal(r['light/gone/fg-base-primary'], 'unused')
  assert.equal(sort(['const c = `bg-${name}`'])['light/gone/fg-base-primary'], 'maybe', 'any surface is possible')
  const on = (inside, before = '') => sort([`${before}<main className="bg-page">${inside}</main>`])['light/page/fg-bad']
  assert.equal(on('<b className={`p-2 ${on ? "fg-bad" : "fg-muted"}`}>x</b>'), 'found', 'inside a template'); assert.equal(on('<Box><b className="fg-bad">x</b></Box>'), 'found')
  assert.equal(sort(['<main className="bg-page"><Box><b className="fg-bad">x</b></Box><i className="bg-card">x</i></main>'])['light/card/fg-bad'], 'maybe', 'the component can bring its own surface')
  assert.equal(on('<b className={`${on ? "bg-card" : "bg-gone"}`}><i className="fg-bad">x</i></b>'), 'unused'); assert.equal(on('<i style={{ color: "var(--bass-fg-bad)" }}>x</i>'), 'maybe')
  assert.equal(on('<b className="fg-bad">x</b>', 'const a: Record<Box, number> = {}; '), 'found', 'a type is not a tag'); assert.equal(on('<ul className="*:fg-bad">x</ul>'), 'found')
  assert.equal(sort(['const c = "bg-page fg-faint"'])['light/page/fg-faint'], 'found')
  assert.equal(sort(['.foregroundStyle(BassStyle.fgMuted).surface(.card)', 'swift'])['light/card/fg-muted'], 'maybe'); assert.equal(sort(['Text(color = BassFg.muted) BassSurfaces.card', 'kt'])['light/card/fg-muted'], 'maybe')
})
test('lint knows divide-* and ring-*', () => {
  const t = normalize(one({ a: { bg: '#fff', fg: { 'base-primary': '#000' }, border: { line: '#ddd' } } })), found = s => lint(s, t).map(w => w.message).join('|')
  assert.equal(found('<p class="divide-y divide-x-2 divide-dashed divide-line divide-line/50 ring-2 ring-inset ring-line ring-offset-2 ring-outer ring-[3px]">'), ''); assert.match(found('<p class="divide-lin">'), /no such border role/); assert.match(found('<p class="ring-lin/50">'), /no such border role/)
})

test('hover can name another surface', () => {
  const mode = hover => ({ modes: { light: { a: { bg: 'white', hover, fg: { 'base-primary': 'black' } }, b: { bg: 'black', fg: { 'base-primary': 'white' } } } } })
  const t = normalize(mode({ surface: 'b' })); assert.equal(t.modes.light.a.hover.surface, 'b'); assert.deepEqual(check(t), [], 'the text changes too, so nothing is hard to read')
  assert.equal(check(normalize(mode('black'))).length, 1); assert.throws(() => normalize(mode({ surface: 'c' })), /no surface "c"/)
})
test('hsl colours are read', () => { for (const [text, hex] of [['hsl(0 100% 50%)', '#ff0000'], ['hsl(210deg 40% 96.1%)', '#f1f5f9'], ['hsla(120, 100%, 25%, 0.5)', '#00800080']]) assert.equal(toHex(parse(text)), hex) })
test('lint and check know surfaces with an opacity step and the names of shadcn/ui', () => {
  const t = normalize({ defaultText: 'foreground', modes: { light: { background: { bg: 'white', fg: { foreground: 'black', muted: '#aaa' } }, primary: { bg: 'black', fg: { foreground: 'white', muted: '#555' } } } }, outputs: [{ target: 'shadcn' }] })
  assert.deepEqual(lint('<p class="bg-primary/90">x</p>', t), []); assert.equal(lint('<p class="bg-nothing/90">x</p>', t).length, 1)
  const used = usage([{ name: 'a.tsx', type: 'tsx', source: '<div className="bg-primary/90"><p className="text-muted-foreground/80">x</p></div>' }], t)
  assert.ok(used.together.has('primary/fg-muted')); assert.ok(!used.together.has('background/fg-muted'))
})

test('check finds faint text and buttons that vanish, and says what it could not judge', () => {
  const s = (bg, fg, muted) => ({ bg, fg: { foreground: fg, muted } }), t = normalize({ defaultText: 'foreground', modes: { light: { background: s('#fff', '#000', '#666'), primary: s('#00f', '#fff', '#ddf'), card: s('#eee', '#000', '#ccc') } }, outputs: [{ target: 'shadcn' }] })
  const button = { name: 'button.tsx', type: 'tsx', source: `const buttonVariants = cva("p-2", { variants: { variant: { default: "bg-primary text-primary-foreground shadow-xs", quiet: "bg-background", edge: "bg-primary border" } }, defaultVariants: { variant: "default" } })\nfunction Button(props) { return <button className={cn(buttonVariants(props))} /> }\nfunction Other() { return <i /> }` }
  const found = body => inCode(t, usage([button, { name: 'a.tsx', type: 'tsx', source: body }], t)).map(x => x.message.slice(0, 34))
  const on = x => `<div className="bg-primary">${x}</div>`
  assert.equal(found(on('<Button>x</Button>')).length, 1); assert.equal(found(on('<Button variant="default">x</Button>')).length, 1)
  for (const ok of ['<Button variant="quiet">x</Button>', '<Button variant="edge">x</Button>', '<Button variant={x}>x</Button>', '<Button className="bg-background">x</Button>', '<Other>x</Other>', '<Card><Button>x</Button></Card>']) assert.deepEqual(found(on(ok)), [], ok)
  assert.equal(found('<div className="bg-background"><p className="text-muted-foreground/40">x</p></div>').length, 1)
  assert.equal(found('<Card><p className="text-muted-foreground/40">x</p></Card>').length, 1, 'fails on every surface')
  for (const ok of ['<p className="text-foreground/80">x</p>', '<Icon className="text-muted-foreground/40" />', '<div className="bg-background"><p className="text-foreground/70">x</p></div>']) assert.deepEqual(found(ok), [], ok)
  const used = usage([{ name: 'a.tsx', type: 'tsx', source: '<p className="text-muted-foreground">x</p>' }], t)
  assert.equal(relevance({ type: 'contrast', where: 'light/card/fg-muted' }, used), 'elsewhere')
})

const material = kt => { const dir = path.join(temp(), 'theme'); fs.mkdirSync(dir); for (const [name, text] of Object.entries(kt)) fs.writeFileSync(path.join(dir, name), text); return dir }

test('the colour schemes of a Material project become a theme', () => {
  const dir = material({
    'Color.kt': 'package com.example.ui\nval Purple40 = Color(0xFF8B418F) // val Purple40 = Color(0xFF000000)\nval Veil = Color(0x80112233)\nobject Ink { val Dark = Color(0xFF201A1B) }',
    'Theme.kt': `package com.example.ui
/* val Old = lightColorScheme(primary = Color(0xFF000000)) */
private val DarkColorScheme = darkColorScheme(primary = Color(0xFFFFA9FE), onPrimary = Color(0xFF560A5D))
private val LightColorScheme = lightColorScheme(
    primary = Purple40, onPrimary = Color.White, background = Color(0xFFFCFCFC), onBackground = Ink.Dark, outline = Veil, tertiary = pick(1, 2),
)
val mediumContrastLightColorScheme = lightColorScheme(primary = Color(0xFF6B2270))
val LightAndroidColorScheme = lightColorScheme(primary = Color(0xFF006D36))` })
  const { theme, notes, package: pkg, schemes } = fromMaterial(path.join(dir, 'Theme.kt'), path.join(dir, '..', 'bass.theme.json')), t = normalize(theme)
  assert.deepEqual(schemes, [['LightColorScheme', 'light'], ['DarkColorScheme', 'dark'], ['mediumContrastLightColorScheme', 'medium-contrast-light'], ['LightAndroidColorScheme', 'light-android']])
  assert.equal(pkg, 'com.example.ui.bass'); assert.deepEqual(theme.outputs, [{ target: 'compose', out: 'theme/bass', package: pkg, material: true }])
  assert.equal(theme.palette.primary, '#8b418f'); assert.equal(theme.palette['on-background'], '#201a1b'); assert.equal(theme.palette.outline, '#11223380')
  assert.equal(theme.modes.dark.$palette.primary, '#ffa9fe'); assert.equal(t.schemes.dark, 'dark'); assert.equal(t.schemes['light-android'], 'light')
  assert.ok(notes.some(n => n.includes('LightColorScheme.tertiary')), 'says what it could not read'); assert.ok(notes.some(n => n.includes('leave out') && n.includes('surfaceVariant')))
  assert.equal(t.modes.light.primary.actions.primary, 'primary-container', 'the main button does not vanish on its own colour')
  assert.deepEqual(check(t).filter(w => w.where.startsWith('dark/primary/')), [])
  assert.throws(() => fromMaterial(material({ 'Theme.kt': 'val a = 1' }), 'x.json'), /found no lightColorScheme/)
})

test('SwiftUI writes only what the output asks for', () => {
  const t = normalize({ defaultText: 'text', palette: { ink: '#112233' }, modes: { light: { page: { bg: '#fff', fg: { text: '{ink}', muted: '{ink/60%}' } } } } }), plain = swiftui(t)['Bass.swift'], all = swiftui(t, { access: 'public', native: true, live: true })['Bass.swift']
  assert.doesNotMatch(plain, /public |BassLive|symbolRenderingMode/); assert.match(plain, /nonisolated enum Bass /)
  assert.match(all, /public func surface</); assert.match(all, /func bassPalette/); assert.match(all, /symbolRenderingMode/)
  assert.throws(() => swiftui(t, { access: 'open' }), /can only be "public"/)
  const native = { ...t, outputs: [{ target: 'swiftui', native: true }] }
  assert.equal(lint('Text("a").foregroundStyle(.primary)', native, 'swift').length, 0); assert.equal(lint('Text("a").foregroundStyle(.primary)', t, 'swift').length, 1)
  assert.equal(lint('Text("a").foregroundStyle(.secondary)', native, 'swift').length, 1, 'on a Text it is not the role "muted"')
})

test('Compose with Material looks palette colours up in the colour scheme', () => {
  const json = { defaultText: 'text', palette: { primary: '#8b418f', 'on-primary': '#ffffff', ink: '#112233', brand: '{primary}' }, modes: { light: {
    page: { bg: '#fff', fg: { text: '{ink}', muted: '{ink/60%}', primary: '{brand}' } }, hero: { bg: '{primary}', fg: { text: '{on-primary}', muted: '{on-primary/80%}' } } } }, outputs: [{ target: 'compose', material: true }] }
  const t = normalize(json), kt = compose(t, { material: true })['Bass.kt'], plain = compose(t)['Bass.kt']
  assert.match(kt, /background = BassPaint\(listOf\(p\.primary\), 90\.0\)/); assert.match(kt, /"text" to p\.onPrimary, "muted" to p\.onPrimary\.share\(0\.8f\)/)
  assert.match(kt, /"text" to Color\(0xFF112233\)/, 'a colour Material has no slot for stays as it is'); assert.match(kt, /"primary" to p\.primary/, 'also through another palette entry')
  assert.match(kt, /fun BassTheme\(/); assert.doesNotMatch(plain, /ColorScheme|MaterialTheme|BassTheme/); assert.match(plain, /fun BassOn\(/)
  assert.equal(lint('Text("a", color = MaterialTheme.colorScheme.onSurfaceVariant)', t, 'kt').length, 0)
  assert.equal(lint('Text("a", color = MaterialTheme.colorScheme.primary)', normalize({ ...json, outputs: [] }), 'kt').length, 1)
  assert.equal(lint('Text("a", color = Color.Red)', t, 'kt').length, 1)
})

const field = states => ({ bg: '#ffffff', fg: { t: '#000000' }, states }), themed = (surfaces, more) => normalize({ defaultText: 't', modes: { light: surfaces }, ...more })

test('states: several at once, in any spelling and order', () => {
  const s = themed({ a: field({ disabled: { bg: '#d00000' }, 'selected hover': { bg: '#00005a' }, hover: { bg: '#0000aa' }, selected: { bg: '#00a000', fg: { t: '#ffffff' } }, pressed: { fg: { t: '#111111' } } }) }).modes.light.a
  const look = (...on) => { const x = inStates(s, on); return `${x.bg.css} ${x.fg.t.css}` }
  assert.deepEqual(Object.keys(s.states), ['hover', 'pressed', 'selected', 'disabled', 'hover selected'])
  assert.equal(look(), '#ffffff #000000'); assert.equal(look('pressed'), '#0000aa #111111'); assert.equal(look('selected'), '#00a000 #ffffff')
  assert.equal(look('selected', 'hover'), '#00005a #ffffff'); assert.equal(look('selected', 'pressed'), '#00005a #ffffff'); assert.equal(look('disabled', 'hover', 'pressed'), '#d00000 #000000')
})

test('states: the order in the file does not matter', () => {
  const entries = Object.entries({ 'focus selected': { bg: '#000001' }, 'hover selected': { bg: '#000002' }, hover: { bg: '#000003' }, 'invalid focus': { bg: '#000004' }, selected: { bg: '#000005' } }), on = ['hover', 'focus', 'selected', 'invalid']
  for (const list of [entries, entries.toReversed()]) { const s = themed({ a: field(Object.fromEntries(list)) }).modes.light.a; assert.equal(inStates(s, on.slice(0, 3)).bg.css, '#000001'); assert.equal(inStates(s, on).bg.css, '#000004') }
})

test('states: mistakes are named', () => {
  const fails = (states, message, more) => assert.throws(() => themed({ a: { ...field(states), ...more } }), message)
  fails({ hovered: { bg: '#000' } }, /there is no state "hovered". States: hover, pressed/); fails({ 'disabled hover': { bg: '#000' } }, /never applies/)
  fails({ hover: '#000' }, /expected \{ "bg"/); fails({ hover: { actions: {} } }, /unknown key "actions". A state can change bg, fg, border, outline/)
  fails({ 'hover selected': { bg: '#000' }, 'selected hover': { bg: '#111' } }, /"hover selected" is there twice/); fails({ hover: { bg: 'nope' } }, /light\/a\/states\/hover\/bg: "nope" is not a colour/)
  fails({ hover: { bg: '#000' } }, /use either "hover"/, { hover: '#111' }); assert.throws(() => themed({ 'a-state-b': field({ hover: { bg: '#000' } }) }), /must not contain "-state-"/)
  assert.doesNotThrow(() => themed({ 'a-state-b': { bg: '#fff', fg: { t: '#000' } } }), 'themes without states may use such names')
})

test('states: what a surface takes over with $extends', () => {
  const a = { ...field({ hover: { bg: '#eeeeee' }, focus: { border: { l: '#0000ff' } } }), outline: '#00ff00' }
  const t = themed({ a, same: { $extends: 'a', states: { hover: { fg: { t: '#111111' } } } }, own: { $extends: 'a', bg: '#ffff00' }, old: { $extends: 'a', hover: '#dddddd' } }).modes.light
  assert.deepEqual([t.same.states.hover.bg.css, t.same.states.hover.fg.t.css], ['#eeeeee', '#111111'])
  assert.deepEqual(Object.keys(t.own.states), ['focus'], 'a state with a background belongs to the background of the parent'); assert.equal(t.own.outline.css, '#00ff00')
  assert.deepEqual([t.old.hover.css, Object.keys(t.old.states)], ['#dddddd', ['focus']])
})

test('states: outputs without them stay as they were, combinations that look the same share one surface', () => {
  const plain = themed({ a: { bg: '#fff', fg: { t: '#000' } } }); assert.equal(hasStates(plain), false)
  assert.doesNotMatch(swiftui(plain)['Bass.swift'], /BassState|outline/); assert.doesNotMatch(compose(plain)['Bass.kt'], /stateWords|outline/); assert.doesNotMatch(css(plain)['bass.css'], /state|ring-color/)
  const t = themed({ a: field({ hover: { bg: '#eee' }, disabled: { bg: '#ccc' } }) })
  assert.deepEqual(t.stateTable.a.names, { hover: 'a-state-hover', disabled: 'a-state-disabled' }); assert.deepEqual(looksOf(t), ['a-state-hover', 'a-state-disabled']); assert.deepEqual(t.surfaces, ['a'])
})

test('check looks at states and at the focus ring', () => {
  const find = (t, where) => check(t).filter(w => w.where.endsWith(where)).map(w => w.message)
  const t = themed({ a: { ...field({ selected: { bg: '#222222' }, disabled: { bg: '#111111' }, 'hover selected': { bg: '#333333', fg: { t: '#ffffff' } } }), outline: '#eeeeee' } })
  assert.equal(find(t, 'fg-t').length, 1); assert.match(find(t, 'fg-t')[0], /^hard to read: when selected 1\.\d+:1, recommended/)
  assert.match(find(t, 'a/outline')[0], /focus ring is hard to see: elements on it 1\.\d+:1, recommended 3:1/)
  assert.deepEqual(find(themed({ a: { ...field({}), outline: '#eeeeee' } }, { minimums: { outline: 0 } }), 'outline'), [])
})

test('check names states that only some surfaces of an action have', () => {
  const w = check(normalize(JSON.parse(readFileSync(new URL('../skills/bass/conformance.json', import.meta.url), 'utf8')).states.theme)).filter(w => w.where.includes('/state-'))
  assert.deepEqual(w.map(w => w.where), ['light/button-night/state-disabled', 'dark/button-night/state-disabled']); assert.match(w[0].message, /other surfaces that action-main stands for/)
})

test('about: descriptions for names that exist', () => {
  assert.equal(themed({ a: field({}) }, { about: { 'bg-a': 'The page', 'fg-t': 'Text' } }).about['bg-a'], 'The page')
  assert.throws(() => themed({ a: field({}) }, { about: { a: 'x' } }), /there is no "a" \(write it as "bg-<surface>"/); assert.throws(() => themed({ a: field({}) }, { about: { 'bg-a': 1 } }), /expected a short text/)
})

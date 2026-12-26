import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { extendTailwindMerge } from 'tailwind-merge'
import { normalize, inStates, surfaceIn, valueOf, ringOn } from '../skills/bass/scripts/theme.mjs'
import { css, tailwind, shadcn } from '../skills/bass/scripts/adapters/css.mjs'
import { fromShadcn, leftovers } from '../skills/bass/scripts/shadcn.mjs'
import { conformance, temp, chrome, inBrowser, pixels, near } from './helpers.mjs'

const theme = normalize(conformance.theme), rgb = c => `rgb(${c.join(', ')})`
const nest = c => `<div data-theme="${c.mode}">${c.path.map(s => `<div class="bg-${s}">`).join('')}<p class="fg-${c.role ?? 'base-primary'} t">x</p>${'</div>'.repeat(c.path.length)}</div>`
const extras = `<section id="x" data-theme="light"><div class="bg-base-primary"><div id="default" class="bg-contrast-primary">x</div><div id="both" class="bg-accent-primary fg-accent-primary">x</div>
<div id="ring" class="bg-accent-primary ring-outer">x</div><button id="focus" class="bg-accent-primary focus-ring">x</button><div id="border" class="border-base border">x</div></div></section>`
const script = `<script>
const css = (e, p) => getComputedStyle(e)[p], $ = id => document.getElementById(id)
const cases = [...document.querySelectorAll('.t')].map(p => [css(p.parentElement, 'backgroundColor'), css(p, 'color')])
document.getElementById('out').textContent = JSON.stringify({ cases, defaultText: css($('default'), 'color'), both: css($('both'), 'color'), ring: css($('ring'), 'boxShadow'),
  hover: [...document.styleSheets].flatMap(function walk(s) { return [...s.cssRules].flatMap(r => r.cssRules?.length ? [r.cssText, ...walk(r)] : [r.cssText]) }).some(t => t.includes(':hover') && t.includes('--bass-hover')) })
</script>`
const page = style => `<!doctype html><html><head><style>${style}</style></head><body>${conformance.cases.map(nest).join('')}${extras}<pre id="out"></pre>${script}</body></html>`

function verify(r) {
  conformance.cases.forEach((c, i) => assert.deepEqual(r.cases[i], [rgb(c.bg), rgb(c.fg)], c.name))
  assert.equal(r.defaultText, 'rgb(255, 0, 0)', 'text without a class gets the default colour of its surface')
  assert.equal(r.both, 'rgb(255, 0, 0)', 'an fg class beats the default text colour on the same element')
  assert.match(r.ring, /(^|, )rgb\(255, 0, 0\) 0px 0px 0px 2px/, 'ring-outer uses the surrounding surface'); assert.ok(r.hover)
}
test('plain CSS passes the conformance cases', { skip: !chrome && 'Chrome not found' }, async () => verify(await inBrowser(page(css(theme)['bass.css']), temp())))
test('a real Tailwind build passes the conformance cases', { skip: !chrome && 'Chrome not found' }, async () => {
  const dir = temp(); fs.writeFileSync(path.join(dir, 'bass.tailwind.css'), tailwind(theme)['bass.tailwind.css'])
  fs.symlinkSync(path.resolve('node_modules'), path.join(dir, 'node_modules'))
  fs.writeFileSync(path.join(dir, 'in.css'), '@import "tailwindcss" source(none);\n@import "./bass.tailwind.css";\n@source "./content.html";\n')
  fs.writeFileSync(path.join(dir, 'content.html'), page('') + '<i class="hoverable hover:bg-contrast-primary"></i>')
  execFileSync(process.execPath, [path.resolve('node_modules/@tailwindcss/cli/dist/index.mjs'), '-i', 'in.css', '-o', 'out.css'], { cwd: dir, stdio: 'pipe' })
  const out = fs.readFileSync(path.join(dir, 'out.css'), 'utf8')
  assert.match(out, /\.hover\\:bg-contrast-primary/)
  verify(await inBrowser(page(out), dir))
})
// Runs with the Tailwind build, which also covers fg-*/50.
test('shadows, gradients and opacity steps look as specified', { skip: !chrome && 'Chrome not found' }, async () => {
  const dir = temp(), { shadows, gradients } = conformance
  const body = `<body style="margin:0"><div data-theme="light">${shadows.map(s => `<div class="bg-${s.under}" style="width:160px;height:160px;padding:40px;box-sizing:border-box;overflow:hidden"><div class="bg-${s.on} shadow-${s.shadow}" style="width:80px;height:80px"></div></div>`).join('')}
${gradients.map(g => `<div class="bg-${g.surface}" style="width:${g.size[0]}px;height:${g.size[1]}px"></div>`).join('')}<div class="bg-paper" style="width:100px;height:50px"><div class="fg-base-primary/50" style="width:50px;height:50px;background-color:currentColor"></div></div></div></body>`
  fs.writeFileSync(path.join(dir, 'c.html'), body); fs.symlinkSync(path.resolve('node_modules'), path.join(dir, 'node_modules'))
  fs.writeFileSync(path.join(dir, 'in.css'), '@import "tailwindcss" source(none);\n@source "./c.html";\n' + tailwind(theme)['bass.tailwind.css'])
  const style = execFileSync(process.execPath, [path.resolve('node_modules/@tailwindcss/cli/dist/index.mjs'), '-i', 'in.css'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  const at = await pixels(`<!doctype html><html><head><style>${style}</style></head>${body}</html>`, dir, 400, 1000)
  shadows.forEach((s, i) => s.points.forEach(([x, y, c]) => assert.ok(near(at(x, y + i * 160), c, 8), `${s.name} at ${x},${y}: ${at(x, y + i * 160)} instead of ${c}`)))
  let top = shadows.length * 160
  for (const g of gradients) { for (const [x, y, v] of g.points) assert.ok(near(at(x, y + top), [v, v, v], 6), `gradient: ${at(x, y + top)}`); top += g.size[1] }
  assert.ok(near(at(20, top + 20), [128, 128, 128], 2), `half opacity: ${at(20, top + 20)}`)
})
test('ring-outer and a shadow work on the same element', { skip: !chrome && 'Chrome not found' }, async () => {
  const r = await inBrowser(`<!doctype html><html data-theme="light"><head><style>${css(theme)['bass.css']}</style></head><body class="bg-paper"><p id="p" class="bg-night ring-outer shadow-hard"><b id="b" class="bg-night">x</b></p><pre id="out"></pre><script>
document.getElementById('out').textContent = JSON.stringify(['p', 'b'].map(i => getComputedStyle(document.getElementById(i)).boxShadow))</script></body></html>`, temp())
  assert.match(r[0], /^rgb\(255, 255, 255\) 0px 0px 0px 2px, rgba\(0, 0, 255, 0\.5\) 4px 10px 0px 2px$/); assert.equal(r[1], 'none', 'not inherited')
})
test('the web follows the system until a mode is set', { skip: !chrome && 'Chrome not found' }, async () => {
  const at = attr => `<!doctype html><html ${attr}><head><style>${css(theme)['bass.css']}</style></head><body><p id="p" class="bg-base-primary">x</p><pre id="out"></pre><script>
const s = getComputedStyle(document.getElementById('p')); document.getElementById('out').textContent = JSON.stringify({ dark: matchMedia('(prefers-color-scheme: dark)').matches, bg: s.backgroundColor, scheme: s.colorScheme })</script></body></html>`
  const [free, light, dark] = await Promise.all(['', 'data-theme="light"', 'data-theme="dark"'].map(a => inBrowser(at(a), temp())))
  const expected = { true: ['rgb(0, 0, 0)', 'dark'], false: ['rgb(255, 0, 0)', 'light'] }
  assert.deepEqual([free.bg, free.scheme], expected[free.dark]); assert.deepEqual([light.bg, light.scheme], expected.false); assert.deepEqual([dark.bg, dark.scheme], expected.true)
})
test('Tailwind keeps surfaces whose class names are built at runtime', () => {
  const dir = temp(); fs.writeFileSync(path.join(dir, 't.css'), '@import "tailwindcss" source(none);\n' + tailwind(theme)['bass.tailwind.css']); fs.symlinkSync(path.resolve('node_modules'), path.join(dir, 'node_modules'))
  const out = execFileSync(process.execPath, [path.resolve('node_modules/@tailwindcss/cli/dist/index.mjs'), '-i', 't.css'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  for (const c of ['.bg-glow', '.bg-action-primary', '.fg-accent-primary', '.shadow-hard']) assert.ok(out.includes(`${c} {`), c)
})
test('tailwind-merge resolves conflicts between surfaces and between text roles', async () => {
  const dir = temp(), file = path.join(dir, 'm.mjs'); fs.writeFileSync(file, tailwind(theme)['bass.merge.js'])
  const merge = extendTailwindMerge((await import(file)).bassMerge)
  assert.equal(merge('bg-base-primary p-2 bg-contrast-primary'), 'p-2 bg-contrast-primary'); assert.equal(merge('bg-base-primary bg-action-primary'), 'bg-action-primary')
  assert.equal(merge('bg-base-primary bg-night/50'), 'bg-night/50'); assert.match(tailwind(theme)['bass.merge.d.ts'], /bassMerge/)
  assert.equal(merge('fg-base-primary text-sm fg-accent-primary'), 'text-sm fg-accent-primary')
})
test('without style queries, buttons still follow the surface they are on', { skip: !chrome && 'Chrome not found' }, async () => {
  const old = css(theme)['bass.css'].split('\n').filter(l => !l.trimStart().startsWith('@container ')).join('\n')
  assert.ok(!old.includes('@container'))
  const r = await inBrowser(page(old), temp())
  // A button inside a button needs the queries.
  conformance.cases.forEach((c, i) => { if (c.path.filter(s => s.startsWith('action-')).length < 2) assert.deepEqual(r.cases[i], [rgb(c.bg), c.role ? r.cases[i][1] : rgb(c.fg)], c.name) })
  assert.ok(conformance.cases.some(c => c.path.at(-1).startsWith('action-') && c.path.at(-2) !== theme.surfaces[0]))
})
test('Tailwind: divide and ring know the border roles, and rings combine with shadows', { skip: !chrome && 'Chrome not found' }, async () => {
  const fg = { 'base-primary': '#000' }, t = normalize({ modes: { light: { $shadow: { up: { y: 3, color: 'blue' } }, a: { bg: '#fff', fg, border: { line: '#ff0000' } }, b: { bg: '#000', fg: { 'base-primary': '#fff' }, border: { line: '#00ff00' } } } } })
  const list = id => `<div id="${id}" class="divide-y divide-line"><p>1</p><p>2</p></div>`
  const body = `<body class="bg-a">${list('la')}<div class="bg-b">${list('lb')}<i id="half" class="ring-1 ring-line/50">x</i></div><p id="both" class="ring-2 ring-line shadow-up"><b id="in" class="shadow-up">x</b></p><p id="outer" class="shadow-up ring-outer">x</p><p id="none" class="shadow-up shadow-none">x</p></body>`
  const dir = temp(); fs.writeFileSync(path.join(dir, 'c.html'), body); fs.symlinkSync(path.resolve('node_modules'), path.join(dir, 'node_modules'))
  fs.writeFileSync(path.join(dir, 'in.css'), '@import "tailwindcss" source(none);\n@source "./c.html";\n' + tailwind(t)['bass.tailwind.css'])
  const style = execFileSync(process.execPath, [path.resolve('node_modules/@tailwindcss/cli/dist/index.mjs'), '-i', 'in.css'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  const r = await inBrowser(`<!doctype html><html><head><style>${style}</style></head>${body.replace('</body>', '')}<pre id="out"></pre><script>
const $ = id => getComputedStyle(document.getElementById(id)), line = id => getComputedStyle(document.getElementById(id).firstElementChild).borderBottomColor
document.getElementById('out').textContent = JSON.stringify({ la: line('la'), lb: line('lb'), half: $('half').boxShadow, both: $('both').boxShadow, inner: $('in').boxShadow, outer: $('outer').boxShadow })</script></body></html>`, dir)
  assert.equal(r.la, 'rgb(255, 0, 0)'); assert.equal(r.lb, 'rgb(0, 255, 0)'); assert.match(r.half, /0\.5\)/)
  assert.match(r.both, /rgb\(255, 0, 0\) 0px 0px 0px 2px/); assert.match(r.both, /rgb\(0, 0, 255\) 0px 3px/); assert.doesNotMatch(r.inner, /255, 0, 0/, 'the ring is not inherited')
  assert.match(r.outer, /rgb\(255, 255, 255\) 0px 0px 0px 2px/); assert.match(r.outer, /rgb\(0, 0, 255\) 0px 3px/)
})

/** A real Tailwind build of a page body. */
function build(css, body) {
  const dir = temp(); fs.writeFileSync(path.join(dir, 'c.html'), body); fs.symlinkSync(path.resolve('node_modules'), path.join(dir, 'node_modules'))
  fs.writeFileSync(path.join(dir, 'in.css'), `@import "tailwindcss" source(none);\n@source "./c.html";\n${css}`)
  return [execFileSync(process.execPath, [path.resolve('node_modules/@tailwindcss/cli/dist/index.mjs'), '-i', 'in.css'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }), dir]
}
/** Text and background colour of every element with an id. */
const looks = (style, body, dir, html = '') => inBrowser(`<!doctype html><html ${html}><head><style>${style}</style></head>${body}<pre id="out"></pre><script>
document.getElementById('out').textContent = JSON.stringify(Object.fromEntries([...document.querySelectorAll('[id]:not(#out)')].map(e => [e.id, [getComputedStyle(e).color, getComputedStyle(e).backgroundColor]])))</script></html>`, dir)

test('Tailwind: a surface with an opacity step is still a surface', { skip: !chrome && 'Chrome not found' }, async () => {
  const body = '<body class="bg-paper"><div id="half" class="bg-night/50"><p id="in" class="fg-base-primary">x</p></div><div id="full" class="bg-night">x</div><div id="low" class="bg-night/10">x</div></body>'
  const [style, dir] = build(tailwind(theme)['bass.tailwind.css'], body), r = await looks(style, body, dir, 'data-theme="light"')
  assert.equal(r.half[0], 'rgb(255, 255, 255)'); assert.equal(r.in[0], 'rgb(255, 255, 255)'); assert.match(r.half[1], /0\.5\)$/); assert.equal(r.full[1], 'rgb(0, 0, 0)'); assert.deepEqual(r.low, ['rgb(0, 0, 0)', 'rgba(0, 0, 0, 0)'], 'below 50 % it is not a surface')
})
test('hover can turn a surface into another one, with everything on it', { skip: !chrome && 'Chrome not found' }, async () => {
  const body = '<body class="bg-paper"><div id="off" class="bg-turning hoverable">x</div><div id="on" class="bg-turning hoverable now">x<p id="in" class="fg-base-primary">x</p><b id="button" class="bg-action-primary">x</b></div><div id="plain" class="bg-base-primary hoverable now">x</div></body>'
  const { bg, fg } = conformance.pressedInto, held = s => s.replaceAll(':hover', '.now'), [style, dir] = build(tailwind(theme)['bass.tailwind.css'], body)
  for (const s of [css(theme)['bass.css'], style]) {
    const r = await looks(held(s), body, dir, 'data-theme="light"')
    assert.deepEqual(r.off, ['rgb(0, 0, 0)', 'rgb(255, 255, 255)']); assert.deepEqual(r.on, [rgb(fg), rgb(bg)]); assert.equal(r.in[0], rgb(fg))
    assert.deepEqual(r.button, ['rgb(0, 0, 255)', 'rgb(255, 0, 0)'], 'buttons on it follow'); assert.deepEqual(r.plain, ['rgb(0, 0, 255)', 'rgb(128, 0, 0)'])
  }
})
test('the CSS writes shared values once, also with nested modes', { skip: !chrome && 'Chrome not found' }, async () => {
  const fg = { strong: 'black', muted: 'gray' }, t = normalize({ defaultText: 'strong', modes: { light: { page: { bg: 'white', fg }, card: { $extends: 'page', bg: '#eeeeee' } }, dark: { $extends: 'light', page: { bg: 'black', fg: { strong: 'white' } } }, third: { $extends: 'light', page: { bg: 'red' } } } })
  const small = css(t)['bass.css'], full = css(t, { full: true })['bass.css']
  assert.ok(!small.includes('--bass-card--fg-strong')); assert.equal(small.split('--bass-page--fg-muted: ').length, 2, 'the same in every mode: written once')
  assert.ok(full.split('--bass-card--fg-strong: ').length > 3)
  const body = '<body class="bg-page"><section data-theme="dark"><p id="a" class="bg-card">x</p><div data-theme="light"><p id="b" class="bg-card">x</p><p id="c" class="bg-page">x</p></div><div data-theme="third"><p id="d" class="bg-page">x</p></div></section></body>'
  const [a, b] = await Promise.all([small, full].map(s => looks(s, body, temp()))); assert.deepEqual(a, b)
  assert.deepEqual(a, { a: ['rgb(255, 255, 255)', 'rgb(238, 238, 238)'], b: ['rgb(0, 0, 0)', 'rgb(238, 238, 238)'], c: ['rgb(0, 0, 0)', 'rgb(255, 255, 255)'], d: ['rgb(0, 0, 0)', 'rgb(255, 0, 0)'] })
})
test('modes can be switched with classes', () => {
  const out = css(theme, { switch: 'class' })['bass.css']
  assert.match(out, /:root, \.light \{/); assert.match(out, /\n\.dark \{/); assert.doesNotMatch(out, /data-theme|prefers-color-scheme/); assert.throws(() => css(theme, { switch: 'x' }), /"switch"/)
})
test('"live" lets a page replace the palette at runtime, on :root and further down', { skip: !chrome && 'Chrome not found' }, async () => {
  const json = { defaultText: 'strong', palette: { ink: '#111111', paper: '#ffffff', brand: '#0000ff', quiet: '{ink/50%}' }, modes: { light: { page: { bg: '{paper}', fg: { strong: '{ink}', muted: '{quiet}' } }, brand: { bg: '{brand}', fg: { strong: 'white', muted: '{paper/80%}' } } }, dark: { $extends: 'light', $palette: { ink: '#eeeeee', paper: '#000000' }, brand: { fg: { strong: 'yellow' } } } } }
  const plain = normalize(json), live = normalize(json, { live: true }), body = '<body class="bg-page"><p id="a" class="fg-muted">x</p><div class="bg-brand"><p id="b">x</p><p id="c" class="fg-muted">x</p></div><section style="--ink:#00ff00;--paper:#ff0000"><div class="bg-page"><p id="d" class="fg-strong">x</p><i id="e" class="bg-page">x</i></div></section></body>'
  for (const mode of ['light', 'dark']) { const [x, y] = await Promise.all([plain, live].map(t => looks(css(t)['bass.css'], body.replace(/ style="[^"]*"/, ''), temp(), `data-theme="${mode}"`))); assert.deepEqual(Object.keys(x), Object.keys(y)); for (const k of ['b', 'd', 'e']) assert.deepEqual(y[k], x[k], `${mode} ${k}: looks the same as without "live"`) }
  const [style, at] = build(tailwind(live)['bass.tailwind.css'], body)
  for (const [s, dir] of [[css(live)['bass.css'], temp()], [style, at]]) {
    const r = await looks(s + ':root { --ink: #123456; --brand: #ff00ff }', body, dir, 'data-theme="light"')
    assert.equal(r.e[0], 'rgb(0, 255, 0)'); assert.equal(r.e[1], 'rgb(255, 0, 0)'); assert.equal(r.d[0], 'rgb(0, 255, 0)'); assert.equal(r.b[0], 'rgb(255, 255, 255)', 'its own value stays')
    const page = await looks(s + ':root { --ink: #123456 }', body.replace('fg-muted">x</p><div', 'fg-strong">x</p><div'), dir, 'data-theme="light"'); assert.equal(page.a[0], 'rgb(18, 52, 86)')
  }
})
test('a shadcn/ui project follows its surfaces without touching a component', { skip: !chrome && 'Chrome not found' }, async () => {
  const dir = temp(), file = path.join(dir, 'globals.css'), base = `
:root { --radius: 1rem; --background: hsl(0 0% 100%); --foreground: #000000; --primary: #0000ff; --primary-foreground: #ffff00; --muted: #eeeeee; --muted-foreground: #777777; --destructive: #ff0000; --warning: #ffaa00; --warning-foreground: #331100; --success: #008844; --border: #cccccc; --chart-1: red; }
.dark { --background: #000000; --foreground: #ffffff; --primary: #ffffff; --primary-foreground: #000000; --muted-foreground: #aaaaaa; }
@media print { :root { --background: red; } }
@theme inline { ${['background', 'foreground', 'primary', 'primary-foreground', 'muted', 'muted-foreground', 'destructive', 'border'].map(n => `--color-${n}: var(--${n});`).join(' ')} }`
  fs.writeFileSync(path.join(dir, 'vars.css'), base); fs.writeFileSync(file, '@import "tailwindcss";\n@import "./vars.css";\n')
  const { theme: json, notes } = fromShadcn(file, path.join(dir, 'bass.theme.json')), t = normalize(json)
  assert.deepEqual(t.surfaces, ['background', 'muted', 'primary', 'destructive', 'warning']); assert.equal(notes.length, 4); assert.deepEqual(json.outputs.map(o => [o.target, o.out, o.switch, o.live]), [['tailwind', 'bass', 'class', true], ['shadcn', 'bass', 'class', true]])
  assert.deepEqual(leftovers(dir, ['background', 'primary']), [[path.join(dir, 'vars.css'), ['background', 'primary']]])
  const { light: l } = json.modes; assert.equal(l.background.fg.success, '{success}'); assert.equal(l.background.border.warning, '{warning}'); assert.equal(l.primary.fg.success, '{primary-foreground}'); assert.equal(l.warning.fg.warning, '{warning-foreground}')
  assert.equal(l.primary.fg.muted, '{primary-foreground/80%}'); assert.equal(l.destructive.fg.muted, 'white', 'no weaker step of plain white'); assert.match(notes.join(), /primary.* at 80 %/)
  assert.deepEqual([l.background, l.primary, l.muted].map(s => s.actions?.primary), ['primary', 'background', undefined]); assert.match(notes.join(), /main button .* primary/)
  const body = '<body class="bg-background text-foreground"><p id="page" class="text-muted-foreground">x</p><div class="bg-primary/90"><p id="muted" class="text-muted-foreground">x</p><p id="own" class="text-primary-foreground/50">x</p><p id="link" class="text-primary">x</p></div><i id="line" class="bg-border"></i><div class="bg-warning"><i id="line2" class="bg-border"></i></div><i id="direct" style="color:var(--primary)">x</i><i id="soft" class="bg-destructive/10 text-destructive">x</i><i id="warn" class="bg-warning">x</i><b id="go" class="bg-action-primary">x</b><div class="bg-primary"><b id="go2" class="bg-action-primary">x</b></div></body>'
  const by = { switch: 'class' }, [style, at] = build(tailwind(t, by)['bass.tailwind.css'] + shadcn(t, by)['bass.shadcn.css'] + base, body)
  // Browsers write mixed colours as color(srgb …), it is the same colour.
  const plain = r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.map(c => c.replace(/^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+) \/ ([\d.]+)\)$/, (_, r, g, b, a) => `rgba(${[r, g, b].map(x => Math.round(x * 255)).join(', ')}, ${a})`))]))
  const light = await looks(style, body, at), dark = await looks(style, body, at, 'class="dark"')
  const live = normalize(json, { live: true }), [liveStyle, liveAt] = build(tailwind(live, by)['bass.tailwind.css'] + shadcn(live, by)['bass.shadcn.css'] + base, body)
  assert.deepEqual(plain(await looks(liveStyle, body, liveAt)), light, '"live" looks the same'); assert.deepEqual(plain(await looks(liveStyle, body, liveAt, 'class="dark"')), dark); assert.ok(liveStyle.length < style.length)
  json.modes.dark.background = { border: { border: '#123456' } }; const own = normalize(json, { live: true })
  assert.doesNotMatch(shadcn(own, by)['bass.shadcn.css'], /--border: var\(--bass-background--border-border\)/, 'would be circular, because light refers to --border')
  const customer = plain(await looks(`${liveStyle} :root { --primary: #008000; --primary-foreground: #00ffff }`, body, liveAt)); assert.deepEqual(['muted', 'direct'].map(k => customer[k][0]), ['rgba(0, 255, 255, 0.8)', 'rgb(0, 128, 0)'])
  assert.deepEqual(['page', 'muted', 'link', 'direct', 'warn'].map(k => light[k][0]), ['rgb(119, 119, 119)', 'rgba(255, 255, 0, 0.8)', 'rgb(255, 255, 0)', 'rgb(0, 0, 255)', 'rgb(51, 17, 0)']); assert.match(light.own[0], /0\.5\)$/)
  assert.deepEqual([light, dark].map(r => [r.go[1], r.go2[1]]), [['rgb(0, 0, 255)', 'rgb(255, 255, 255)'], ['rgb(255, 255, 255)', 'rgb(0, 0, 0)']], 'the main button stands out on its own colour')
  assert.equal(light.line[1], 'rgb(204, 204, 204)'); assert.notEqual(light.line2[1], light.line[1], 'a separator is a line of the surface it is on')
  assert.equal(light.soft[0], 'rgb(255, 0, 0)'); assert.match(light.soft[1], /0\.1\)$/)
  assert.deepEqual(['page', 'muted', 'direct'].map(k => dark[k][0]), ['rgb(170, 170, 170)', 'rgba(0, 0, 0, 0.8)', 'rgb(255, 255, 255)'])
  // Lines of the page that vanish on a filled surface are drawn in its text colour, those the project chose stay.
  fs.writeFileSync(file, ':root { --background: #fff; --foreground: #000; --primary: #00f; --primary-foreground: #fff; --border: #ccc; --ring: #00f; --sidebar: #00c; --sidebar-foreground: #fff; --sidebar-ring: #00d; } .dark { --background: #000; --foreground: #fff; --sidebar: #111 }')
  const lines = fromShadcn(file, file), { light: m, dark: d } = lines.theme.modes; assert.deepEqual(m.primary.border, { ring: '{primary-foreground/70%}' }); assert.deepEqual(m.sidebar.border, { ring: '{sidebar-ring}' })
  assert.equal(m.sidebar.actions.primary, 'background'); assert.equal(d.sidebar.actions.primary, 'primary', 'each mode gets what stands out there'); normalize(lines.theme)
  fs.writeFileSync(file, ':root { --background: 0 0% 100%; --foreground: 0 0% 0%; }'); assert.throws(() => fromShadcn(file, file), /Tailwind v3/)
  fs.writeFileSync(file, 'p { color: red }'); assert.throws(() => fromShadcn(file, file), /--background/)
})

const STATE = { hover: 'data-hover', pressed: 'data-active', focus: 'data-focus', selected: 'aria-selected="true"', invalid: 'aria-invalid="true"', disabled: 'disabled' }
/** A page cannot hover by itself, so attributes stand in for what the mouse and keyboard do. */
const still = css => css.replace(/:hover\b/g, '[data-hover]').replace(/:active\b/g, '[data-active]').replace(/:focus-visible\b/g, '[data-focus]')
const readStates = `<script>const css = (e, p) => getComputedStyle(e)[p]
document.getElementById('out').textContent = JSON.stringify([...document.querySelectorAll('.x')].map(e => [css(e, 'backgroundColor'), css(e, 'color'), css(e, 'borderTopColor'), css(e, 'outlineColor'), css(e.querySelector('i') ?? e, 'boxShadow'), css(e, 'backgroundImage')]))</script>`

test('states: CSS and Tailwind pass the conformance cases', { skip: !chrome && 'needs Chrome' }, async () => {
  const { theme: json, cases } = conformance.states, theme = normalize(json)
  const body = cases.map(c => `<div data-theme="${c.mode}">${c.path.slice(0, -1).map(s => `<div class="bg-${s}">`).join('')}<button class="x bg-${c.path.at(-1)} border-line focus-ring" ${c.active.map(a => STATE[a]).join(' ')} style="border-style:solid">x<i class="ring-outer"></i></button>${'</div>'.repeat(c.path.length)}`).join('\n')
  for (const [name, [style, dir]] of Object.entries({ css: [css(theme)['bass.css'], temp()], tailwind: build(tailwind(theme)['bass.tailwind.css'], body) })) {
    const seen = await inBrowser(`<!doctype html><style>${still(style)}</style><body>${body}<pre id="out"></pre>${readStates}</body>`, dir)
    cases.forEach((c, i) => {
      assert.deepEqual(seen[i].slice(0, 3), [c.bg, c.fg, c.line].map(rgb), `${name}: ${c.name}`)
      if (c.ring) assert.equal(seen[i][3], rgb(c.ring), `${name}, ring: ${c.name}`)
      assert.ok(seen[i][4].includes(rgb(c.bg)), `${name}, ring-outer inside: ${c.name}`)
    })
  }
})

test('states: every combination, with old hover colours, gradients and other modes next to them', { skip: !chrome && 'needs Chrome' }, async () => {
  const F = (bg, text) => ({ bg, fg: { text } })
  const theme = normalize({ defaultText: 'text', modes: { light: {
    page: { ...F('#ffffff', '#000001'), fg: { text: '#000001', muted: '#000002' }, border: { line: '#000003' }, actions: { a: 'all', b: 'old', c: 'mixed' } },
    deep: { ...F('#000010', '#ffffff'), outline: '#aaaaaa', actions: { a: 'old', b: 'mixed', c: 'all' } },
    all: { ...F({ gradient: ['#100000', '#200000'] }, '#ffff01'), states: { hover: { bg: '#300000' }, pressed: { fg: { text: '#ffff02' } }, focus: { border: { line: '#ffff03' }, outline: '#ffff04' }, selected: { bg: { gradient: ['#400000', '#500000'], angle: 10 } }, invalid: { fg: { muted: '#ffff05' } }, disabled: { bg: '#600000', outline: '#ffff06' }, 'focus selected': { fg: { text: '#ffff07' } }, 'selected pressed': { bg: '#700000' } } },
    old: { ...F('#001000', '#ffff10'), hover: '#002000' },
    mixed: { ...F('#000030', '#ffff20'), hover: '#000040', states: { selected: { bg: '#000050' }, invalid: { border: { line: '#ffff21' } } } } },
  dark: { $extends: 'light', all: { fg: { text: '#eeeeee' }, states: { hover: { bg: '#310000' }, focus: { outline: '#eeee04' } } } } } })
  const all = [], order = ['hover', 'pressed', 'focus', 'selected', 'invalid', 'disabled']
  for (const mode of ['light', 'dark']) for (const outer of ['page', 'deep']) for (const action of ['a', 'b', 'c']) for (let i = 0; i < 64; i++) all.push({ mode, outer, name: theme.modes[mode][outer].actions[action], action, on: order.filter((_, n) => i >> n & 1) })
  const body = all.map(c => `<div data-theme="${c.mode}"><div class="bg-${c.outer}"><button class="x bg-action-${c.action} hoverable border-line focus-ring" ${c.on.map(a => STATE[a]).join(' ')} style="border-style:solid">x</button></div></div>`).join('\n')
  for (const [style, dir] of [[css(theme)['bass.css'], temp()], build(tailwind(theme)['bass.tailwind.css'], body)]) {
    const seen = await inBrowser(`<!doctype html><style>${still(style)}</style><body>${body}<pre id="out"></pre>${readStates}</body>`, dir)
    const text = c => rgb([c.r, c.g, c.b])
    all.forEach((c, i) => {
      const s = inStates(surfaceIn(theme, c.mode, c.name), c.on), hovered = c.on.includes('hover') && !c.on.includes('disabled') && s.hover, bg = hovered || s.bg, what = JSON.stringify(c)
      const flat = bg.css
      assert.deepEqual(seen[i].slice(0, 3), [flat.startsWith('#') ? text(bg.colors[0]) : flat, text(s.fg.text.color), text(valueOf(theme, s, 'border', 'line').color)], what)
      assert.equal(seen[i][5] === 'none', !bg.gradient, what)
      if (c.on.includes('focus')) assert.equal(seen[i][3], text(ringOn(theme, surfaceIn(theme, c.mode, c.outer), s).color), what)
    })
  }
})

test('states win over a Tailwind colour with the name of the surface', { skip: !chrome && 'needs Chrome' }, async () => {
  const look = { fg: { foreground: '#000000' }, border: { border: '#cccccc' } }
  const theme = normalize({ defaultText: 'foreground', palette: { primary: '#111111', input: '#222222', card: '#333333' }, modes: { light: { background: { bg: '#ffffff', ...look }, card: { bg: '#444444', ...look },
    primary: { bg: '{primary}', ...look, states: { selected: { bg: '#aa0000' } } }, input: { bg: '#eeeeee', ...look, states: { invalid: { border: { border: '#ff0000' } } } } } } }, { live: true })
  const dir = temp(), body = '<div class="bg-primary" aria-selected="true"><i class="t bg-primary"></i><i class="t bg-primary/10"></i></div><i class="t bg-primary" aria-selected="true"></i><i class="t bg-input"></i><i class="t bg-card"></i>'
  fs.symlinkSync(path.resolve('node_modules'), path.join(dir, 'node_modules')); fs.writeFileSync(path.join(dir, 'c.html'), body)
  // As in a shadcn/ui project, which keeps its own colours.
  fs.writeFileSync(path.join(dir, 'in.css'), '@import "tailwindcss" source(none);\n@source "./c.html";\n@theme inline { --color-primary: var(--primary); --color-input: var(--input); --color-card: var(--card); }\n' + tailwind(theme, { live: true })['bass.tailwind.css'] + shadcn(theme, { live: true })['bass.shadcn.css'])
  const style = execFileSync(process.execPath, [path.resolve('node_modules/@tailwindcss/cli/dist/index.mjs'), '-i', 'in.css'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  const got = await inBrowser(`<!doctype html><style>${style}</style><body>${body}<pre id="out"></pre><script>document.getElementById('out').textContent = JSON.stringify([...document.querySelectorAll('.t')].map(e => getComputedStyle(e).backgroundColor))</script></body>`, dir)
  assert.equal(got[0], 'rgb(17, 17, 17)', 'the state of the outer surface stays outside'); assert.match(got[1], /^oklab\(0\.177.* \/ 0\.1\)/, 'a light tint keeps the plain colour')
  assert.deepEqual(got.slice(2), ['rgb(170, 0, 0)', 'rgb(238, 238, 238)', 'rgb(68, 68, 68)'])
})

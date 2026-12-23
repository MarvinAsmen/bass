import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { extendTailwindMerge } from 'tailwind-merge'
import { normalize } from '../skills/bass/scripts/theme.mjs'
import { css, tailwind } from '../skills/bass/scripts/adapters/css.mjs'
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
  assert.match(r.ring, /^rgb\(255, 0, 0\)/, 'ring-outer uses the surrounding surface'); assert.ok(r.hover)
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
  assert.equal(merge('fg-base-primary text-sm fg-accent-primary'), 'text-sm fg-accent-primary')
})

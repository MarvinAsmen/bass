// Turns the colour schemes of a Material 3 project (Theme.kt, Color.kt) into a theme. Every value is taken over as it is; what Material has no colour for uses the closest one it has.
import fs from 'node:fs'
import path from 'node:path'
import { ThemeError } from './theme.mjs'
import { parse, contrast, over } from './color.mjs'
import { SLOTS } from './adapters/compose.mjs'

const SOFT = ['background', 'surface', 'surface-container-lowest', 'surface-container-low', 'surface-container', 'surface-container-high', 'surface-container-highest', 'surface-variant'], ACCENTS = ['primary', 'secondary', 'tertiary', 'error']
const FILLED = [...ACCENTS.flatMap(a => [a, `${a}-container`]), 'inverse-surface'], QUIET = 80
const textOf = s => s === 'inverse-surface' ? 'inverse-on-surface' : s.startsWith('surface-container') ? 'on-surface' : `on-${s}`
/** Material's own colours, light and dark, for what a project leaves out. */
const DEFAULTS = {
  'primary': ['#6750a4', '#d0bcff'], 'on-primary': ['#ffffff', '#381e72'], 'primary-container': ['#eaddff', '#4f378b'], 'on-primary-container': ['#21005d', '#eaddff'],
  'secondary': ['#625b71', '#ccc2dc'], 'on-secondary': ['#ffffff', '#332d41'], 'secondary-container': ['#e8def8', '#4a4458'], 'on-secondary-container': ['#1d192b', '#e8def8'],
  'tertiary': ['#7d5260', '#efb8c8'], 'on-tertiary': ['#ffffff', '#492532'], 'tertiary-container': ['#ffd8e4', '#633b48'], 'on-tertiary-container': ['#31111d', '#ffd8e4'],
  'error': ['#b3261e', '#f2b8b5'], 'on-error': ['#ffffff', '#601410'], 'error-container': ['#f9dedc', '#8c1d18'], 'on-error-container': ['#410e0b', '#f9dedc'],
  'background': ['#fef7ff', '#141218'], 'on-background': ['#1d1b20', '#e6e0e9'], 'surface': ['#fef7ff', '#141218'], 'on-surface': ['#1d1b20', '#e6e0e9'],
  'surface-variant': ['#e7e0ec', '#49454f'], 'on-surface-variant': ['#49454f', '#cac4d0'], 'inverse-surface': ['#322f35', '#e6e0e9'], 'inverse-on-surface': ['#f5eff7', '#322f35'],
  'outline': ['#79747e', '#938f99'], 'outline-variant': ['#cac4d0', '#49454f']
}
const NAMED = { White: '#ffffff', Black: '#000000', Red: '#ff0000', Green: '#00ff00', Blue: '#0000ff', Yellow: '#ffff00', Cyan: '#00ffff', Magenta: '#ff00ff', Gray: '#888888', DarkGray: '#444444', LightGray: '#cccccc', Transparent: '#00000000' }
const kebab = s => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()

/** What stands between the bracket at "from" and the one that closes it. */
function inside(text, from) { let depth = 0; for (let i = from; i < text.length; i++) { if (text[i] === '(') depth++; if (text[i] === ')' && !--depth) return text.slice(from + 1, i) } return '' }
/** Splits at commas that are not in brackets. */
function args(text) { const out = ['']; let depth = 0; for (const c of text) { if (c === '(') depth++; if (c === ')') depth--; if (c === ',' && !depth) out.push(''); else out[out.length - 1] += c } return out.map(a => a.trim()).filter(Boolean) }
function hex(argb) { const v = argb.replaceAll('_', '').padStart(8, '0').toLowerCase(); return `#${v.slice(2)}${v.startsWith('ff') ? '' : v.slice(0, 2)}` }

/** Returns { theme, notes, code } from Theme.kt or the folder it is in. "code" says where the generated file belongs. */
export function fromMaterial(from, out) {
  const folder = fs.statSync(from).isDirectory() ? from : path.dirname(from), notes = []
  const source = fs.readdirSync(folder).filter(f => f.endsWith('.kt')).sort().map(f => fs.readFileSync(path.join(folder, f), 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
  const values = Object.fromEntries([...source.matchAll(/\bval\s+(\w+)\s*(?::\s*Color\s*)?=\s*([^\n]+)/g)].map(m => [m[1], m[2].replace(/[\s;}]+$/, '')]))
  const colour = (text, seen = []) => {
    const literal = text.match(/^Color\(\s*0x([\da-f_]{6,9})L?\s*\)$/i)?.[1]; if (literal) return hex(literal)
    const name = text.match(/^(?:\w+\.)*(\w+)$/)?.[1]
    return /^Color\.\w+$/.test(text) ? NAMED[name] : name && !seen.includes(name) && values[name] ? colour(values[name], [...seen, name]) : undefined
  }
  const found = [], unread = []
  for (const m of source.matchAll(/\bval\s+(\w+)\s*(?::\s*ColorScheme\s*)?=\s*(light|dark)ColorScheme\s*\(/g)) {
    const palette = {}
    for (const arg of args(inside(source, m.index + m[0].length - 1))) {
      const [, slot, value] = arg.match(/^(\w+)\s*=\s*([\s\S]+)$/) ?? [], name = slot && kebab(slot)
      if (!SLOTS.includes(name)) continue
      const c = colour(value.trim()); if (c) palette[name] = c; else unread.push(`${m[1]}.${slot}`)
    }
    found.push({ name: m[1], scheme: m[2], palette })
  }
  if (!found.length) throw new ThemeError(`${from}: found no lightColorScheme(...) or darkColorScheme(...). Pass the Theme.kt of a Material 3 project, or the folder it is in`)
  if (unread.length) notes.push(`could not read ${unread.join(', ')}. Material's own colour is used there, please set the right one`)

  // The first light scheme is "light", the first dark one "dark". The others keep their name: MediumContrastLight becomes "medium-contrast-light".
  found.sort((a, b) => (b.scheme === 'light') - (a.scheme === 'light'))
  const names = new Set(), other = s => kebab(s.replace(/(Color)?(Scheme|Palette|s)$/i, '').replace(/(Color)?Scheme/i, '')) || 'theme'
  for (const f of found) { f.mode = names.has(f.scheme) ? other(f.name) : f.scheme; while (names.has(f.mode)) f.mode += '-2'; names.add(f.mode) }
  found.sort((a, b) => ['dark', 'light'].indexOf(b.mode) - ['dark', 'light'].indexOf(a.mode))
  const added = new Set()
  for (const f of found) for (const [k, pair] of Object.entries(DEFAULTS)) if (!f.palette[k]) { f.palette[k] = pair[+(f.scheme === 'dark')]; added.add(k) }
  // What only some schemes set is Material's business: it looks different in each.
  const every = SLOTS.filter(k => found.every(f => f.palette[k])), some = SLOTS.filter(k => !every.includes(k) && found.some(f => f.palette[k]))
  for (const f of found) for (const k of some) delete f.palette[k]
  if (added.size) notes.push(`your schemes leave out ${[...added].map(k => k.replace(/-(.)/g, (_, c) => c.toUpperCase())).join(', ')}. The palette has Material's own colours for them, change them if you like`)
  if (some.length) notes.push(`not every scheme sets ${some.join(', ')}, so the theme leaves them to Material`)

  const surfaces = [...SOFT, ...FILLED].filter(s => every.includes(s)), quiet = new Set()
  const at = (p, s) => { const c = parse(p[s]); return c.a === 1 ? c : over(c, parse(p.background)) }
  const own = f => Object.fromEntries(surfaces.map(s => {
    const p = f.palette, bg = at(p, s), text = textOf(s), name = `{${text}}`, out = a => contrast(at(p, a), bg)
    // The main button stands out everywhere. Its colour is also Material's colour for links and selected icons, so it has to be readable.
    const choice = ['primary', 'primary-container', 'surface', 'inverse-surface'], action = choice.find(a => out(a) >= 4.5) ?? choice.sort((a, b) => out(b) - out(a))[0]
    if (SOFT.includes(s)) return [s, { fg: { foreground: name }, actions: { primary: action } }]
    const c = parse(p[text]), faded = contrast(over({ ...c, a: c.a * QUIET / 100 }, bg), bg) >= 4.5
    if (faded) quiet.add(s)
    const accent = s === 'inverse-surface' && every.includes('inverse-primary') ? '{inverse-primary}' : name
    return [s, { fg: { foreground: name, muted: faded ? `{${text}/${QUIET}%}` : name, primary: accent, secondary: name, tertiary: name, error: name }, actions: { primary: action } }]
  }))
  const [first, ...rest] = found, start = own(first)
  const modes = { [first.mode]: Object.fromEntries(surfaces.map((s, i) => [s, i
    ? { $extends: 'background', bg: `{${s}}`, ...start[s], ...FILLED.includes(s) && { border: { outline: `{${textOf(s)}/70%}`, 'outline-variant': `{${textOf(s)}/30%}` } } }
    : { bg: '{background}', fg: { ...start[s].fg, muted: '{on-surface-variant}', ...Object.fromEntries(ACCENTS.map(a => [a, `{${a}}`])) }, border: { outline: '{outline}', 'outline-variant': '{outline-variant}' }, actions: start[s].actions }])) }
  if (first.scheme === 'dark') modes[first.mode].$scheme = 'dark'
  for (const f of rest) {
    const mine = own(f), mode = { $extends: first.mode, $scheme: f.scheme, $palette: f.palette }
    for (const s of surfaces) for (const kind of ['fg', 'actions']) for (const [k, v] of Object.entries(mine[s][kind])) if (v !== start[s][kind][k]) ((mode[s] ??= {})[kind] ??= {})[k] = v
    modes[f.mode] = mode
  }
  if (quiet.size) notes.push(`Material has no colour for less important text on filled surfaces. The theme uses the text colour there at ${QUIET} % where that is readable, change "muted" if you want another one`)
  const pkg = source.match(/^\s*package\s+([\w.]+)/m)?.[1], where = path.join(folder, 'bass'), to = path.relative(path.dirname(out), where).split(path.sep).join('/')
  return { notes, folder: where, package: pkg ? `${pkg}.bass` : 'bass', schemes: found.map(f => [f.name, f.mode]),
    theme: { defaultText: 'foreground', palette: first.palette, modes, outputs: [{ target: 'compose', out: to, package: pkg ? `${pkg}.bass` : 'bass', material: true }] } }
}

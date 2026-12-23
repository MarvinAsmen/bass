// Turns the variables of a shadcn/ui project into a theme. Every value is taken over as it is; what shadcn/ui has no variable for uses the closest one it has.
import fs from 'node:fs'
import path from 'node:path'
import { ThemeError } from './theme.mjs'
import { parse, contrast, worstContrast, over } from './color.mjs'

const SOFT = ['card', 'popover', 'secondary', 'muted', 'accent', 'sidebar', 'sidebar-accent'], ORDER = ['background', ...SOFT.slice(0, 5), 'primary', 'destructive', ...SOFT.slice(5), 'sidebar-primary']
const STATUS = ['success', 'positive', 'warning', 'caution', 'info', 'error', 'danger']
const LINES = ['border', 'input', 'ring', 'sidebar-border', 'sidebar-ring']

/** The file and everything it imports from the project itself. */
function readCss(file, seen = new Set()) {
  if (seen.has(path.resolve(file))) return ''
  seen.add(path.resolve(file))
  return fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@import\s+(?:url\()?["'](\.[^"']+)["']\)?[^;]*;/g, (_, name) => { const next = path.resolve(path.dirname(file), name); return fs.existsSync(next) && !/^bass\.\w+\.css$/.test(path.basename(next)) ? readCss(next, seen) : '' })
}

/** Rules as { selector, variables }, without those inside @media or @theme. */
function* rules(css) {
  const open = []; let from = 0
  for (let i = 0; i < css.length; i++) {
    if (css[i] === ';' && !open.length) from = i + 1
    if (css[i] === '{') { open.push(css.slice(from, i).split(';').at(-1).trim()); from = i + 1 }
    if (css[i] === '}') {
      const selector = open.pop() ?? ''
      if (open.every(o => /^@layer\b/.test(o))) yield { selector, variables: Object.fromEntries([...css.slice(from, i).matchAll(/--([\w-]+)\s*:\s*([^;]+)/g)].map(m => [m[1], m[2].trim()])) }
      from = i + 1
    }
  }
}

/** Colours of a "live" theme that CSS files in this folder still set themselves. They would win over the theme. */
export function leftovers(folder, names) {
  if (!fs.existsSync(folder)) return []
  return fs.readdirSync(folder).filter(f => f.endsWith('.css') && !f.startsWith('bass.')).map(f => {
    const own = fs.readFileSync(path.join(folder, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    return [path.join(folder, f), [...new Set([...rules(own)].filter(r => /^(:root|html|\.[\w-]+)$/.test(r.selector)).flatMap(r => Object.keys(r.variables)).filter(k => names.includes(k)))]]
  }).filter(([, found]) => found.length)
}

/** Returns { theme, notes }. */
export function fromShadcn(file, out) {
  const modes = {}, notes = []; let byClass = false, byAttribute = false
  for (const { selector, variables } of rules(readCss(file))) for (const one of selector.split(',').map(s => s.trim())) {
    if (selector.startsWith('@') || !Object.keys(variables).some(k => ORDER.includes(k) || LINES.includes(k))) continue
    const attribute = one.match(/^(?:html|:root)?\[data-theme=["']?([\w-]+)["']?\]$/)?.[1], name = one === ':root' ? 'light' : attribute ?? one.match(/^(?:html|:root)?\.([\w-]+)$/)?.[1]
    if (!name) { notes.push(`"${one}" was skipped, only selectors such as ".dark" and [data-theme="dark"] can become a mode`); continue }
    if (attribute) byAttribute = true; else if (one !== ':root') byClass = true
    modes[name] = { ...modes[name], ...variables }
  }
  const light = modes.light
  if (!light?.background || !light.foreground) throw new ThemeError(`${file}: found no --background and --foreground in ":root". Pass the CSS file that contains the shadcn/ui variables`)
  if (/^[\d.]+(deg)?\s+[\d.]+%\s+[\d.]+%$/.test(light.background)) throw new ThemeError(`${file}: the variables hold plain numbers such as "222 47% 11%", as in projects for Tailwind v3. BASS needs Tailwind v4, where they are complete colours`)

  const pairs = Object.keys(light).filter(k => light[`${k}-foreground`] && !ORDER.includes(k)), surfaces = [...ORDER.filter(k => light[k]), ...pairs]
  const lines = LINES.filter(k => light[k]), status = STATUS.filter(k => parse(light[k] ?? '') || /^var\(/.test(light[k] ?? '')), used = new Set([...surfaces, ...surfaces.map(s => `${s}-foreground`), 'foreground', ...lines, ...status])
  const clean = (vars, where) => Object.fromEntries(Object.entries(vars).filter(([k]) => used.has(k)).map(([k, v]) => {
    const ref = v.match(/^var\(--([\w-]+)\)$/)?.[1]
    if (ref && (vars[ref] ?? light[ref])) { used.has(ref) || (extra[ref] = true); return [k, `{${ref}}`] }
    if (!parse(v)) throw new ThemeError(`${where} --${k}: "${v}" is not a colour BASS can read (use hex, rgb(), hsl(), oklch() or a basic name)`)
    return [k, v]
  }))
  const left = Object.keys(light).filter(k => !used.has(k) && !/^chart-/.test(k) && parse(light[k]) && !/^[\d.]+$/.test(light[k]))
  if (left.length) notes.push(`not part of the theme: ${[...new Set(left.map(k => `--${k.replace(/-\d+$/, '-*')}`))].join(', ')}. They keep working as before. To let the background decide about one, add it as a role or a surface`)
  const extra = {}, palette = clean(light, ':root')
  const others = Object.entries(modes).filter(([m]) => m !== 'light').map(([m, vars]) => [m, clean(vars, m)])
  for (const k in extra) { if (!parse(light[k] ?? '')) throw new ThemeError(`--${k}: "${light[k]}" is not a colour BASS can read`); palette[k] = light[k]; for (const [m, p] of others) if (modes[m][k]) p[k] = modes[m][k] }

  const textOn = s => light[`${s}-foreground`] ? `{${s}-foreground}` : s === 'destructive' ? 'white' : '{foreground}', line = k => light[k] ? { [k]: `{${k}}` } : {}, has = s => surfaces.includes(s)
  const roles = { ...light['muted-foreground'] && { muted: '{muted-foreground}' }, ...has('primary') && { primary: '{primary}' }, ...has('destructive') && { destructive: '{destructive}' }, ...Object.fromEntries(status.map(k => [k, `{${k}}`])) }
  const base = { bg: '{background}', fg: { foreground: '{foreground}', ...roles }, border: { ...line('border'), ...line('input'), ...line('ring'), ...has('primary') && { primary: '{primary}' }, ...has('destructive') && { destructive: '{destructive}' }, ...Object.fromEntries(status.map(k => [k, `{${k}}`])) } }
  const mode = { background: base }, quiet = 80, faded = new Set()
  // Less important text on a filled surface is the surface's text at 80 %, as long as that is readable in every mode.
  const value = (vars, k) => { const v = vars[k] ?? palette[k], ref = v?.match(/^\{([\w-]+)\}$/)?.[1]; return ref ? value(vars, ref) : parse(v ?? k) }
  const mutedOn = (s, text) => {
    const name = text.match(/^\{(.+)\}$/)?.[1]; if (!name) return text
    const readable = [palette, ...others.map(([, p]) => p)].every(p => { const fg = value(p, name), bg = value(p, s); return worstContrast({ ...fg, a: fg.a * quiet / 100 }, [bg.a === 1 ? bg : over(bg, value(p, 'background'))]) >= 4.5 })
    if (!readable) return text
    faded.add(s); return `{${name}/${quiet}%}`
  }
  const everyMode = [palette, ...others.map(([, p]) => ({ ...palette, ...p }))], solid = (p, s) => { const bg = value(p, s); return bg.a === 1 ? bg : over(bg, value(p, 'background')) }
  // On filled surfaces the lines of the page can vanish, for example a focus ring in the colour of the button. There they become the surface's text, made weaker.
  const LEAST = { border: 1.2, input: 1.3, ring: 2 }, STEP = { border: 25, input: 40, ring: 70 }, redrawn = new Map()
  const seen = (k, s) => everyMode.every(p => worstContrast(value(p, k), [solid(p, s)]) >= Math.min(LEAST[k], worstContrast(value(p, k), [solid(p, 'background')])))
  const linesOn = (s, own) => Object.fromEntries(Object.keys(LEAST).filter(k => light[k] && !own[k] && !seen(k, s)).map(k => { redrawn.set(k, [...redrawn.get(k) ?? [], s]); const name = textOn(s).match(/^\{(.+)\}$/)?.[1]; return [k, name ? `{${name}/${STEP[k]}%}` : textOn(s)] }))
  // The main button is a surface that vanishes on itself. As an action it takes another surface there, in each mode one that stands out.
  const swapped = new Map(), perMode = others.map(() => ({}))
  if (has('primary')) base.actions = { primary: 'primary' }
  const actionOn = s => {
    if (!has('primary')) return
    const [first, ...rest] = everyMode.map(p => { const out = a => contrast(solid(p, a), solid(p, s)), all = ['primary', ...s.startsWith('sidebar') && has('sidebar-primary') ? ['sidebar-primary'] : [], 'background', 'card'].filter(has); return all.find(a => out(a) >= 2) ?? all.sort((a, b) => out(b) - out(a))[0] })
    rest.forEach((to, i) => { if (to !== first) perMode[i][s] = { actions: { primary: to } } })
    if ([first, ...rest].some(a => a !== 'primary')) swapped.set(s, [...new Set([first, ...rest])].filter(a => a !== 'primary').join('" or "'))
    if (first !== 'primary') return { primary: first }
  }
  for (const s of surfaces.slice(1)) {
    const text = textOn(s), soft = SOFT.includes(s)
    mode[s] = { $extends: 'background', bg: `{${s}}`, fg: s === 'muted' ? undefined : { foreground: text, ...!soft && Object.fromEntries(Object.keys(roles).map(r => [r, r === 'muted' ? mutedOn(s, text) : text])) } }
    const inSidebar = s.startsWith('sidebar') && { ...light['sidebar-border'] && { border: '{sidebar-border}' }, ...light['sidebar-ring'] && { ring: '{sidebar-ring}' } }
    const border = { ...inSidebar, ...!soft || s.startsWith('sidebar') ? linesOn(s, inSidebar || {}) : {} }, actions = actionOn(s)
    if (Object.keys(border).length) mode[s].border = border
    if (actions) mode[s].actions = actions
  }
  if (redrawn.size) notes.push(`${[...redrawn].map(([k, on]) => `--${k} is hardly visible on ${on.join(', ')}`).join(', ')}. The theme draws these lines there in a weaker text colour`)
  if (swapped.size) notes.push(`the main button would be hard to see on ${[...swapped.keys()].join(', ')}. The action "primary" uses ${[...new Set([...swapped.values()])].map(to => `"${to}"`).join(' or ')} there. Your button needs one change for it: "bg-action-primary hover:opacity-90" instead of "bg-primary hover:bg-primary/90"`)
  if (has('destructive') && !light['destructive-foreground']) notes.push('there is no --destructive-foreground, so text on "destructive" is white, as in the shadcn/ui button')
  if (faded.size) notes.push(`shadcn/ui has no colour for less important text on ${[...faded].join(', ')}. The theme uses the text colour there at ${quiet} %, change "muted" if you want another one`)
  if (byClass && byAttribute) notes.push('modes are switched with classes and with data-theme. The theme uses classes, change "switch" in its outputs if needed')
  const by = byClass || !byAttribute ? { switch: 'class' } : {}, to = path.relative(path.dirname(out), path.dirname(file)).split(path.sep).join('/') || '.'
  // A folder of their own keeps the generated files apart from the CSS that people and agents read.
  return { notes, folder: path.join(path.dirname(file), 'bass'), theme: { defaultText: 'foreground', palette,
    modes: { light: mode, ...Object.fromEntries(others.map(([m, p], i) => [m, { $extends: 'light', $palette: p, ...perMode[i] }])) },
    outputs: ['tailwind', 'shadcn'].map(target => ({ target, out: `${to}/bass`.replace(/^\.\//, ''), ...by, live: true })) } }
}

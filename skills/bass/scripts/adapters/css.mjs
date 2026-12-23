// CSS and Tailwind v4. A surface points the generic variables at its own values; children inherit them.
import { ThemeError, valueOf, surfaceIn, actionTarget, shadowOn } from '../theme.mjs'

const NONE = '0 0 #0000'
const boxShadow = layers => layers.map(l => `${l.x}px ${l.y}px ${l.blur}px ${l.spread}px ${l.css}`).join(', ') || NONE
// Behind a gradient lies its first colour, for browsers that cannot draw it. Not if the gradient lets the background show through.
const flat = bg => bg.gradient && bg.colors.some(c => c.a < 1) ? 'transparent' : bg.css

/** The one surface an action stands for here in every mode, or null. */
const settled = (theme, name, action) => { const all = new Set(theme.modeNames.map(m => actionTarget(theme, m, name, action))); return all.size === 1 ? [...all][0] : null }

/**
 * Every value of every surface: tables[mode] maps "card--fg-muted" to a colour.
 * Surfaces share most of their values. ref() points at the first surface that has the same one in every mode, so that it is written only once.
 * "full" writes every value anyway, for pages that read or change single ones at runtime.
 */
function valuesOf(theme, full = false) {
  const slots = ['fg', 'border'].flatMap(k => theme.roles[k].map(r => `${k}-${r}`)), split = s => [s.slice(0, s.indexOf('-')), s.slice(s.indexOf('-') + 1)]
  const each = theme.modeNames.flatMap(m => theme.surfaces.map(n => [m, n, surfaceIn(theme, m, n)]))
  const role = (s, slot) => valueOf(theme, s, ...split(slot)).css, hovered = (mode, s) => s.hover?.surface ? surfaceIn(theme, mode, s.hover.surface) : s
  const gradients = each.some(([, , s]) => s.bg.gradient || s.hover?.gradient), turns = each.some(([, , s]) => s.hover?.surface)
  const changing = slots.filter(slot => each.some(([m, , s]) => role(hovered(m, s), slot) !== role(s, slot)))          // roles that look different while hovered
  const tables = theme.modeNames.map(() => new Map())
  for (const [mode, name, s] of each) {
    const put = (slot, value) => tables[theme.modeNames.indexOf(mode)].set(`${name}--${slot}`, value), hover = s.hover ?? s.bg
    put('bg', flat(s.bg)); put('image', s.bg.image); if (s.bg.gradient) s.bg.stops.forEach((c, n) => put(`stop-${n + 1}`, c))
    put('hover', flat(hover)); put('hover-image', hover.image); if (turns) put('hover-surface', s.hover?.surface ?? name)
    for (const slot of slots) put(slot, role(s, slot))
    for (const slot of changing) put(`hover-${slot}`, role(hovered(mode, s), slot))
    for (const k of theme.shadows) put(`shadow-${k}`, boxShadow(shadowOn(s, k)))
  }
  const first = new Map(), home = new Map(), look = key => tables.map(t => t.get(key)).join('|')
  if (!full) for (const key of new Set(tables.flatMap(t => [...t.keys()]))) {
    const [name, slot] = key.split('--'), same = `${/^(hover-)?(fg|border)-/.test(slot) ? slot.replace(/^hover-/, '') : slot} ${look(key)}`
    if (slot === 'bg' || slot.startsWith('stop-')) continue          // these stay available for every surface
    if (slot === 'hover' && look(key) === look(`${name}--bg`)) home.set(key, `${name}--bg`)
    else if (first.has(same)) home.set(key, first.get(same))
    else first.set(same, key)
  }
  const constant = key => !full && tables.every(t => t.get(key) === tables[0].get(key))
  // References to the palette are used in place, not through a variable on :root, so that they also follow a palette that is set further down in the page.
  const inPlace = key => { const v = theme.palettes && tables[0].get(key); return v && v.includes('var(--') && tables.every(t => t.get(key) === v) ? v : null }
  const palette = i => !theme.palettes ? [] : Object.entries(theme.palettes[i]).filter(([k, v]) => !i || theme.palettes.some(p => p[k] !== v)).map(([k, v]) => `--${k}: ${v};`)
  const ref = (name, slot) => { const key = home.get(`${name}--${slot}`) ?? `${name}--${slot}`; return inPlace(key) ?? `var(--bass-${key})` }
  // Roles with one value on all surfaces, often border-primary or ring. Classes use it directly, so surfaces need not hand it down.
  const same = new Map(full ? [] : slots.filter(s => s !== `fg-${theme.defaultText}` && !changing.includes(s) && new Set(theme.surfaces.map(n => ref(n, s))).size === 1).map(s => [s, ref(theme.surfaces[0], s)]))
  return { slots: slots.filter(s => !same.has(s)), same, changing, turns, gradients, hovers: full || each.some(([, , s]) => s.hover), ref,
    // The first mode writes everything, the others only what is not the same in all of them.
    lines: i => [...palette(i), ...[...tables[i]].filter(([key]) => !home.has(key) && !inPlace(key) && (full || gradients || !key.endsWith('image')) && (!i || !constant(key))).map(([key, v]) => `--bass-${key}: ${v};`)] }
}

/** What a class or a bridge writes for a role. */
const roleValue = (same, slot, or = '') => same.get(slot) ?? `var(--bass-${slot}${or})`

function parts(theme, tailwind, { switch: by = 'attribute', full } = {}) {
  if (!['attribute', 'class'].includes(by)) throw new ThemeError('outputs: "switch" must be "attribute" (data-theme="dark") or "class" (class="dark")')
  const { slots, same, changing, turns, gradients, hovers, ref: id, lines: valueLines } = valuesOf(theme, full), first = theme.surfaces[0]
  // What a surface hands down for the buttons on it. Browsers without style queries draw them with this alone; the queries refine it.
  const handed = [['bg', 'bg'], ...hovers ? [['hover', 'hover']] : [], ...gradients ? [['image', 'image'], ...hovers ? [['hover-image', 'hover-image']] : []] : [], ['fg', `fg-${theme.defaultText}`]]
  const variables = theme.modeNames.map((mode, i) => {
    const lines = [`color-scheme: ${theme.schemes[mode]};`, `--bass-mode: ${mode};`, ...valueLines(i), ...[...same].map(([slot, v]) => `--bass-${slot}: ${v};`)]
    // Where the target of an action differs between modes, a variable per mode keeps track of it.
    for (const name of theme.surfaces) for (const action of theme.actions) if (!settled(theme, name, action)) for (const [slot, from] of handed) lines.push(`--bass-${name}--on-${action}-${slot}: ${id(actionTarget(theme, mode, name, action), from)};`)
    const body = `{\n  ${lines.join('\n  ')}\n}`
    // Like the native outputs: without an explicit choice, "light" and "dark" follow the system. With classes, the project's own switch decides.
    const system = by === 'attribute' && i && ['light', 'dark'].includes(mode) && ['light', 'dark'].includes(theme.modeNames[0]) ? `@media (prefers-color-scheme: ${mode}) {\n:root:not([data-theme]) ${body}\n}\n` : ''
    return `${system}${i ? '' : ':root, '}${by === 'class' ? `.${mode}` : `[data-theme="${mode}"]`} ${body}`
  })

  const text = `color: var(--bass-fg-${theme.defaultText});`
  const image = value => gradients ? [`background-image: ${value};`] : []
  /** Everything an element needs to be a surface. "at" gives the value of a slot. */
  const surfaceLines = (name, at) => [`--bass-surface: ${name};`, ...hovers ? [`--bass-hover: ${at('hover')};`] : [], ...gradients && hovers ? [`--bass-hover-image: ${at('hover-image')};`] : [], ...turns ? [`--bass-hover-surface: ${at('hover-surface')};`] : [],
    ...slots.map(s => `--bass-${s}: ${at(s)};`), ...changing.map(s => `--bass-hover-${s}: ${at(`hover-${s}`)};`), `background-color: ${at('bg')};`, ...image(at('image'))]
  const open = name => surfaceLines(name, slot => id(name, slot))
  // In Tailwind, :where() lets any fg-* class on the same element win regardless of sort order.
  const own = tailwind ? `:where(&) { ${text} }` : text
  const handDown = name => theme.actions.flatMap(a => { const target = settled(theme, name, a); return handed.map(([slot, from]) => [`--bass-on-${a}-${slot}`, target ? id(target, from) : id(name, `on-${a}-${slot}`)]) })
  const takeUp = (action, target) => {
    const from = Object.fromEntries(handed.map(([slot, s]) => [slot, `var(--bass-on-${action}-${slot}, ${id(target, s)})`]))
    return [...surfaceLines(target, slot => slots.includes(slot) ? from.fg : from[slot] ?? id(target, slot)), own]
  }
  /** One rule per result, for all surrounding surfaces that lead to it. "cases" holds [condition, body]. */
  const query = cases => { const by = new Map(); for (const [when, body] of cases) by.set(body, [...by.get(body) ?? [], when]); return [...by].map(([body, when]) => `@container ${when.join(' or ')} { ${body} }`) }
  const inside = o => `style(--bass-surface: ${o})`, perOuter = body => query(theme.surfaces.map(o => [inside(o), body(o)]))

  const utilities = tailwind ? [] : theme.surfaces.map(name => [`bg-${name}`, [...handDown(name).map(d => d.join(': ') + ';'), ...open(name), own]])
  if (tailwind) {
    // One utility for all surfaces, so that "bg-card/90" is a surface too. Below 50 % what lies behind shows more than the surface itself,
    // so "bg-card/10" is left to Tailwind, which only draws the colour. Each line looks its value up in a list of its own.
    const lists = [], list = pick => { lists.push(theme.surfaces.map(n => `--bass-at-${lists.length}-${n}: ${pick(n)};`).join('\n  ')); return `--value(--bass-at-${lists.length - 1}-*)` }
    const body = [...handDown(first).map(([key], i) => `${key}: ${list(n => handDown(n)[i][1])};`), ...surfaceLines(list(n => n), slot => list(n => id(n, slot)))]
    const fill = body.findIndex(l => l.startsWith('background-color:')), color = body[fill].slice(18, -1)
    body.splice(fill + 1, 0, `background-color: color-mix(in srgb, ${color} --modifier(--bass-step-*), transparent);`)
    lists.push(Array.from({ length: 50 }, (_, i) => `--bass-step-${50 + i}: ${50 + i}%;`).join(' '))
    variables.push(`@theme inline {\n  ${lists.join('\n  ')}\n}`)
    utilities.push(['bg-*', [...body, own]])
  }
  for (const action of theme.actions) {
    const cases = theme.surfaces.flatMap(o => {
      const targets = theme.modeNames.map(m => actionTarget(theme, m, o, action))
      return new Set(targets).size === 1 ? [[inside(o), targets[0]]] : theme.modeNames.map((m, i) => [`(${inside(o)} and style(--bass-mode: ${m}))`, targets[i]])
    })
    utilities.push([`bg-action-${action}`, [...takeUp(action, actionTarget(theme, theme.modeNames[0], first, action)), ...query(cases.map(([when, target]) => [when, open(target).join(' ')]))]])
  }
  const roles = { fg: [...theme.roles.fg.map(r => [r, roleValue(same, `fg-${r}`, ', currentColor')]), ...Object.entries(theme.fixed).map(([k, c]) => [`fixed-${k}`, c.css])], border: theme.roles.border.map(r => [r, roleValue(same, `border-${r}`, ', currentColor')]) }
  const names = [...theme.surfaces, ...theme.actions.map(a => `action-${a}`)].map(n => `bg-${n}`)
  for (const [kind, property] of [['fg', 'color'], ['border', 'border-color']]) {
    names.push(...roles[kind].map(([r]) => `${kind}-${r}`))
    if (!tailwind) for (const [r, value] of roles[kind]) utilities.push([`${kind}-${r}`, [`${property}: ${value};`]])
    else if (roles[kind].length) {
      // One utility per kind, so that "fg-muted/50" works. The second declaration only applies with a "/50".
      variables.push(`@theme inline {\n  ${roles[kind].map(([r, value]) => `--bass-${kind}s-${r}: ${value};`).join('\n  ')}\n}`)
      utilities.push([`${kind}-*`, [`${property}: --value(--bass-${kind}s-*);`, `${property}: color-mix(in srgb, --value(--bass-${kind}s-*) calc(--modifier(integer) * 1%), transparent);`]])
    }
  }
  // divide-*, ring-* and outline-* belong to Tailwind. Giving it the border roles also brings variants and "/50".
  if (tailwind && theme.roles.border.length) variables.push(`@theme inline {\n  ${['divide', 'ring', 'outline'].flatMap(k => roles.border.map(([r, value]) => `--${k}-color-${r}: ${value};`)).join('\n  ')}\n}`)
  // Ring and shadow share box-shadow. Neither may be inherited. In Tailwind they use its own layers, so that they combine with ring-2 or inset-shadow-*.
  const layers = tailwind ? ['--tw-inset-shadow', '--tw-inset-ring-shadow', '--tw-ring-offset-shadow', '--tw-ring-shadow', '--tw-shadow'] : ['--bass-ring', '--bass-shadow']
  const [RING, SHADOW] = layers.slice(-2)
  variables.push(...layers.map(v => `@property ${v} { syntax: "*"; inherits: false;${tailwind ? ` initial-value: ${NONE};` : ''} }`))
  const layered = `box-shadow: ${layers.map(v => `var(${v}, ${NONE})`).join(', ')};`
  for (const k of theme.shadows) {
    names.push(`shadow-${k}`)
    if (tailwind) variables.push(`@theme { --shadow-${k}: initial; }`)          // the theme's shadow wins over a Tailwind default of the same name
    utilities.push([`shadow-${k}`, [`${SHADOW}: ${id(first, `shadow-${k}`)};`, layered, ...perOuter(o => `${SHADOW}: ${id(o, `shadow-${k}`)};`)]])
  }
  // A hover that turns into another surface also hands its colours to everything inside.
  if (hovers) utilities.push(['hoverable', [`&:hover { ${['background-color: var(--bass-hover);', ...image('var(--bass-hover-image)'), ...turns ? ['--bass-surface: var(--bass-hover-surface);'] : [], ...changing.map(s => `--bass-${s}: var(--bass-hover-${s});`)].join(' ')} }`,
    ...changing.includes(`fg-${theme.defaultText}`) ? [`:where(&:hover) { ${text} }`] : []]])
  utilities.push(['ring-outer', [`${RING}: 0 0 0 2px ${id(first, 'bg')};`, layered, ...perOuter(o => `${RING}: 0 0 0 2px ${id(o, 'bg')};`)]])
  utilities.push(['focus-ring', ['&:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }', ...perOuter(o => `&:focus-visible { outline-color: ${id(o, `fg-${theme.defaultText}`)}; }`)]])
  return { variables, utilities, names }
}

const header = theme => `/* Generated by BASS from "${theme.name.replaceAll('*/', '')}". Edit the theme file, not this file. */`
const render = (theme, tailwind, options) => {
  const { variables, utilities, names: all } = parts(theme, tailwind, options)
  // Class names built at runtime, such as `bg-${name}`, are invisible to Tailwind. List them so that they always exist.
  // shadcn/ui projects write whole class names, as Tailwind asks for, so there only what is used gets in.
  const names = tailwind && !theme.outputs?.some(o => o.target === 'shadcn') ? [`@source inline("${all.join(' ')}");`] : []
  return [header(theme), ...names, ...variables, ...utilities.map(([n, body]) => `${tailwind ? '@utility ' : '.'}${n} {\n  ${body.join('\n  ')}\n}`)].join('\n\n') + '\n'
}
export const css = (theme, options) => ({ 'bass.css': render(theme, false, options) })
export const tailwind = (theme, options) => ({
  'bass.tailwind.css': render(theme, true, options),
  // Lets tailwind-merge resolve conflicts such as "bg-base-primary bg-contrast-primary".
  'bass.merge.js': `// Generated by BASS. Usage: extendTailwindMerge(bassMerge)\nexport const bassMerge = ${JSON.stringify({ extend: { classGroups: {
    'bg-color': [{ bg: [...theme.surfaces, ...theme.actions.map(a => `action-${a}`)] }],
    'text-color': [{ fg: [...theme.roles.fg, ...Object.keys(theme.fixed).map(k => `fixed-${k}`)] }],
    'border-color': [{ border: theme.roles.border }], shadow: [{ shadow: theme.shadows }] } } }, null, 2)}\n`,
  'bass.merge.d.ts': '// Generated by BASS.\nexport declare const bassMerge: { extend: { classGroups: Record<string, Record<string, string[]>[]> } }\n',
})

/**
 * For shadcn/ui: connects the names its components use with the theme. Import it after bass.tailwind.css.
 * Backgrounds are surfaces already. What is left: text, icons and borders ask the surface they are on, and var(--primary) stays readable.
 */
export function shadcn(theme, { switch: by, full } = {}) {
  if (!theme.surfaces.includes('background') || theme.defaultText !== 'foreground') throw new ThemeError('shadcn: the theme needs a surface "background" and "defaultText": "foreground". "bass init --shadcn <css file>" writes one from your variables')
  const { ref, same } = valuesOf(theme, full), main = 'fg-foreground', has = (kind, r) => theme.roles[kind].includes(r), plain = [], text = [['foreground', 'foreground']], line = []
  for (const s of theme.surfaces) {
    const name = s === 'background' ? 'foreground' : `${s}-foreground`
    plain.push([s, ref(s, 'bg')])
    if (name === 'muted-foreground' && has('fg', 'muted')) { plain.push([name, ref('background', 'fg-muted')]); text.push([name, 'muted']); continue }
    plain.push([name, ref(s, main)]); if (s !== 'background') text.push([name, 'foreground'])
  }
  for (const r of theme.roles.fg) if (!['foreground', 'muted'].includes(r)) text.push([r, r])
  for (const r of theme.roles.border) {
    line.push([r, r])
    if (!theme.surfaces.includes(r)) plain.push([r, ref('background', `border-${r}`)])
    if (theme.surfaces.includes('sidebar') && ['border', 'ring'].includes(r)) { line.push([`sidebar-${r}`, r]); plain.push([`sidebar-${r}`, ref('sidebar', `border-${r}`)]) }
  }
  const own = plain.filter(([n]) => !theme.palettes?.some(p => Object.hasOwn(p, n)))          // with "live" the palette sets most of these names itself, a second definition would be circular
  const scopes = [':root:root', ...by === 'class' ? theme.modeNames.map(m => `:root .${m}`) : [':root [data-theme]']]          // stronger than the values in the project's own :root and .dark
  return { 'bass.shadcn.css': [header(theme),
    ...own.length ? [`/* For code that reads the variables itself, e.g. var(--primary) */\n${scopes.join(', ')} {\n  ${own.map(([n, v]) => `--${n}: ${v};`).join('\n  ')}\n}`] : [],
    `@theme inline {\n  ${[...['text-color', 'fill', 'stroke'].flatMap(k => text.map(([n, r]) => `--${k}-${n}: ${roleValue(same, `fg-${r}`)};`)),
      // shadcn/ui draws its separator with bg-border. That is a line, not a surface.
      ...line.filter(([n]) => !theme.surfaces.includes(n)).map(([n, r]) => `--background-color-${n}: ${roleValue(same, `border-${r}`)};`),
      ...['border', 'ring', 'outline', 'divide'].flatMap(k => line.map(([n, r]) => `--${k}-color-${n}: ${roleValue(same, `border-${r}`)};`))].join('\n  ')}\n}`].join('\n\n') + '\n' }
}

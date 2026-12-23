// CSS and Tailwind v4. A surface points the generic variables at its own values; children inherit them.
import { valueOf, surfaceIn, actionTarget, shadowOn } from '../theme.mjs'

const id = (surface, slot) => `var(--bass-${surface}--${slot})`
const NONE = '0 0 #0000'
const boxShadow = layers => layers.map(l => `${l.x}px ${l.y}px ${l.blur}px ${l.spread}px ${l.css}`).join(', ') || NONE
// Behind a gradient lies its first colour, for browsers that cannot draw it. Not if the gradient lets the background show through.
const flat = bg => bg.gradient && bg.colors.some(c => c.a < 1) ? 'transparent' : bg.css

// What a surface hands down for the buttons on it. Browsers without style queries draw them with this alone; the queries refine it.
const handed = theme => [['bg', 'bg'], ['image', 'image'], ['hover', 'hover'], ['hover-image', 'hover-image'], ['fg', `fg-${theme.defaultText}`]]
/** The one surface an action stands for here in every mode, or null. */
const settled = (theme, name, action) => { const all = new Set(theme.modeNames.map(m => actionTarget(theme, m, name, action))); return all.size === 1 ? [...all][0] : null }

function parts(theme, tailwind) {
  const slots = ['fg', 'border'].flatMap(k => theme.roles[k].map(r => `${k}-${r}`)), first = theme.surfaces[0]
  const variables = theme.modeNames.map((mode, i) => {
    const lines = [`color-scheme: ${theme.schemes[mode]};`, `--bass-mode: ${mode};`]
    for (const name of theme.surfaces) {
      const s = theme.modes[mode][name]; if (!s) continue          // missing in this mode: the first mode's values stay in place
      const v = (slot, value) => lines.push(`--bass-${name}--${slot}: ${value};`), hover = s.hover ?? s.bg
      v('bg', flat(s.bg)); v('image', s.bg.image); if (s.bg.gradient) s.bg.stops.forEach((c, n) => v(`stop-${n + 1}`, c)); v('hover', flat(hover)); v('hover-image', hover.image)
      for (const kind of ['fg', 'border']) for (const role of theme.roles[kind]) v(`${kind}-${role}`, valueOf(theme, s, kind, role).css)
      for (const k of theme.shadows) v(`shadow-${k}`, boxShadow(shadowOn(s, k)))
    }
    // A surface that only exists in a later mode still needs values here.
    if (!i) for (const name of theme.surfaces) if (!theme.modes[mode][name]) {
      const s = surfaceIn(theme, mode, name), hover = s.hover ?? s.bg
      lines.push(`--bass-${name}--bg: ${flat(s.bg)};`, `--bass-${name}--image: ${s.bg.image};`, `--bass-${name}--hover: ${flat(hover)};`, `--bass-${name}--hover-image: ${hover.image};`)
      for (const kind of ['fg', 'border']) for (const role of theme.roles[kind]) lines.push(`--bass-${name}--${kind}-${role}: ${valueOf(theme, s, kind, role).css};`)
      for (const k of theme.shadows) lines.push(`--bass-${name}--shadow-${k}: ${boxShadow(shadowOn(s, k))};`)
    }
    // Where the target of an action differs between modes, a variable per mode keeps track of it.
    for (const name of theme.surfaces) for (const action of theme.actions) if (!settled(theme, name, action)) for (const [slot, from] of handed(theme)) lines.push(`--bass-${name}--on-${action}-${slot}: ${id(actionTarget(theme, mode, name, action), from)};`)
    const body = `{\n  ${lines.join('\n  ')}\n}`
    // Like the native outputs: without an explicit choice, "light" and "dark" follow the system.
    const system = i && ['light', 'dark'].includes(mode) && ['light', 'dark'].includes(theme.modeNames[0]) ? `@media (prefers-color-scheme: ${mode}) {\n:root:not([data-theme]) ${body}\n}\n` : ''
    return `${system}${i ? '' : ':root, '}[data-theme="${mode}"] ${body}`
  })

  const text = `color: var(--bass-fg-${theme.defaultText});`
  const open = name => [`--bass-surface: ${name};`, `--bass-hover: ${id(name, 'hover')};`, `--bass-hover-image: ${id(name, 'hover-image')};`,
    ...slots.map(s => `--bass-${s}: ${id(name, s)};`), `background-color: ${id(name, 'bg')};`, `background-image: ${id(name, 'image')};`]
  // In Tailwind, :where() lets any fg-* class on the same element win regardless of sort order.
  const surface = name => [...open(name), tailwind ? `:where(&) { ${text} }` : text]
  const handDown = name => theme.actions.flatMap(a => { const target = settled(theme, name, a); return handed(theme).map(([slot, from]) => `--bass-on-${a}-${slot}: ${target ? id(target, from) : id(name, `on-${a}-${slot}`)};`) })
  const takeUp = (action, target) => {
    const from = Object.fromEntries(handed(theme).map(([slot, s]) => [slot, `var(--bass-on-${action}-${slot}, ${id(target, s)})`]))
    return [`--bass-surface: ${target};`, `--bass-hover: ${from.hover};`, `--bass-hover-image: ${from['hover-image']};`, ...slots.map(s => `--bass-${s}: ${from.fg};`), `background-color: ${from.bg};`, `background-image: ${from.image};`, tailwind ? `:where(&) { ${text} }` : text]
  }
  const perOuter = body => theme.surfaces.map(o => `@container style(--bass-surface: ${o}) { ${body(o)} }`)

  const utilities = theme.surfaces.map(name => [`bg-${name}`, [...handDown(name), ...surface(name)]])
  for (const action of theme.actions) {
    const rules = takeUp(action, actionTarget(theme, theme.modeNames[0], first, action))
    for (const o of theme.surfaces) {
      const targets = theme.modeNames.map(m => actionTarget(theme, m, o, action))
      if (new Set(targets).size === 1) rules.push(`@container style(--bass-surface: ${o}) { ${open(targets[0]).join(' ')} }`)
      else theme.modeNames.forEach((m, i) => rules.push(`@container style(--bass-surface: ${o}) and style(--bass-mode: ${m}) { ${open(targets[i]).join(' ')} }`))
    }
    utilities.push([`bg-action-${action}`, rules])
  }
  const roles = { fg: [...theme.roles.fg.map(r => [r, `var(--bass-fg-${r}, currentColor)`]), ...Object.entries(theme.fixed).map(([k, c]) => [`fixed-${k}`, c.css])], border: theme.roles.border.map(r => [r, `var(--bass-border-${r}, currentColor)`]) }
  const names = [...utilities.map(([n]) => n)]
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
  utilities.push(['hoverable', ['&:hover { background-color: var(--bass-hover); background-image: var(--bass-hover-image); }']])
  utilities.push(['ring-outer', [`${RING}: 0 0 0 2px ${id(first, 'bg')};`, layered, ...perOuter(o => `${RING}: 0 0 0 2px ${id(o, 'bg')};`)]])
  utilities.push(['focus-ring', ['&:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }', ...perOuter(o => `&:focus-visible { outline-color: ${id(o, `fg-${theme.defaultText}`)}; }`)]])
  return { variables, utilities, names }
}

const header = theme => `/* Generated by BASS from "${theme.name.replaceAll('*/', '')}". Edit the theme file, not this file. */`
const render = (theme, tailwind) => {
  const { variables, utilities, names: all } = parts(theme, tailwind)
  // Class names built at runtime, such as `bg-${name}`, are invisible to Tailwind. List them so that they always exist.
  const names = tailwind ? [`@source inline("${all.join(' ')}");`] : []
  return [header(theme), ...names, ...variables, ...utilities.map(([n, body]) => `${tailwind ? '@utility ' : '.'}${n} {\n  ${body.join('\n  ')}\n}`)].join('\n\n') + '\n'
}
export const css = theme => ({ 'bass.css': render(theme, false) })
export const tailwind = theme => ({
  'bass.tailwind.css': render(theme, true),
  // Lets tailwind-merge resolve conflicts such as "bg-base-primary bg-contrast-primary".
  'bass.merge.js': `// Generated by BASS. Usage: extendTailwindMerge(bassMerge)\nexport const bassMerge = ${JSON.stringify({ extend: { classGroups: {
    'bg-color': [{ bg: [...theme.surfaces, ...theme.actions.map(a => `action-${a}`)] }],
    'text-color': [{ fg: [...theme.roles.fg, ...Object.keys(theme.fixed).map(k => `fixed-${k}`)] }],
    'border-color': [{ border: theme.roles.border }], shadow: [{ shadow: theme.shadows }] } } }, null, 2)}\n`,
})

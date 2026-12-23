// CSS and Tailwind v4. A surface points the generic variables at its own values; children inherit them.
import { valueOf, surfaceIn, actionTarget, shadowOn } from '../theme.mjs'

const id = (surface, slot) => `var(--bass-${surface}--${slot})`
const NONE = '0 0 #0000'
const boxShadow = layers => layers.map(l => `${l.x}px ${l.y}px ${l.blur}px ${l.spread}px ${l.css}`).join(', ') || NONE

function parts(theme, tailwind) {
  const slots = ['fg', 'border'].flatMap(k => theme.roles[k].map(r => `${k}-${r}`)), first = theme.surfaces[0]
  const variables = theme.modeNames.map((mode, i) => {
    const lines = [`color-scheme: ${theme.schemes[mode]};`, `--bass-mode: ${mode};`]
    for (const name of theme.surfaces) {
      const s = theme.modes[mode][name]; if (!s) continue          // missing in this mode: the first mode's values stay in place
      const v = (slot, value) => lines.push(`--bass-${name}--${slot}: ${value};`), hover = s.hover ?? s.bg
      v('bg', s.bg.css); v('image', s.bg.image); if (s.bg.gradient) s.bg.stops.forEach((c, n) => v(`stop-${n + 1}`, c)); v('hover', hover.css); v('hover-image', hover.image)
      for (const kind of ['fg', 'border']) for (const role of theme.roles[kind]) v(`${kind}-${role}`, valueOf(theme, s, kind, role).css)
      for (const k of theme.shadows) v(`shadow-${k}`, boxShadow(shadowOn(s, k)))
    }
    // A surface that only exists in a later mode still needs values here.
    if (!i) for (const name of theme.surfaces) if (!theme.modes[mode][name]) {
      const s = surfaceIn(theme, mode, name), hover = s.hover ?? s.bg
      lines.push(`--bass-${name}--bg: ${s.bg.css};`, `--bass-${name}--image: ${s.bg.image};`, `--bass-${name}--hover: ${hover.css};`, `--bass-${name}--hover-image: ${hover.image};`)
      for (const kind of ['fg', 'border']) for (const role of theme.roles[kind]) lines.push(`--bass-${name}--${kind}-${role}: ${valueOf(theme, s, kind, role).css};`)
      for (const k of theme.shadows) lines.push(`--bass-${name}--shadow-${k}: ${boxShadow(shadowOn(s, k))};`)
    }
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
  const perOuter = body => theme.surfaces.map(o => `@container style(--bass-surface: ${o}) { ${body(o)} }`)

  const utilities = theme.surfaces.map(name => [`bg-${name}`, surface(name)])
  for (const action of theme.actions) {
    const rules = [...surface(actionTarget(theme, theme.modeNames[0], first, action))]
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
  // Ring and shadow share box-shadow. Neither may be inherited.
  variables.push('@property --bass-ring { syntax: "*"; inherits: false; }', '@property --bass-shadow { syntax: "*"; inherits: false; }')
  const layered = `box-shadow: var(--bass-ring, ${NONE}), var(--bass-shadow, ${NONE});`
  for (const k of theme.shadows) {
    names.push(`shadow-${k}`)
    if (tailwind) variables.push(`@theme { --shadow-${k}: initial; }`)          // the theme's shadow wins over a Tailwind default of the same name
    utilities.push([`shadow-${k}`, [`--bass-shadow: ${id(first, `shadow-${k}`)};`, layered, ...perOuter(o => `--bass-shadow: ${id(o, `shadow-${k}`)};`)]])
  }
  utilities.push(['hoverable', ['&:hover { background-color: var(--bass-hover); background-image: var(--bass-hover-image); }']])
  utilities.push(['ring-outer', [`--bass-ring: 0 0 0 2px ${id(first, 'bg')};`, layered, ...perOuter(o => `--bass-ring: 0 0 0 2px ${id(o, 'bg')};`)]])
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

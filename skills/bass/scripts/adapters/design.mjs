// Design tools. The values go out as tokens (DTCG); import.mjs brings changes back.
import { valueOf, surfaceIn, actionTarget, statesOf, inStates } from '../theme.mjs'

export const COLLECTION = 'BASS theme'

/** All colours of a mode as [path, colour, target]. "target" is set when the token points at another surface. Every mode has the same paths. */
export function tokensOf(theme, mode) {
  const every = theme.modeNames.flatMap(m => theme.surfaces.map(n => [n, surfaceIn(theme, m, n)]))
  const slots = name => {
    const s = surfaceIn(theme, mode, name), out = [['bg', s.bg.colors[0]]]
    const versions = every.filter(([n]) => n === name).map(([, v]) => v), stops = Math.max(...versions.map(v => v.bg.gradient ? v.bg.colors.length : 0))
    for (let i = 0; i < stops; i++) out.push([`bg-stop-${i + 1}`, s.bg.colors[Math.min(i, s.bg.colors.length - 1)]])
    if (versions.some(v => v.hover)) out.push(['hover', (s.hover ?? s.bg).colors[0]])
    for (const kind of ['fg', 'border']) for (const role of theme.roles[kind]) out.push([`${kind}.${role}`, valueOf(theme, s, kind, role).color])
    if (versions.some(v => v.outline)) out.push(['outline', (s.outline ?? valueOf(theme, s, 'fg', theme.defaultText)).color])
    // Only what a state sets in one of the modes, e.g. "state.hover-selected.bg".
    for (const key of statesOf(theme, name)) {
      const look = inStates(s, key.split(' ')), sets = pick => versions.some(v => v.states[key] && pick(v.states[key])), add = (slot, color) => out.push([`state.${key.replaceAll(' ', '-')}.${slot}`, color])
      if (sets(x => x.bg)) add('bg', look.bg.colors[0])
      for (const kind of ['fg', 'border']) for (const role of theme.roles[kind]) if (sets(x => x[kind][role])) add(`${kind}.${role}`, valueOf(theme, look, kind, role).color)
      if (sets(x => x.outline)) add('outline', (look.outline ?? valueOf(theme, look, 'fg', theme.defaultText)).color)
    }
    return out
  }
  const out = []
  for (const name of theme.surfaces) {
    for (const [slot, color] of slots(name)) out.push([[name, ...slot.split('.')], color])
    for (const action of theme.actions) {
      const target = actionTarget(theme, mode, name, action)
      for (const [slot, color] of slots(target)) if (!/^bg-stop|^hover|^outline|^state/.test(slot)) out.push([[name, 'action', action, ...slot.split('.')], color, [target, ...slot.split('.')]])
    }
  }
  for (const [name, c] of Object.entries(theme.fixed)) out.push([['fixed', name], c.color])
  return out
}

const round = v => Math.round(v * 1e5) / 1e5
const hex = c => '#' + [c.r, c.g, c.b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
const put = (tree, path, value) => { let at = tree; for (const k of path.slice(0, -1)) at = at[k] ??= {}; at[path.at(-1)] = value; return tree }
const json = v => JSON.stringify(v, null, 2) + '\n'
const figmaColor = c => ({ colorSpace: 'srgb', components: [c.r, c.g, c.b].map(v => round(v / 255)), alpha: round(c.a), hex: hex(c) })

/**
 * Two collections. "BASS theme" has the modes of the theme and holds every colour. "BASS surface" has one mode per surface and only points
 * at the first one. A frame gets a surface mode, and everything inside follows, because Figma looks for the nearest frame with a mode.
 */
export function figma(theme) {
  const files = {}
  for (const mode of theme.modeNames) {
    const tree = {}
    for (const [path, color, target] of tokensOf(theme, mode)) put(tree, path, { $type: 'color', $value: target ? `{${target.join('.')}}` : figmaColor(color) })
    files[`figma/1 ${COLLECTION}/${mode}.tokens.json`] = json({ ...tree, $extensions: { 'com.figma.modeName': mode } })
  }
  const first = tokensOf(theme, theme.modeNames[0]), has = name => new Set(first.filter(([p]) => p[0] === name).map(([p]) => p.slice(1).join('.')))
  const shared = theme.surfaces.map(has)          // Figma only takes tokens that are in every file, so stops of a single gradient stay in the first collection
  for (const name of theme.surfaces) {
    const tree = {}
    for (const [[surface, ...slot], color] of first) if (surface === name && shared.every(s => s.has(slot.join('.')))) {
      put(tree, slot, { $type: 'color', $value: figmaColor(color), $extensions: { 'com.figma.aliasData': { targetVariableName: [name, ...slot].join('/'), targetVariableSetName: COLLECTION } } })
    }
    files[`figma/2 BASS surface/${name}.tokens.json`] = json({ ...tree, $extensions: { 'com.figma.modeName': name } })
  }
  return files
}

/** One token set and one theme per mode. Penpot cannot switch tokens per board, so the surface is part of the token name. */
export function penpot(theme) {
  const sets = {}
  for (const mode of theme.modeNames) {
    sets[mode] = {}
    for (const [path, c, target] of tokensOf(theme, mode)) put(sets[mode], path, { $type: 'color', $value: target ? `{${target.join('.')}}` : c.a === 1 ? hex(c) : `rgba(${[c.r, c.g, c.b].map(Math.round).join(', ')}, ${round(c.a)})` })
  }
  return { 'penpot.tokens.json': json({ ...sets,
    $themes: theme.modeNames.map(name => ({ name, group: 'BASS', selectedTokenSets: { [name]: 'enabled' } })),
    $metadata: { tokenSetOrder: theme.modeNames, activeThemes: [`BASS/${theme.modeNames[0]}`], activeSets: [theme.modeNames[0]] } }) }
}

/** What a design tool cannot take over. */
export function designNotes(theme, target) {
  const surfaces = Object.values(theme.modes).flatMap(m => Object.values(m)), notes = []
  if (surfaces.some(s => s.bg.gradient || s.hover?.gradient || Object.values(s.states).some(x => x.bg?.gradient))) notes.push('gradients become one colour per stop ("bg-stop-1", ...); draw the gradient with them')
  if (Object.keys(theme.stateTable).length) notes.push('states become colours of their own, such as "chip/state/hover/bg"; use them for the variants of a component')
  if (theme.shadows.length) notes.push('shadows are not transferred')
  if (target === 'figma' && theme.surfaces.length > 10) notes.push(`${theme.surfaces.length} surfaces need as many modes; check how many your Figma plan allows`)
  return notes
}

// Loads a theme file into one normal form. Designer values pass through untouched.
import fs from 'node:fs'
import { parse, difference, contrast, worstContrast, appearances, mix, toHex, BLACK, WHITE } from './color.mjs'

const NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/
const KINDS = ['fg', 'border']
const KEYS = ['name', 'defaultText', 'palette', 'modes', 'fixed', 'minimums', 'fill', 'outputs', 'about']
const MODE_KEYS = ['$extends', '$palette', '$scheme', '$distinct', '$shadow']
const LOOK_KEYS = ['bg', 'fg', 'border', 'outline'], SURFACE_KEYS = [...LOOK_KEYS, 'hover', 'actions', 'shadow', 'states']
/** States of a surface. Of two that apply at the same time, the later one wins. */
export const STATES = ['hover', 'pressed', 'focus', 'selected', 'invalid', 'disabled']

export class ThemeError extends Error {}

export function loadTheme(file, options) {
  let json
  try { json = JSON.parse(fs.readFileSync(file, 'utf8')) } catch (e) { throw new ThemeError(`${file}: ${e.message}`) }
  return normalize(json, options)
}

const isObject = v => v && typeof v === 'object' && !Array.isArray(v)
/** What is really active: a disabled element does not react, and a pressed one counts as hovered too. */
const settle = active => { const on = new Set(active); if (on.has('disabled')) { on.delete('hover'); on.delete('pressed') } if (on.has('pressed')) on.add('hover'); return on }
/** "hover selected" and "selected hover" are the same entry. Being pressed includes the hover. */
export const stateKey = key => { const words = key.trim().split(/\s+/); return STATES.filter(w => words.includes(w) && !(w === 'hover' && words.includes('pressed'))).concat(words.filter(w => !STATES.includes(w))).join(' ') }
/** Entries with fewer states first, then in the order of STATES. */
const rank = key => { const words = key.split(' '); return words.reduce((n, w) => n + 1000 + 2 ** STATES.indexOf(w), 0) }

/** Puts the values of one surface over those of another, role by role. */
function over(base, own) {
  const out = { ...base, ...own }
  for (const key of ['fg', 'border', 'actions', 'shadow']) if (base[key] || own[key]) out[key] = { ...base[key], ...own[key] }
  if (isObject(own.states) || base.states) {
    out.states = { ...base.states }
    for (const [raw, entry] of Object.entries(own.states ?? {})) { const key = stateKey(raw); out.states[key] = isObject(entry) ? over(out.states[key] ?? {}, entry) : entry }
  }
  return out
}

/** Resolves "$extends" of a surface inside one mode. Runs after the modes are merged, so that a child follows its parent's values in each mode. */
function expandSurfaces(surfaces, mode, fail) {
  const done = {}
  const expand = (name, seen) => {
    if (done[name]) return done[name]
    const { $extends: parentName, ...own } = surfaces[name], at = `${mode}/${name}`
    if (parentName === undefined) return done[name] = own
    if (!Object.hasOwn(surfaces, parentName)) return fail(`${at}: "$extends" names "${parentName}", which is not a surface in this mode`), own
    if (parentName === name || seen.includes(parentName)) return fail(`${at}: "$extends" goes in a circle`), own
    const parent = { ...expand(parentName, [...seen, name]) }
    if (own.bg !== undefined) {            // these belong to the parent's background
      delete parent.hover
      if (parent.states) parent.states = Object.fromEntries(Object.entries(parent.states).filter(([, entry]) => entry?.bg === undefined))
    }
    // A surface that says itself how it reacts to the mouse does not need its parent's way.
    if (own.states?.hover) delete parent.hover
    if (own.hover !== undefined && parent.states?.hover) { const { hover, ...rest } = parent.states; parent.states = rest }
    return done[name] = over(parent, own)
  }
  return Object.fromEntries(Object.keys(surfaces).map(name => [name, expand(name, [])]))
}

/** Resolves "$extends" and per-mode palettes. Returns { [mode]: { surfaces, palette, scheme, distinct, shadow } }. */
function expandModes(json, fail) {
  const done = {}
  const expand = (mode, seen) => {
    if (done[mode]) return done[mode]
    const own = json.modes[mode], parentName = own.$extends
    for (const key of Object.keys(own)) if (key.startsWith('$') && !MODE_KEYS.includes(key)) fail(`${mode}: unknown key "${key}"`)
    let parent = { surfaces: {}, palette: json.palette ?? {}, scheme: undefined, shadow: {} }
    if (parentName !== undefined) {
      if (!Object.hasOwn(json.modes, parentName)) fail(`${mode}: "$extends" names "${parentName}", which is not a mode`)
      else if (seen.includes(parentName) || parentName === mode) fail(`${mode}: "$extends" goes in a circle`)
      else parent = expand(parentName, [...seen, mode])
    }
    const surfaces = { ...parent.surfaces }
    for (const [name, s] of Object.entries(own)) {
      if (name.startsWith('$')) continue
      const keys = Object.keys(s.states ?? {}).map(stateKey), twice = keys.find((k, i) => keys.indexOf(k) < i)
      if (twice) fail(`${mode}/${name}/states: "${twice}" is there twice`)
      surfaces[name] = over(surfaces[name] ?? {}, s)
    }
    if (own.$scheme !== undefined && !['light', 'dark'].includes(own.$scheme)) fail(`${mode}: "$scheme" must be "light" or "dark"`)
    return done[mode] = { surfaces, palette: { ...parent.palette, ...own.$palette }, scheme: own.$scheme ?? (mode === 'dark' ? 'dark' : parent.scheme ?? 'light'), distinct: own.$distinct ?? [], shadow: { ...parent.shadow, ...own.$shadow } }
  }
  for (const mode of Object.keys(json.modes ?? {})) expand(mode, [])
  return Object.fromEntries(Object.entries(done).map(([mode, m]) => [mode, { ...m, surfaces: expandSurfaces(m.surfaces, mode, fail) }]))
}

/** The surfaces of each mode as they are written, with everything they take over. */
export const written = json => Object.fromEntries(Object.entries(expandModes(json, () => {})).map(([mode, m]) => [mode, m.surfaces]))

/**
 * Normal form:
 * { name, defaultText, roles: { fg, border }, actions, surfaces, schemes: { [mode]: 'light' | 'dark' }, modes: { [mode]: { [surface]: {
 *   bg: { colors, css }, hover: same, with "surface" if it turns into one | null, fg: { [role]: { color, css } }, border, actions: { [action]: surface }, shadow: { [name]: layers }, outline: { color, css } | null,
 *   states: { "selected hover": { bg, fg, border, outline } }, sorted, only what is set, filled: [] } } }, fixed, minimums, about }
 * Web outputs write the states as they are. Native ones choose a complete look: looks[mode] has the same form as modes[mode], for surfaces such as "card-state-hover".
 * stateTable says which one belongs to which states: { [surface]: { words: ["hover", "selected"], names: { "hover-selected": "card-state-…" } } }.
 * "live": colours from the palette stay references to CSS variables, var(--ink), so that a page can change them at runtime.
 */
export function normalize(json, { fill = json.fill === true, live = false } = {}) {
  const errors = []
  let palette = json.palette ?? {}
  const fail = m => errors.push(m)
  const checkName = (n, where) => NAME.test(n) || fail(`${where}: "${n}" must be lowercase words joined by "-"`)

  const color = (value, where, seen = []) => {
    if (typeof value !== 'string') return fail(`${where}: expected a colour`), null
    const [, ref, percent] = value.match(/^\{\s*([\w-]+)\s*(?:\/\s*(\d+(?:\.\d+)?)%\s*)?\}$/) ?? []
    if (ref) {
      if (seen.includes(ref)) return fail(`${where}: "{${ref}}" refers to itself`), null
      if (!Object.hasOwn(palette, ref)) return fail(`${where}: "{${ref}}" is not in the palette`), null
      const found = color(palette[ref], where, [...seen, ref])
      if (!found) return null
      // Which palette colours the value stands for, for outputs that look them up at runtime.
      const refs = share => [{ name: ref, share }, ...(found.refs ?? []).map(r => ({ ...r, share: r.share * share }))]
      if (percent === undefined) return { ...found, ...live && { css: `var(--${ref})` }, refs: refs(1) }
      if (percent > 100) return fail(`${where}: "${value}" is more than 100%`), null
      const faded = { ...found.color, a: found.color.a * percent / 100 }
      return { color: faded, css: live ? `color-mix(in srgb, var(--${ref}) ${percent}%, transparent)` : toHex(faded), refs: refs(percent / 100) }
    }
    const parsed = parse(value)
    if (!parsed) return fail(`${where}: "${value}" is not a colour BASS can read (use hex, rgb(), hsl(), oklch() or a basic name)`), null
    return { color: parsed, css: value.trim() }
  }
  const background = (value, where) => {
    if (value && typeof value === 'object') {
      if (value.surface !== undefined && where.endsWith('/hover')) return known.has(value.surface) ? { surface: value.surface } : (fail(`${where}: there is no surface "${value.surface}"`), null)
      if (!Array.isArray(value.gradient) || value.gradient.length < 2) return fail(`${where}: a gradient needs at least two colours`), null
      if (value.angle !== undefined && !Number.isFinite(value.angle)) return fail(`${where}: "angle" must be a number`), null
      const stops = value.gradient.map((c, i) => color(c, `${where} stop ${i + 1}`)), angle = value.angle ?? 90
      return stops.every(Boolean) ? { colors: stops.map(s => s.color), refs: stops.map(s => s.refs), angle, gradient: true, stops: stops.map(s => s.css), css: stops[0].css, image: `linear-gradient(${angle}deg, ${stops.map(s => s.css).join(', ')})` } : null
    }
    const c = color(value, where)
    return c && { colors: [c.color], refs: [c.refs], gradient: false, css: c.css, image: 'none' }
  }

  /** Layers as in CSS box-shadow, the first one on top. "none" is an empty list. */
  const shadow = (value, where) => {
    if (value === 'none') return []
    return (Array.isArray(value) ? value : [value]).map((layer, i) => {
      const at = Array.isArray(value) ? `${where} layer ${i + 1}` : where
      if (!layer || typeof layer !== 'object') return fail(`${at}: expected "none" or { "y": 4, "blur": 12, "color": "..." }`), null
      const { color: c, ...lengths } = layer, out = { x: 0, y: 0, blur: 0, spread: 0 }
      for (const [k, v] of Object.entries(lengths)) if (!Object.hasOwn(out, k)) fail(`${at}: unknown key "${k}"`); else if (!Number.isFinite(v) || (k === 'blur' && v < 0)) fail(`${at}: "${k}" must be a number${k === 'blur' ? ' of 0 or more' : ''}`); else out[k] = v
      return { ...out, ...color(c, `${at} color`) }
    })
  }

  const modes = {}, modeNames = Object.keys(json.modes ?? {}), defaultText = json.defaultText ?? 'base-primary'
  for (const key of Object.keys(json)) if (!KEYS.includes(key)) fail(`unknown key "${key}"`)
  if (!modeNames.length) fail('the theme needs at least one mode, e.g. "light"')
  const expanded = expandModes(json, fail), known = new Set(modeNames.flatMap(m => Object.keys(expanded[m].surfaces)))
  for (const mode of modeNames) {
    checkName(mode, 'mode'); modes[mode] = {}; palette = expanded[mode].palette
    for (const [name, s] of Object.entries(expanded[mode].surfaces)) {
      const at = `${mode}/${name}`; checkName(name, at)
      if (name.startsWith('action-')) fail(`${at}: names starting with "action-" are reserved`)
      for (const key of Object.keys(s)) if (!SURFACE_KEYS.includes(key)) fail(`${at}: unknown key "${key}"`)
      const outline = (v, where) => v === undefined ? null : color(v, `${where}/outline`)
      const out = { bg: background(s.bg, `${at}/bg`), hover: s.hover === undefined ? null : background(s.hover, `${at}/hover`), fg: {}, border: {}, actions: {}, shadow: {}, outline: outline(s.outline, at), states: {}, filled: [] }
      for (const kind of KINDS) for (const [role, value] of Object.entries(s[kind] ?? {})) { checkName(role, `${at}/${kind}`); out[kind][role] = color(value, `${at}/${kind}-${role}`) }
      for (const [action, target] of Object.entries(s.actions ?? {})) {
        checkName(action, `${at}/actions`)
        if (known.has(target)) out.actions[action] = target; else fail(`${at}/actions/${action}: there is no surface "${target}"`)
      }
      for (const [k, v] of Object.entries({ ...expanded[mode].shadow, ...s.shadow })) {
        checkName(k, `${at}/shadow`); if (k === 'none') fail(`${at}/shadow: "none" cannot be a name`)
        out.shadow[k] = shadow(v, `${at}/shadow-${k}`)
      }
      if (s.states !== undefined && !isObject(s.states)) fail(`${at}/states: expected { "hover": { "bg": "..." } }`)
      else for (const key of Object.keys(s.states ?? {}).sort((a, b) => rank(a) - rank(b))) {
        const entry = s.states[key], here = `${at}/states/${key}`, words = key.split(' '), wrong = words.find(w => !STATES.includes(w))
        if (wrong !== undefined) { fail(`${at}/states: there is no state "${wrong}". States: ${STATES.join(', ')}`); continue }
        if (words.includes('disabled') && words.some(w => ['hover', 'pressed'].includes(w))) { fail(`${here}: never applies, a disabled element does not react`); continue }
        if (!isObject(entry)) { fail(`${here}: expected { "bg": "..." }`); continue }
        for (const k of Object.keys(entry)) if (!LOOK_KEYS.includes(k)) fail(`${here}: unknown key "${k}". A state can change ${LOOK_KEYS.join(', ')}`)
        const look = out.states[key] = { bg: entry.bg === undefined ? null : background(entry.bg, `${here}/bg`), fg: {}, border: {}, outline: outline(entry.outline, here) }
        for (const kind of KINDS) for (const [role, value] of Object.entries(entry[kind] ?? {})) { checkName(role, `${here}/${kind}`); look[kind][role] = color(value, `${here}/${kind}-${role}`) }
      }
      if (out.hover && out.states.hover) fail(`${at}: use either "hover" (only where an element asks for it) or "states.hover" (by itself)`)
      if (out.hover?.surface && Object.keys(out.states).length) fail(`${at}: "hover" cannot turn a surface with "states" into another one`)
      if (!out.fg[defaultText] && !fill) fail(`${at}: needs "fg.${defaultText}", the default text on this surface`)
      modes[mode][name] = out
    }
  }
  if (modeNames.some(m => Object.values(modes[m]).some(s => Object.keys(s.states).length))) for (const name of known) if (name.includes('-state-')) fail(`${name}: surface names must not contain "-state-", BASS uses it for states`)
  palette = json.palette ?? {}
  const fixed = Object.fromEntries(Object.entries(json.fixed ?? {}).map(([k, v]) => { checkName(k, 'fixed'); return [k, color(v, `fixed/${k}`)] }))
  for (const k in fixed) if (modeNames.some(m => KINDS.some(kind => Object.values(expanded[m].surfaces).some(s => s[kind]?.[`fixed-${k}`])))) fail(`fixed/${k}: "fixed-${k}" is also used as a role`)
  const palettes = !live ? null : modeNames.map(m => { palette = expanded[m].palette; return Object.fromEntries(Object.entries(palette).map(([k, v]) => [k, color(v, `${m}/palette/${k}`)?.css])) })
  // Only for outputs that need the palette itself. An entry that nothing uses may be unreadable.
  const before = errors.length, values = modeNames.map(m => { palette = expanded[m].palette; return Object.fromEntries(Object.entries(palette).map(([k, v]) => [k, color(v, `${m}/palette/${k}`)?.color]).filter(([, c]) => c)) })
  errors.length = before
  if (errors.length) throw new ThemeError(errors.join('\n'))

  const rolesOf = (s, kind) => [s, ...Object.values(s.states)].flatMap(x => Object.keys(x[kind]))
  const union = pick => [...new Set(modeNames.flatMap(m => Object.values(modes[m]).flatMap(pick)))]
  const theme = { name: json.name ?? 'theme', defaultText, modes, modeNames, outputs: json.outputs ?? [],
    palettes, values, schemes: Object.fromEntries(modeNames.map(m => [m, expanded[m].scheme])), distinct: Object.fromEntries(modeNames.map(m => [m, expanded[m].distinct])), surfaces: [...known], fixed, minimums: json.minimums ?? {},
    about: json.about ?? {}, looks: Object.fromEntries(modeNames.map(m => [m, {}])), stateTable: {}, outlines: modeNames.some(m => Object.values(modes[m]).some(s => s.outline || Object.values(s.states).some(x => x.outline))),
    roles: { fg: [...new Set([defaultText, ...union(s => rolesOf(s, 'fg'))])], border: union(s => rolesOf(s, 'border')) }, actions: union(s => Object.keys(s.actions)), shadows: union(s => Object.keys(s.shadow)) }
  // A hover that turns into another surface takes over its background. Its text and borders are looked up there.
  for (const m of modeNames) for (const s of Object.values(modes[m])) if (s.hover?.surface) s.hover = { ...surfaceIn(theme, m, s.hover.surface).bg, surface: s.hover.surface }
  const ids = new Set(KINDS.flatMap(k => theme.roles[k].map(r => `${k}-${r}`)))
  const unknown = Object.keys(theme.minimums).filter(k => !ids.has(k) && k !== 'outline' && !theme.actions.some(a => k === `action-${a}`)).map(k => `minimums: there is no role "${k}" (write it as "fg-${defaultText}", or "action-<name>")`)
  for (const m of modeNames) for (const pair of theme.distinct[m]) {
    const ok = Array.isArray(pair) && pair.length === 2 && (pair.every(x => ids.has(x)) || pair.every(x => known.has(String(x).replace(/^bg-/, '')) && String(x).startsWith('bg-')))
    if (!ok) unknown.push(`${m}/$distinct: ${JSON.stringify(pair)} must name two roles ("fg-…", "border-…") or two surfaces ("bg-…")`)
  }
  if (!isObject(theme.about)) unknown.push('about: expected { "bg-card": "What it is for" }')
  else for (const [k, v] of Object.entries(theme.about)) {
    if (!ids.has(k) && !(k.startsWith('bg-') && known.has(k.slice(3))) && !theme.actions.some(a => k === `action-${a}`) && !(k.startsWith('fixed-') && Object.hasOwn(fixed, k.slice(6)))) unknown.push(`about: there is no "${k}" (write it as "bg-<surface>", "fg-<role>", "border-<role>" or "action-<name>")`)
    else if (typeof v !== 'string' || !v.trim()) unknown.push(`about/${k}: expected a short text`)
  }
  if (unknown.length) throw new ThemeError(unknown.join('\n'))
  if (fill) fillGaps(theme)
  buildLooks(theme)
  return theme
}

/** A surface with these states: every entry whose states are all active, one over the other. */
export function inStates(surface, active) {
  const on = settle(active), out = { ...surface, fg: { ...surface.fg }, border: { ...surface.border } }
  for (const [key, look] of Object.entries(surface.states)) if (key.split(' ').every(w => on.has(w))) {
    if (look.bg) { out.bg = look.bg; out.hover = null }
    if (look.outline) out.outline = look.outline
    Object.assign(out.fg, look.fg); Object.assign(out.border, look.border)
  }
  return out
}

/** Every combination of states as a complete surface. Combinations that look the same share one. */
function buildLooks(theme) {
  for (const name of theme.surfaces) {
    const inModes = theme.modeNames.filter(m => theme.modes[m][name]), used = new Set(inModes.flatMap(m => Object.keys(theme.modes[m][name].states)).flatMap(k => k.split(' ')))
    const words = STATES.filter(w => used.has(w)); if (!words.length) continue
    const look = active => inModes.map(m => inStates(theme.modes[m][name], active)), print = all => JSON.stringify(all.map(({ states, ...rest }) => rest)), known = new Map([[print(look([])), name]]), names = {}
    for (let i = 1; i < 1 << words.length; i++) {
      const on = settle(words.filter((_, n) => i >> n & 1)), key = words.filter(w => on.has(w)).join('-'), all = look([...on]), same = print(all)
      if (!known.has(same)) { known.set(same, `${name}-state-${key}`); inModes.forEach((m, n) => { theme.looks[m][`${name}-state-${key}`] = all[n] }) }
      if (known.get(same) !== name) names[key] = known.get(same)
    }
    theme.stateTable[name] = { words, names }
  }
}

/** Opt-in. Touches only what the designer left empty and records every value it added. */
function fillGaps(theme) {
  for (const surfaces of Object.values(theme.modes)) {
    const given = Object.values(surfaces).map(s => ({ bg: s.bg, fg: { ...s.fg }, border: { ...s.border } }))
    for (const s of Object.values(surfaces)) {
      const put = (kind, role, c) => { s[kind][role] = { color: c, css: toHex(c) }; s.filled.push(`${kind}-${role}`) }
      if (!s.fg[theme.defaultText]) put('fg', theme.defaultText, worstContrast(BLACK, s.bg.colors) >= worstContrast(WHITE, s.bg.colors) ? BLACK : WHITE)
      const text = s.fg[theme.defaultText].color
      for (const kind of KINDS) for (const role of theme.roles[kind]) {
        if (s[kind][role]) continue
        const model = given.find(g => g[kind][role]); if (!model) continue
        const start = { ...model[kind][role].color, a: 1 }, target = Math.min(kind === 'fg' ? 4.5 : 3, worstContrast(start, model.bg.colors))
        let c = start; for (let t = 0; t <= 1 && worstContrast(c = mix(start, text, t), s.bg.colors) < target; t += .02);
        put(kind, role, worstContrast(c, s.bg.colors) >= target ? c : text)
      }
      if (!s.hover && !s.states.hover && !s.bg.gradient && s.bg.colors[0].a === 1) { const c = mix(s.bg.colors[0], text, .08); s.hover = { colors: [c], gradient: false, css: toHex(c), image: 'none' }; s.filled.push('hover') }
    }
  }
}

/** Value used for a role, never undefined: gaps show the surface's own default text. */
export const valueOf = (theme, surface, kind, role) => surface[kind][role] ?? surface.fg[theme.defaultText]
/** A surface in a mode, or the first mode's version if this mode leaves it out. */
export const surfaceIn = (theme, mode, name) => [mode, ...theme.modeNames].map(m => theme.modes[m][name] ?? theme.looks[m][name]).find(Boolean)
/** Every entry under "states" of a surface, in the order in which they apply. Modes may define different ones. */
export const statesOf = (theme, name) => inOrder(theme.modeNames.flatMap(m => Object.keys(theme.modes[m][name]?.states ?? {})))
export const inOrder = keys => [...new Set(keys)].sort((a, b) => rank(a) - rank(b))
/** Whether a theme uses states or colours for the focus ring. If not, outputs stay as they were before 0.4. */
export const hasStates = theme => theme.outlines || Object.keys(theme.stateTable).length > 0
/** Names of the complete looks for native outputs. */
export const looksOf = theme => [...new Set(theme.modeNames.flatMap(m => Object.keys(theme.looks[m])))]
/** Colour of a focus ring: the element's own, else the one of the surface around it, else that surface's text. */
export const ringOn = (theme, around, surface) => surface?.outline ?? around.outline ?? around.fg[theme.defaultText]
/** Layers of a shadow that falls on a surface: the surrounding surface decides, not the element casting it. */
export const shadowOn = (surface, name) => surface.shadow[name] ?? []
/** Surface an action turns into on a given surface. */
export const actionTarget = (theme, mode, name, action) => surfaceIn(theme, mode, name).actions[action]
  ?? [mode, ...theme.modeNames].flatMap(m => Object.values(theme.modes[m])).map(s => s.actions[action]).find(Boolean)

const SIGHT = { protanopia: 'red-blind', deuteranopia: 'green-blind', tritanopia: 'blue-blind' }
/** Colours that are easy to tell apart normally but not with a colour vision deficiency. */
function checkDistinct(theme, mode, warn) {
  const test = (a, b, where) => {
    if (difference(a, b) < 8) return
    const lost = Object.keys(SIGHT).filter(kind => difference(a, b, kind) < 8)
    if (lost.length) warn('distinct', where, `look alike to ${lost.map(k => SIGHT[k]).join(' and ')} people; also use an icon or text`)
  }
  for (const [a, b] of theme.distinct[mode]) {
    if (a.startsWith('bg-')) { test(surfaceIn(theme, mode, a.slice(3)).bg.colors[0], surfaceIn(theme, mode, b.slice(3)).bg.colors[0], `${mode}/${a} and ${b}`); continue }
    const value = (s, id) => valueOf(theme, s, id.startsWith('fg-') ? 'fg' : 'border', id.replace(/^(fg|border)-/, '')).color
    for (const [name, s] of Object.entries(theme.modes[mode])) test(value(s, a), value(s, b), `${mode}/${name}/${a} and ${b}`)
  }
}

/** Warnings only. The designer decides what to do about them. */
export function check(theme) {
  const out = [], warn = (type, where, message) => out.push({ type, where, message }), reached = new Set(theme.modeNames.flatMap(m => Object.values(theme.modes[m]).flatMap(s => Object.values(s.actions))))
  for (const mode of theme.modeNames) for (const name of theme.surfaces) {
    const at = `${mode}/${name}`
    if (!theme.modes[mode][name]) { warn('gap', at, 'surface is missing in this mode; the values of another mode are used'); continue }
    const s = theme.modes[mode][name]
    for (const kind of KINDS) for (const role of theme.roles[kind]) {
      const id = `${kind}-${role}`
      if (!s[kind][role]) { warn('gap', `${at}/${id}`, `not set; shows fg-${theme.defaultText}`); continue }
      const min = theme.minimums[id] ?? (kind === 'fg' ? 4.5 : 0)
      // Text that is disabled may be hard to read. A state only counts where it changes the text or what is behind it.
      const inState = Object.entries(s.states).filter(([key, x]) => !key.includes('disabled') && (x.bg || x[kind][role])).map(([key]) => [key, inStates(s, key.split(' '))]).map(([key, x]) => [`when ${key.replaceAll(' ', ' and ')} `, x.bg, x[kind][role]])
      const low = [['', s.bg], ['on hover ', s.hover], ...inState].filter(([, bg]) => bg && !bg.surface).map(([state, bg, own]) => [state, worstContrast((own ?? s[kind][role]).color, bg.colors), bg]).filter(([, r]) => r < min)
      const unsure = low.length && low.every(([, , bg]) => bg.colors.some(c => c.a < 1))
      if (low.length) warn('contrast', `${at}/${id}`, `${unsure ? 'depends on what lies behind this translucent surface, at worst' : 'hard to read:'} ${low.map(([state, r]) => `${state}${r.toFixed(2)}:1`).join(', ')}, recommended ${min}:1`)
    }
    for (const k of theme.shadows) if (!s.shadow[k]) warn('gap', `${at}/shadow-${k}`, 'not set; no shadow is drawn (write "none" if that is intended)')
    // A surface that only stands for a button or field and names no actions itself has none on it.
    if (!Object.keys(s.actions).length && reached.has(name)) continue
    for (const action of theme.actions) {
      if (!s.actions[action]) warn('gap', `${at}/action-${action}`, `not set; uses "${actionTarget(theme, mode, name, action)}"`)
      const target = surfaceIn(theme, mode, actionTarget(theme, mode, name, action))
      const visible = Math.max(...appearances(target.bg.colors).map(a => Math.min(...appearances(s.bg.colors).map(b => contrast(a, b)))))
      const min = theme.minimums[`action-${action}`] ?? 1.2
      if (visible < min) warn('shape', `${at}/action-${action}`, `hardly stands out from the surface it sits on: ${visible.toFixed(2)}:1, recommended ${min}:1`)
    }
  }
  // A button that reacts on one surface but not on another is easily missed, because the code is the same.
  const lacking = new Map()
  for (const action of theme.actions) {
    const targets = [...new Set(theme.modeNames.flatMap(m => Object.values(theme.modes[m]).map(s => s.actions[action]).filter(Boolean)))], words = n => theme.stateTable[n]?.words ?? []
    for (const w of STATES) if (targets.some(n => words(n).includes(w))) for (const n of targets) {
      if (words(n).includes(w) || (w === 'pressed' && words(n).includes('hover')) || (w === 'hover' && theme.modeNames.some(m => theme.modes[m][n]?.hover))) continue
      lacking.set(`${n}/state-${w}`, action)
    }
  }
  for (const mode of theme.modeNames) for (const [where, action] of lacking) if (theme.modes[mode][where.split('/')[0]]) warn('gap', `${mode}/${where}`, `not set, but other surfaces that action-${action} stands for have it`)
  if (theme.outlines) for (const mode of theme.modeNames) for (const [name, s] of Object.entries(theme.modes[mode])) {
    // The ring is drawn outside the element, so it has to stand out from the surface around it.
    const min = theme.minimums.outline ?? 3, rings = theme.actions.length ? theme.actions.map(a => [`action-${a}`, surfaceIn(theme, mode, actionTarget(theme, mode, name, a))]) : [['elements on it', null]]
    const low = rings.map(([who, target]) => [who, worstContrast(ringOn(theme, s, target).color, s.bg.colors)]).filter(([, r]) => r < min)
    if (low.length) warn('contrast', `${mode}/${name}/outline`, `focus ring is hard to see: ${low.map(([who, r]) => `${who} ${r.toFixed(2)}:1`).join(', ')}, recommended ${min}:1`)
  }
  for (const mode of theme.modeNames) checkDistinct(theme, mode, warn)
  return out
}

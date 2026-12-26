// Brings colours changed in a design tool back into the theme file. Reads exports of Figma (one file per mode) and Penpot (one file).
import path from 'node:path'
import zlib from 'node:zlib'
import { normalize, ThemeError, stateKey, written as surfacesOf } from './theme.mjs'
import { parse, toHex } from './color.mjs'
import { tokensOf } from './adapters/design.mjs'

/** The JSON files in an upload. Figma, and Penpot with "multiple files", export a ZIP. Penpot's own $themes.json and $metadata.json hold no colours. */
export function unpack(name, data) {
  if (data.readUInt32BE(0) !== 0x504b0304) return [{ name, text: data.toString('utf8') }]
  const files = [], end = data.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'))
  if (end < 0) throw new ThemeError(`${name}: the ZIP file is damaged`)
  for (let n = data.readUInt16LE(end + 10), at = data.readUInt32LE(end + 16); n--;) {
    const method = data.readUInt16LE(at + 10), size = data.readUInt32LE(at + 20), nameLength = data.readUInt16LE(at + 28), start = data.readUInt32LE(at + 42)
    const file = data.toString('utf8', at + 46, at + 46 + nameLength), from = start + 30 + data.readUInt16LE(start + 26) + data.readUInt16LE(start + 28), body = data.subarray(from, from + size)
    if (file.endsWith('.json') && !/^__MACOSX|(^|\/)\$/.test(file)) files.push({ name: file, text: (method ? zlib.inflateRawSync(body) : body).toString('utf8') })
    at += 46 + nameLength + data.readUInt16LE(at + 30) + data.readUInt16LE(at + 32)
  }
  return files
}

const isObject = v => v && typeof v === 'object' && !Array.isArray(v)

/** All tokens below a node as { "surface.fg.muted": { value } }. "/" in names counts as a level, like in Figma. */
function flatten(node, at = [], out = new Map()) {
  for (const [key, v] of Object.entries(node)) {
    if (key.startsWith('$') || !isObject(v)) continue
    const here = [...at, ...key.split('/')]
    if ('$value' in v) out.set(here.join('.'), v.$value); else flatten(v, here, out)
  }
  return out
}
function toColor(v) {
  if (typeof v === 'string') return parse(v)
  if (!isObject(v)) return null
  // Components first: Figma's "hex" has no alpha.
  if (/^srgb$/i.test(v.colorSpace) && Array.isArray(v.components) && v.components.every(Number.isFinite)) { const [r, g, b] = v.components.map(c => c * 255); return { r, g, b, a: v.alpha ?? 1 } }
  return null
}

/** Finds the modes in the files: { mode: Map of tokens }, plus notes about files that were left out. */
export function readDesign(theme, files) {
  const modes = {}, notes = []
  for (const { name, text } of files) {
    let json; try { json = JSON.parse(text) } catch (e) { throw new ThemeError(`${name}: ${e.message}`) }
    if (!isObject(json)) throw new ThemeError(`${name}: expected an object with tokens`)
    if ('$themes' in json || '$metadata' in json) {
      for (const [set, tokens] of Object.entries(json)) if (!set.startsWith('$')) theme.modeNames.includes(set) ? modes[set] = flatten(tokens) : notes.push(`${name}: the set "${set}" is not a mode of the theme and was skipped`)
      continue
    }
    const said = json.$extensions?.['com.figma.modeName'], parts = path.basename(name).toLowerCase().split('.'), own = said ? [String(said).toLowerCase()] : parts
    const mode = theme.modeNames.find(m => own.includes(m))
    if (mode) { if (modes[mode]) throw new ThemeError(`${name}: there are two files for the mode "${mode}"`); modes[mode] = flatten(json) }
    else if (theme.surfaces.some(s => own.includes(s))) notes.push(`${name}: belongs to the surface collection, which only points at the theme; skipped`)
    else throw new ThemeError(`${name}: cannot tell the mode. Name the file after it, e.g. "${theme.modeNames[0]}.tokens.json"`)
  }
  return { modes, notes }
}

/** The value written for a surface in a mode, or in the modes that one extends. */
function own(json, mode, [surface, ...keys]) {
  for (let m = mode; m !== undefined; m = json.modes[m].$extends) {
    let v = json.modes[m][surface]; for (const k of keys) v = v?.[k]
    if (v !== undefined) return v
  }
}
const parentOf = (json, mode, surface) => own(json, mode, [surface, '$extends'])
/** The same, but also looks at the surfaces this one extends. */
function written(json, mode, [surface, ...keys]) {
  const value = own(json, mode, [surface, ...keys]), parent = parentOf(json, mode, surface)
  if (value !== undefined || parent === undefined || (keys[0] === 'hover' && [['bg'], ['states', 'hover']].some(k => own(json, mode, [surface, ...k]) !== undefined))) return value
  return written(json, mode, [parent, ...keys])
}
function paletteOf(json, mode) { const own = json.modes[mode]; return { ...(own.$extends === undefined ? json.palette : paletteOf(json, own.$extends)), ...own.$palette } }

/** Returns { text, changes: [{ where, from, to, kept }], notes }. The text differs from the old one only where a colour changed. */
export function importDesign(text, files) {
  let json = JSON.parse(text)
  const before = normalize(json), { modes, notes } = readDesign(before, files), changes = []
  const depth = m => json.modes[m].$extends === undefined ? 0 : 1 + depth(json.modes[m].$extends)
  // Parents first: a mode that extends another one must keep its own values when only the parent changed.
  for (const mode of [...before.modeNames].sort((a, b) => depth(a) - depth(b))) {
    const tokens = modes[mode]
    if (!tokens) { if (before.modeNames.some(m => modes[m] && json.modes[mode].$extends === m)) notes.push(`${mode}: not in the files; it extends another mode and takes over changes there`); continue }
    const current = () => new Map(tokensOf(normalize(json), mode).map(([p, c, target]) => [p.join('.'), { path: p, color: c, target }]))
    const now = current(), old = new Map(tokensOf(before, mode).map(([p, c, target]) => [p.join('.'), { color: c, target }]))
    const resolve = (id, seen = []) => {
      const v = tokens.get(id), ref = typeof v === 'string' && v.match(/^\{(.+)\}$/)?.[1].replaceAll('/', '.')
      return ref ? (seen.includes(ref) ? null : resolve(ref, [...seen, id])) : v === undefined ? null : toColor(v)
    }
    // "kept": the mode or surface extends another one that changed, but looks the same as before in the design tool.
    const set = (keys, value, where, from, to, kept = false) => {
      text = replace(text, ['modes', mode, ...keys], value); json = JSON.parse(text); changes.push({ where: `${mode}/${where}`, from, to, kept })
    }
    // An inherited hover colour ends where a surface gets its own background. Write it down, so that it does not get lost.
    // The same goes for its states.
    const statesIn = surface => surfacesOf(json)[mode][surface]?.states ?? {}
    /** The path to a state in the file, which may also be written as "selected hover". */
    const pathTo = (surface, key) => [surface, 'states', Object.keys(json.modes[mode][surface]?.states ?? {}).find(k => stateKey(k) === key) ?? key]
    const setBackground = (surface, ...rest) => {
      const states = statesIn(surface), hover = written(json, mode, [surface, 'hover']); set([surface, 'bg'], ...rest)
      for (const [key, entry] of Object.entries(states)) if (!statesIn(surface)[key]) { text = replace(text, ['modes', mode, ...pathTo(surface, key)], entry); json = JSON.parse(text) }
      if (hover !== undefined && written(json, mode, [surface, 'hover']) === undefined) { text = replace(text, ['modes', mode, surface, 'hover'], hover); json = JSON.parse(text) }
    }
    const palette = paletteOf(json, mode), used = color => {
      const name = Object.keys(palette).find(k => { const c = typeof palette[k] === 'string' && parse(palette[k]); return c && toHex(c) === toHex(color) })
      return name && `{${name}}`
    }
    for (const id of tokens.keys()) if (!now.has(id)) notes.push(`${mode}/${id.replaceAll('.', '/')}: not in the theme, ignored. Add new surfaces and roles in the theme file`)
    const missing = [...now.keys()].filter(id => !tokens.has(id))
    if (missing.length) notes.push(`${mode}: ${missing.length} token(s) missing in the file, e.g. ${missing[0].replaceAll('.', '/')}; left as they are`)
    // Parents first here too: a surface that extends another one must keep its own look when only the parent changed.
    const level = s => { const parent = parentOf(json, mode, s); return parent === undefined ? 0 : 1 + level(parent) }
    const levels = new Map(before.surfaces.map(s => [s, level(s)]))
    for (let n = 0; n <= Math.max(...levels.values()); n++) {
      const stops = {}
      for (const [id, { path: p, color, target }] of n ? current() : now) {
        if (!tokens.has(id) || (levels.get(p[0]) ?? 0) !== n) continue
        const [surface, kind, action] = p, where = p.join('/'), found = resolve(id)
        if (!found) { notes.push(`${mode}/${where}: the value is not a colour BASS can read (sRGB, hex, rgb) or points outside the file; left as it is`); continue }
        if (kind === 'action') {
          const ref = String(tokens.get(id)).match(/^\{(.+)\}$/)?.[1].replaceAll('/', '.').split('.')
          if (ref && p.at(-1) === 'bg' && p.length === 4 && ref.length === 2 && ref[1] === 'bg' && before.surfaces.includes(ref[0])) {
            if (ref[0] !== target[0] && !(written(json, mode, [surface, 'actions', action]) === undefined && ref[0] === old.get(id).target[0])) set([surface, 'actions', action], ref[0], `${surface}/action-${action}`, target[0], ref[0], ref[0] === old.get(id).target[0])
          } else if (!ref && p.length === 4 && toHex(found) !== toHex(resolve(target.join('.')) ?? color)) notes.push(`${mode}/${where}: a button takes its colours from a surface. Change "${target[0]}" or point it at another surface; left as it is`)
          continue
        }
        if (toHex(found) === toHex(color)) continue
        if (surface === 'fixed' && !before.surfaces.includes('fixed')) { notes.push(`${mode}/${where}: fixed colours are the same in every mode; change it in the theme file`); continue }
        const slot = kind.startsWith('bg-stop-') ? 'bg' : kind, state = kind === 'state' && stateKey(p[2].replaceAll('-', ' '))
        const raw = state ? p.slice(3).reduce((v, k) => v?.[k], statesIn(surface)[state]) : written(json, mode, [surface, slot, ...p.slice(2)])
        // Never set in the theme and not touched in the design tool: keep the gap.
        if (raw === undefined && toHex(found) === toHex(old.get(id).color)) continue
        if (kind === 'hover' && raw?.surface) { notes.push(`${mode}/${where}: hovering turns it into "${raw.surface}". Change that surface instead; left as it is`); continue }
        if (isObject(raw)) {
          if (kind.startsWith('bg-stop-')) { const i = kind.slice(8) - 1; if (i < raw.gradient.length) (stops[surface] ??= structuredClone(raw)).gradient[i] = toHex(found) }
          else notes.push(`${mode}/${where}: is a gradient; change ${kind === 'bg' ? 'its stops' : 'it in the theme file'}`)
          continue
        }
        if (kind.startsWith('bg-stop-')) continue
        const put = kind === 'bg' ? (_, ...rest) => setBackground(surface, ...rest) : set
        put(state ? [...pathTo(surface, state), ...p.slice(3)] : p, (typeof raw === 'string' && raw.startsWith('{') && used(found)) || toHex(found), where, toHex(color), toHex(found), toHex(found) === toHex(old.get(id).color))
      }
      for (const [surface, value] of Object.entries(stops)) setBackground(surface, value, `${surface}/bg`, 'gradient', value.gradient.join(' '))
    }
  }
  normalize(json)
  return { text, changes, notes }
}

/** Sets one value in a JSON text and leaves everything else, including the formatting, as it is. */
export function replace(text, keys, value) {
  let i = 0
  const space = () => { while (/\s/.test(text[i])) i++ }
  const string = () => { const from = i++; while (text[i] !== '"') i += text[i] === '\\' ? 2 : 1; i++; return JSON.parse(text.slice(from, i)) }
  const skip = () => {
    space()
    if (text[i] === '"') return void string()
    if (!'{['.includes(text[i])) { while (i < text.length && !/[\s,\]}]/.test(text[i])) i++; return }
    for (let deep = 0; ;) { if (text[i] === '"') { string(); continue } if ('{['.includes(text[i])) deep++; if (']}'.includes(text[i])) deep--; i++; if (!deep) return }
  }
  const write = v => JSON.stringify(v, null, 1).replace(/\n\s*/g, ' ')
  const nested = rest => rest.reduceRight((v, k) => ({ [k]: v }), value)
  for (let n = 0; n < keys.length; n++) {
    space(); i++; let end = i, found = false
    for (space(); text[i] !== '}'; space()) {
      const key = string(); space(); i++; space()
      if (key === keys[n]) { found = true; break }
      skip(); end = i; space(); if (text[i] === ',') { i++ }
    }
    if (!found) return `${text.slice(0, end)}${text[end - 1] === '{' ? '' : ', '}${JSON.stringify(keys[n])}: ${write(nested(keys.slice(n + 1)))}${text.slice(end)}`
  }
  const from = i; skip()
  return text.slice(0, from) + write(value) + text.slice(i)
}

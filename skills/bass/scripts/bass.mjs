#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { loadTheme, check, ThemeError } from './theme.mjs'
import { lint, usage, relevance, LINTABLE } from './lint.mjs'
import { css, tailwind } from './adapters/css.mjs'
import { swiftui } from './adapters/swiftui.mjs'
import { compose, androidResources } from './adapters/compose.mjs'
import { figma, penpot, designNotes } from './adapters/design.mjs'
import { importDesign, unpack } from './import.mjs'

const ADAPTERS = { css, tailwind, swiftui, compose, figma, penpot }
const HELP = `🎸 bass <command>

  init  [file]                       write a starter theme (default: bass.theme.json)
  check <theme> [files...]           list gaps and colours that are hard to read
                                     with files or folders: only what matters for this code, and how much was left out
  build <theme>                      build everything listed under "outputs" in the theme
  build <theme> --target <list>      targets: ${Object.keys(ADAPTERS).join(', ')} (comma separated)
        [--out <folder>]             default: current folder
        [--package <name>]           Kotlin package for compose (default: bass)
        [--res <folder>]             Android res folder for compose: writes the colour of the start window
  import <theme> <files...>          show colours that were changed in Figma or Penpot (their JSON or ZIP exports)
        [--write]                    and put them into the theme file
  lint  <theme> <files...>           files or folders: find colours outside the theme (HTML, JSX, Vue, Svelte, CSS, Swift, Kotlin)

  Folders are read without node_modules, dist, build and hidden ones.
  --fill     fill empty values. Never changes a value the designer set.
  --strict   exit with an error if there are warnings or findings (for CI)`

/** Files as given, and everything readable inside folders. */
const walk = names => names.flatMap(name => !fs.statSync(name).isDirectory() ? [name]
  : fs.readdirSync(name, { withFileTypes: true }).filter(e => !e.name.startsWith('.') && !['node_modules', 'dist', 'build'].includes(e.name) && (e.isDirectory() || (e.isFile() && LINTABLE.includes(path.extname(e.name).slice(1)))))
    .flatMap(e => walk([path.join(name, e.name)])))
const groupBy = (list, key) => { const out = new Map(); for (const x of list) out.set(key(x), [...out.get(key(x)) ?? [], x]); return out }
const type = f => path.extname(f).slice(1)

/** Problems first, then the gaps in one line per surface. */
function report(warnings) {
  for (const w of warnings) if (w.type !== 'gap') console.log(`${w.type.padEnd(8)} ${w.where}: ${w.message}`)
  const gaps = groupBy(warnings.filter(w => w.type === 'gap'), w => w.where.split('/').slice(0, 2).join('/'))
  for (const [surface, list] of gaps) {
    if (list.length === 1) { console.log(`gap      ${list[0].where}: ${list[0].message}`); continue }
    console.log(`gap      ${surface}: ${list.length} not set: ${list.map(w => w.where.split('/')[2]).join(', ')}`)
  }
  if ([...gaps.values()].some(l => l.length > 1)) console.log('         Text and borders without a value show the default text colour, actions the first target that is set, shadows nothing.')
}

function main() {
  const { values: opt, positionals: [command, file, ...files] } = parseArgs({ allowPositionals: true, options: { target: { type: 'string' }, out: { type: 'string' }, package: { type: 'string' }, res: { type: 'string' }, fill: { type: 'boolean' }, write: { type: 'boolean' }, strict: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } })
  if (opt.help || !command) return console.log(HELP)
  if (command === 'init') {
    const to = file ?? 'bass.theme.json'
    fs.mkdirSync(path.dirname(to), { recursive: true })
    fs.copyFileSync(fileURLToPath(new URL('../themes/default.json', import.meta.url)), to, fs.constants.COPYFILE_EXCL)
    return console.log(`🎸 Wrote ${to}`)
  }
  if (!['check', 'build', 'lint', 'import'].includes(command)) throw new ThemeError(`Unknown command "${command}"\n\n${HELP}`)
  if (!file) throw new ThemeError(`"bass ${command}" needs a theme file`)
  const theme = loadTheme(file, opt.fill ? { fill: true } : {})

  if (command === 'import') {
    if (!files.length) throw new ThemeError('"bass import" needs the files exported from the design tool')
    const { text, changes, notes } = importDesign(fs.readFileSync(file, 'utf8'), files.flatMap(name => unpack(name, fs.readFileSync(name))))
    for (const n of notes) console.log(`note     ${n}`)
    for (const c of changes) console.log(c.kept ? `keep     ${c.where}: stays ${c.to}, although the mode it extends changes` : `change   ${c.where}: ${c.from} -> ${c.to}`)
    const n = changes.filter(c => !c.kept).length
    if (changes.length && opt.write) fs.writeFileSync(file, text)
    return console.log(`🎸 ${!changes.length ? 'Nothing changed' : opt.write ? `${n} change(s) written to ${file}` : `${n} change(s). Nothing written yet, add --write to apply them`}`)
  }

  if (command === 'lint') {
    if (!files.length) throw new ThemeError('"bass lint" needs files to look at')
    let n = 0
    for (const f of walk(files)) for (const w of lint(fs.readFileSync(f, 'utf8'), theme, type(f))) { n++; console.log(`${f}:${w.line}  ${w.message}`) }
    console.log(`🎸 ${n ? `${n} finding(s)` : 'No findings'}`)
    if (n && opt.strict) process.exitCode = 1
    return
  }
  let warnings = check(theme), rest = ''
  if (command === 'check' && files.length) {
    const code = walk(files); if (!code.length) throw new ThemeError(`No files to read in ${files.join(', ')}`)
    const used = usage(code.map(f => ({ source: fs.readFileSync(f, 'utf8'), type: type(f) })), theme), groups = groupBy(warnings, w => relevance(w, used)), [found, maybe, unused] = ['found', 'maybe', 'unused'].map(k => groups.get(k) ?? [])
    warnings = found
    if (maybe.length) rest += `\n   ${maybe.length} more may matter: surface and role are both used, but not seen together. Nesting across files is not visible here.`
    if (unused.length) rest += `\n   ${unused.length} more concern parts of the theme that this code does not use.`
    if (rest) rest += '\n   Run it without files to see everything.'
  }
  if (command === 'build') {
    const jobs = opt.target ? opt.target.split(',').filter(Boolean).map(target => ({ target, out: opt.out ?? '.', package: opt.package, res: opt.res }))
      : theme.outputs.map(o => ({ ...o, out: path.join(path.dirname(file), o.out ?? '.'), res: o.res && path.join(path.dirname(file), o.res) }))
    if (!jobs.length) throw new ThemeError('"bass build" needs --target, or "outputs" in the theme')
    for (const { target } of jobs) if (!Object.hasOwn(ADAPTERS, target)) throw new ThemeError(`Unknown target "${target}". Available: ${Object.keys(ADAPTERS).join(', ')}`)
    if (warnings.length && opt.strict) console.log('Nothing written because of --strict.')
    else {
      const files = jobs.flatMap(j => Object.entries(ADAPTERS[j.target](theme, { package: j.package })).map(([name, content]) => [path.join(j.out, name), content]))
      for (const j of jobs) if (j.target === 'compose' && j.res) for (const [name, content] of Object.entries(androidResources(theme))) files.push([path.join(j.res, name), content])
      for (const [to, content] of files) { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, content); console.log(`Wrote ${to}`) }
    }
  }
  if (command === 'build' && (opt.target ? opt.target.includes('compose') && !opt.res : theme.outputs.some(o => o.target === 'compose' && !o.res))) console.log('Note: without "res", the Android start window stays white. See PLATFORMS.md.')
  if (command === 'build') for (const target of new Set(opt.target?.split(',') ?? theme.outputs.map(o => o.target))) if (['figma', 'penpot'].includes(target)) for (const n of designNotes(theme, target)) console.log(`Note: ${target}: ${n}.`)
  if (command === 'check') report(warnings)
  const filled = Object.values(theme.modes).flatMap(m => Object.values(m)).reduce((n, s) => n + s.filled.length, 0)
  if (filled) console.log(`${filled} empty value(s) filled automatically`)
  console.log(`🎸 ${warnings.length ? `${warnings.length} warning(s)${command === 'build' ? ', see "bass check"' : ''}` : 'No warnings'}${command === 'check' && files.length ? ' for this code' : ''}${rest}`)
  if (warnings.length && opt.strict) process.exitCode = 1
}
try { main() } catch (e) {
  if (!(e instanceof ThemeError) && !e.code) throw e
  console.error(e.code === 'EEXIST' ? 'The file already exists, nothing was changed.' : e.message); process.exitCode = 2
}

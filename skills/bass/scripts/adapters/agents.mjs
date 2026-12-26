// A page for coding agents: what each name is for and how to write it. No colour values, because choosing them is the theme's job.
import { STATES, hasStates } from '../theme.mjs'

const camel = s => s.replace(/-(.)/g, (_, c) => c.toUpperCase()), code = s => `\`${s}\``
const table = (head, rows) => { const used = head.map((_, i) => i === 0 || rows.some(r => r[i])); const line = r => `| ${r.filter((_, i) => used[i]).join(' | ')} |`; return [line(head), `|${head.filter((_, i) => used[i]).map(() => '---|').join('')}`, ...rows.map(line)].join('\n') }

const WEB = { surface: n => `bg-${n}`, fg: r => `fg-${r}`, border: r => `border-${r}`, shadow: k => `shadow-${k}`, fixed: k => `fg-fixed-${k}`,
  open: 'gets `bg-<surface>`, an action `bg-action-<name>`', role: 'text gets `fg-<role>`, a line `border-<role>`', row: 'Class', hover: 'add `hoverable`', selected: '`aria-pressed="true"` on a button, `aria-selected="true"` on a tab or option, `aria-current="page"` on a link, or a checked input inside', invalid: '`aria-invalid="true"`', disabled: '`disabled`', ring: () => 'Everything people can focus gets `focus-ring`.' }
const PLATFORMS = {
  web: WEB,
  shadcn: { ...WEB, fg: r => r === 'foreground' ? 'text-foreground' : r === 'muted' ? 'text-muted-foreground' : `text-${r}`, role: 'text gets a role, a line gets one too', ring: () => '' },
  swiftui: { surface: n => `.${camel(n)}`, fg: r => `.${camel(`fg-${r}`)}`, border: r => `.${camel(`border-${r}`)}`, shadow: k => `.${camel(k)}`, fixed: k => `.${camel(`fixed-${k}`)}`,
    open: 'is opened with `.surface(…, in: shape)`, a button with `.buttonSurface(…, in: shape)`, a text field with `.fieldSurface(…, in: shape)`', old: 'is opened with `.surface(…, in: shape)`, a button with `.buttonStyle(.bassSurface(…, in: shape))`',
    row: 'Name', hover: 'pass `hoverable: true`', selected: '`selected: true`', invalid: '`invalid: true` on `.fieldSurface`', disabled: '`.disabled(true)`', ring: stated => stated ? '`.buttonSurface` and `.fieldSurface` draw the focus ring.' : '' },
  compose: { surface: n => `BassSurfaces.${camel(n)}`, fg: r => `BassFg.${camel(r)}`, border: r => `BassBorder.${camel(r)}`, shadow: k => `BassShadows.${camel(k)}`, fixed: k => `BassFixed.${camel(k)}`,
    open: 'is opened with `BassSurface(…, shape = shape, onClick = { }) { }`', row: 'Name', hover: 'pass `hoverable = true`', selected: '`selected = true`', invalid: '`invalid = true`', disabled: '`enabled = false`', ring: stated => stated ? '`BassSurface` draws the focus ring. For a text field, pass its `interaction` source.' : '' },
}
const TITLE = { web: 'Web', shadcn: 'Web (shadcn/ui)', swiftui: 'SwiftUI', compose: 'Compose' }
const platformOf = target => ({ css: 'web', tailwind: 'web', shadcn: 'shadcn', swiftui: 'swiftui', compose: 'compose' })[target]

/** "targets": the outputs of the project. With one platform the names are written as in its code. */
export function agents(theme, { targets = theme.outputs.map(o => o.target) } = {}) {
  let on = [...new Set(targets.map(platformOf).filter(Boolean))]; if (on.includes('shadcn')) on = on.filter(p => p !== 'web'); if (!on.length) on = ['web']
  const one = on.length === 1 ? PLATFORMS[on[0]] : null, plain = { surface: n => n, fg: r => r, border: r => r, shadow: k => k, fixed: k => k, row: 'Name' }, say = one ?? plain, about = k => theme.about[k] ?? '', stated = hasStates(theme)
  const reached = new Set(theme.modeNames.flatMap(m => Object.values(theme.modes[m]).flatMap(s => Object.values(s.actions)))), described = theme.surfaces.some(n => about(`bg-${n}`))
  // A surface without a description that an action stands for is part of a button or field, not something to choose.
  const hidden = described ? theme.surfaces.filter(n => reached.has(n) && !about(`bg-${n}`)) : [], shown = theme.surfaces.filter(n => !hidden.includes(n))
  const statesOf = names => STATES.filter(w => names.some(n => theme.stateTable[n]?.words.includes(w))).map(code).join(', ')
  const targetsOf = a => [...new Set(theme.modeNames.flatMap(m => Object.values(theme.modes[m]).map(s => s.actions[a]).filter(Boolean)))]
  const text = r => about(`fg-${r}`) || (r === theme.defaultText ? 'Normal text' : ''), optional = r => r === theme.defaultText && !/no role/.test(about(`fg-${r}`)) ? ' Used when no role is given.' : '', part = (title, body) => body ? [`## ${title}\n\n${body}`] : []
  const words = STATES.filter(w => Object.values(theme.stateTable).some(t => t.words.includes(w))), own = words.filter(w => ['selected', 'invalid', 'disabled'].includes(w)), self = words.filter(w => !own.includes(w))
  const opt = Object.values(theme.modes).some(m => Object.values(m).some(s => s.hover))
  const use = p => { const x = PLATFORMS[p]; return [
    ...one?.role ? [] : [`A surface ${(!stated && x.old) || x.open}${one ? '' : `: ${[theme.surfaces[0], ...theme.actions.slice(0, 1).map(a => `action-${a}`)].map(n => code(x.surface(n))).join(', ')}. Text: ${code(x.fg(theme.defaultText))}${theme.roles.border.length ? `, line: ${code(x.border(theme.roles.border[0]))}` : ''}`}.`],
    ...own.length ? [`Say ${own.map(w => `${w} with ${x[w]}`).join(', ')}.`] : [], ...opt ? [`${self.includes('hover') ? 'For rows and others without \`hover\` in the table that react to the mouse' : 'For what reacts to the mouse'}: ${x.hover}.`] : [], x.ring(stated)].filter(Boolean).join(' ') }
  return { 'bass.md': `<!-- Generated by BASS from "${theme.name.replace(/--|[\r\n]/g, ' ')}". Edit the theme file, not this file. -->

# Colours in this project

${[`The background decides which colours apply inside it. Say what something is, the theme knows the colour. There is no need to read generated files or colour values.

- **Surface**: anything with a background${one?.role ? ' gets ' + code('bg-<surface>') : ''}. It sets its background and its normal text colour.${theme.roles.border.length ? ' It draws no line by itself.' : ''}
- **Role**: ${one?.role ?? 'text gets a role, a line gets one too'}. The same role is right on every surface, because the nearest surface decides its colour.${theme.actions.length ? `\n- **Action**: buttons, choices and fields${one?.role ? ' get ' + code('bg-action-<name>') : ''}. It is a surface too, and it is right wherever it sits.` : ''}${words.length ? `\n- **States** (${words.map(code).join(', ')}) change the look by themselves. Never pick another surface for them.` : ''}
- Never write a colour yourself. If something is missing, say so.

${on.map(p => one ? use(p) : `- **${TITLE[p]}**: ${use(p)}`).join('\n')}`,
  ...part('Surfaces', table([say.row, 'States', 'For'], shown.map(n => [code(say.surface(n)), statesOf([n]), about(`bg-${n}`)])) + (hidden.length ? `\n\nOther surfaces in the theme, such as ${code(say.surface(hidden[0]))}, are parts of actions. Do not use them directly.` : '')),
  ...part('Actions', theme.actions.length && table([say.row, 'States', 'For'], theme.actions.map(a => [code(say.surface(`action-${a}`)), statesOf(targetsOf(a)), about(`action-${a}`)]))),
  ...part('Text and icons', table([say.row, 'For'], [...theme.roles.fg.map(r => [code(say.fg(r)), text(r) && text(r).replace(/\.?$/, optional(r) ? '.' : '$&') + optional(r)]), ...Object.keys(theme.fixed).map(k => [code(say.fixed(k)), about(`fixed-${k}`) || 'The same everywhere'])])),
  ...part('Lines', theme.roles.border.length && table([say.row, 'For'], theme.roles.border.map(r => [code(say.border(r)), about(`border-${r}`)]))),
  ...part('Shadows', theme.shadows.length && theme.shadows.map(k => code(say.shadow(k))).join(', '))].join('\n\n')}
` }
}
/** Names without a description. Agents choose better with one. */
export const undescribed = theme => {
  const reached = new Set(theme.modeNames.flatMap(m => Object.values(theme.modes[m]).flatMap(s => Object.values(s.actions))))
  return [...theme.surfaces.filter(n => !reached.has(n)).map(n => `bg-${n}`), ...theme.actions.map(a => `action-${a}`), ...theme.roles.fg.filter(r => r !== theme.defaultText).map(r => `fg-${r}`), ...theme.roles.border.map(r => `border-${r}`)].filter(k => !theme.about[k])
}

// Jetpack Compose with Material 3. A CompositionLocal carries the name of the current surface; colours are looked up when composing.
import { ThemeError, valueOf, surfaceIn, actionTarget, shadowOn, hasStates, looksOf } from '../theme.mjs'
import { toHex } from '../color.mjs'

const KEYWORDS = new Set(['as', 'break', 'class', 'continue', 'do', 'else', 'false', 'for', 'fun', 'if', 'in', 'interface', 'is', 'null', 'object', 'package', 'return', 'super', 'this', 'throw', 'true', 'try', 'typealias', 'typeof', 'val', 'var', 'when', 'while'])
const camel = s => s.replace(/-(.)/g, (_, c) => c.toUpperCase())
const ident = s => KEYWORDS.has(camel(s)) ? `\`${camel(s)}\`` : camel(s)
const color = c => 'Color(0x' + [c.a * 255, c.r, c.g, c.b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase() + ')'
const double = n => Number.isInteger(n) ? `${n}.0` : `${n}`
// CSS blurs with a standard deviation of blur / 2, Android with radius * 0.57735.
const blur = n => +(n / 2 / 0.57735).toFixed(2)
const paren = n => n < 0 ? `(${n})` : n
const map = entries => `mapOf(${entries.map(([k, v]) => `"${k}" to ${v}`).join(', ')})`

/** The colours of Material 3's ColorScheme. A palette entry with such a name, "on-primary", is the slot "onPrimary". */
const PAIRS = ['primary', 'primary-container', 'secondary', 'secondary-container', 'tertiary', 'tertiary-container', 'error', 'error-container']
export const SLOTS = [...PAIRS.flatMap(n => [n, `on-${n}`]), 'background', 'on-background', 'surface', 'on-surface', 'surface-variant', 'on-surface-variant', 'surface-tint', 'inverse-surface', 'inverse-on-surface', 'inverse-primary', 'outline', 'outline-variant', 'scrim',
  'surface-bright', 'surface-dim', 'surface-container', 'surface-container-high', 'surface-container-highest', 'surface-container-low', 'surface-container-lowest']

const isNamed = theme => ['background', 'on-background', 'primary'].every(k => Object.hasOwn(theme.values[0], k))

/** Kotlin that hands Material components the colours of the surface they are on. */
function materialParts(theme) {
  const has = r => theme.roles.fg.includes(r), line = r => theme.roles.border.includes(r), text = 'text'
  // Without Material's names in the palette there are no containers to take over, so the page's own colours stand in for them.
  const named = isNamed(theme), action = theme.actions.includes('primary')
  const accent = r => has(r) ? `v.fg.getValue("${r}")` : text
  const page = mode => { const i = theme.modeNames.indexOf(mode), p = theme.values[i]; return `${theme.schemes[mode]}ColorScheme(${SLOTS.filter(k => Object.hasOwn(p, k)).map(k => `${camel(k)} = ${color(p[k])}`).join(', ')})` }
  return `
/** The colours of all surfaces in a mode, looked up in a Material colour scheme. */
class BassTable internal constructor(val mode: String, val page: ColorScheme) {
    internal val values: Map<String, BassValues> = sources.getValue(mode).mapValues { it.value(page) }
    private val schemes = ConcurrentHashMap<String, ColorScheme>()

    /** The scheme for Material components on a surface. Containers of the page stay as long as the text of the surface is readable on them. */
    fun scheme(surface: String): ColorScheme = schemes.getOrPut(surface) {
        val v = values[surface] ?: values.getValue("${theme.surfaces[0]}")
        val text = v.fg.getValue("${theme.defaultText}")
        val bg = v.background.colors[0]
${action ? `        val action = values.getValue(v.actions.getValue("action-primary"))
        val primary = action.background.colors[0]
        val onPrimary = action.fg.getValue("${theme.defaultText}")` : `        val primary = ${accent('primary')}
        val onPrimary = if (primary == page.primary) page.onPrimary else bg`}
        fun on(accent: Color, same: Color, onSame: Color) = if (accent == same) onSame else bg
        fun box(container: Color) = if (contrast(container, text) >= 4.5f) container else bg
        page.copy(
            background = bg, onBackground = text, surface = bg, onSurface = text, surfaceVariant = box(page.surfaceVariant), onSurfaceVariant = ${accent('muted')},
            primary = primary, onPrimary = onPrimary, surfaceTint = if (primary == page.primary) page.surfaceTint else primary,
${['secondary', 'tertiary', 'error'].map(r => `            ${r} = ${accent(r)}, on${r[0].toUpperCase() + r.slice(1)} = on(${accent(r)}, page.${r}, page.on${r[0].toUpperCase() + r.slice(1)}),`).join('\n')}
${named ? '' : `            primaryContainer = primary, onPrimaryContainer = onPrimary, secondaryContainer = bg, onSecondaryContainer = text, tertiaryContainer = bg, onTertiaryContainer = text, errorContainer = bg, onErrorContainer = text,
`}${line('outline') ? '            outline = v.border.getValue("outline"),\n' : ''}${line('outline-variant') ? '            outlineVariant = v.border.getValue("outline-variant"),\n' : ''}            surfaceBright = box(page.surfaceBright), surfaceDim = box(page.surfaceDim), surfaceContainerLowest = box(page.surfaceContainerLowest), surfaceContainerLow = box(page.surfaceContainerLow),
            surfaceContainer = box(page.surfaceContainer), surfaceContainerHigh = box(page.surfaceContainerHigh), surfaceContainerHighest = box(page.surfaceContainerHighest),
        )
    }
}

private fun contrast(a: Color, b: Color): Float {
    val x = a.luminance() + 0.05f
    val y = b.luminance() + 0.05f
    return if (x > y) x / y else y / x
}

private val tables: Map<String, Lazy<BassTable>> = mapOf(
${theme.modeNames.map(m => `    "${m}" to lazy { BassTable("${m}", ${page(m)}) },`).join('\n')}
)

private val LocalBassTable = staticCompositionLocalOf<BassTable?> { null }

/**
 * MaterialTheme with the colours of a mode. Without a [mode], "light" and "dark" follow the system.
 * [colorScheme] replaces the colours of the theme file, for example with dynamicLightColorScheme(context).
 */
@Composable
fun BassTheme(mode: String? = null, colorScheme: ColorScheme? = null, content: @Composable () -> Unit) {
    val name = Bass.modeName(mode)
    val table = remember(name, colorScheme) { if (colorScheme == null) tables.getValue(name).value else BassTable(name, colorScheme) }
    CompositionLocalProvider(LocalBassMode provides mode, LocalBassTable provides table, LocalBassSurface provides null) {
        MaterialTheme(colorScheme = ${named ? 'table.page' : `if (colorScheme == null) table.scheme("${theme.surfaces[0]}") else table.page`}, content = content)
    }
}
`
}

/** Colours for the window the system draws while the app starts, as Android resources. */
export function androidResources(theme) {
  const launch = mode => toHex({ ...surfaceIn(theme, mode, theme.surfaces[0]).bg.colors[0], a: 1 }), system = scheme => theme.modes[scheme] ? scheme : theme.modeNames[0]
  const file = colors => `<?xml version="1.0" encoding="utf-8"?>\n<!-- Generated by BASS. Edit the theme file, not this file. -->\n<resources>\n${colors.map(([n, c]) => `    <color name="${n}">${c}</color>`).join('\n')}\n</resources>\n`
  return { 'values/bass.xml': file([['bass_launch', launch(system('light'))], ...theme.modeNames.map(m => [`bass_launch_${m.replaceAll('-', '_')}`, launch(m)])]), 'values-night/bass.xml': file([['bass_launch', launch(system('dark'))]]) }
}

export function compose(theme, { package: pkg = 'bass', material = false } = {}) {
  if (!/^[a-z]\w*(\.[a-z]\w*)*$/i.test(pkg)) throw new ThemeError(`"${pkg}" is not a valid package name`)
  const names = [...theme.surfaces, ...theme.actions.map(a => `action-${a}`)]
  for (const list of [names, theme.roles.fg, theme.roles.border, Object.keys(theme.fixed), theme.shadows]) if (new Set(list.map(camel)).size < list.length) throw new ThemeError('Compose: two names end up as the same Kotlin name')
  const named = isNamed(theme)
  // With Material, palette colours that have a slot in its colour scheme are looked up there, so that they can change on the device.
  const live = (c, refs) => { const r = material && refs?.find(r => SLOTS.includes(r.name)); return !r ? color(c) : r.share === 1 ? `p.${camel(r.name)}` : `p.${camel(r.name)}.share(${+r.share.toFixed(4)}f)` }
  const paint = bg => `BassPaint(listOf(${bg.colors.map((c, i) => live(c, bg.refs?.[i])).join(', ')}), ${double(bg.angle ?? 90)})`
  // Every combination of states is a complete surface with a hidden name. Only the name is chosen at runtime.
  const more = hasStates(theme), every = [...theme.surfaces, ...looksOf(theme)], list = v => `listOf(${v.map(x => `"${x}"`).join(', ')})`, table = Object.entries(theme.stateTable)
  const values = theme.modeNames.flatMap((mode, m) => every.map((name, n) => {
    const s = surfaceIn(theme, mode, name), roles = kind => map(theme.roles[kind].map(r => { const v = valueOf(theme, s, kind, r); return [r, live(v.color, v.refs)] }))
    return `private fun v${m}x${n}(${material ? 'p: ColorScheme' : ''}) = BassValues(\n    background = ${paint(s.bg)}, hover = ${paint(s.hover ?? s.bg)},${s.hover?.surface ? ` hoverSurface = "${s.hover.surface}",` : ''}\n    fg = ${roles('fg')},\n    border = ${roles('border')},\n    actions = ${map(theme.actions.map(a => [`action-${a}`, `"${actionTarget(theme, mode, name, a)}"`]))},\n    shadows = ${theme.shadows.length ? map(theme.shadows.map(k => [k, `listOf(${shadowOn(s, k).map(l => `Shadow(${blur(l.blur)}.dp, ${live(l.color, l.refs)}, ${paren(l.spread)}.dp, DpOffset(${paren(l.x)}.dp, ${paren(l.y)}.dp))`).join(', ')})`])) : 'emptyMap()'},\n${s.outline ? `    outline = ${live(s.outline.color, s.outline.refs)},\n` : ''})`
  }))
  const getter = (kind, role) => `    val ${ident(role)}: Color @Composable @ReadOnlyComposable get() = Bass.current.${kind}.getValue("${role}")`
  const object = (name, comment, lines) => lines.length ? `\n/** ${comment} */\nobject ${name} {\n${lines.join('\n')}\n}\n` : ''
  return { 'Bass.kt': `// Generated by BASS from "${theme.name.replace(/[\r\n]/g, ' ')}". Edit the theme file, not this file.
package ${pkg}

${more ? 'import androidx.compose.animation.animateColorAsState\nimport androidx.compose.animation.core.tween\n' : ''}import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.hoverable
import androidx.compose.foundation.interaction.MutableInteractionSource
${more ? 'import androidx.compose.foundation.interaction.collectIsFocusedAsState\n' : ''}import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
${material ? 'import androidx.compose.material3.ColorScheme\n' : ''}import androidx.compose.material3.LocalContentColor
${material ? 'import androidx.compose.material3.LocalTextStyle\nimport androidx.compose.material3.MaterialTheme\nimport androidx.compose.material3.darkColorScheme\nimport androidx.compose.material3.lightColorScheme\n' : ''}import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
${more ? 'import androidx.compose.runtime.key\n' : ''}import androidx.compose.runtime.remember
${material ? 'import androidx.compose.runtime.staticCompositionLocalOf\n' : ''}import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
${more ? 'import androidx.compose.ui.draw.drawBehind\n' : ''}${theme.shadows.length ? 'import androidx.compose.ui.draw.dropShadow\n' : ''}import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.LinearGradientShader
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.Shader
import androidx.compose.ui.graphics.ShaderBrush
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.SolidColor
${more ? 'import androidx.compose.ui.graphics.drawOutline\nimport androidx.compose.ui.graphics.drawscope.Stroke\nimport androidx.compose.ui.graphics.drawscope.translate\n' : ''}${material ? 'import androidx.compose.ui.graphics.luminance\n' : ''}${theme.shadows.length ? 'import androidx.compose.ui.graphics.shadow.Shadow\n' : ''}import androidx.compose.ui.semantics.Role
${more ? 'import androidx.compose.ui.semantics.selected as isSelected\nimport androidx.compose.ui.semantics.semantics\n' : ''}import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.DpOffset
import androidx.compose.ui.unit.dp
${material ? 'import java.util.concurrent.ConcurrentHashMap\n' : ''}import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin

class BassPaint(val colors: List<Color>, val angle: Double) {
    val brush: Brush = if (colors.size == 1) SolidColor(colors[0]) else object : ShaderBrush() {
        override fun createShader(size: Size): Shader {
            val x = sin(angle * PI / 180).toFloat()
            val y = -cos(angle * PI / 180).toFloat()
            val half = (abs(size.width * x) + abs(size.height * y)) / 2
            val center = Offset(size.width / 2, size.height / 2)
            return LinearGradientShader(center - Offset(x, y) * half, center + Offset(x, y) * half, colors)
        }
    }
}

class BassValues(
    val background: BassPaint,
    val hover: BassPaint,
    /** Set if hovering turns this surface into another one. */
    val hoverSurface: String? = null,
    val fg: Map<String, Color>,
    val border: Map<String, Color>,
    val actions: Map<String, String>,
    val shadows: Map<String, List<${theme.shadows.length ? 'Shadow' : 'Nothing'}>>,
${more ? '    /** Colour of the focus ring, if this surface has its own. */\n    val outline: Color? = null,\n' : ''})

${values.join('\n')}

${material ? 'private fun Color.share(part: Float) = copy(alpha = alpha * part)\n\nprivate val sources: Map<String, Map<String, (ColorScheme) -> BassValues>>' : 'private val table: Map<String, Map<String, BassValues>>'} = mapOf(
${theme.modeNames.map((mode, m) => `    "${mode}" to ${map(every.map((s, n) => [s, material ? `::v${m}x${n}` : `v${m}x${n}()`]))},`).join('\n')}
)

${more ? `private val stateWords: Map<String, List<String>> = ${map(table.map(([n, t]) => [n, list(t.words)]))}
private val stateNames: Map<String, Map<String, String>> = ${map(table.map(([n, t]) => [n, map(Object.entries(t.names).map(([k, v]) => [k, `"${v}"`]))]))}

/** The look of a surface in these states. The theme says which one wins. */
private fun stated(name: String, active: Set<String>): String {
    val words = stateWords[name] ?: return name
    var set = active
    if ("disabled" in set) set = set - "hover" - "pressed"
    if ("pressed" in set) set = set + "hover"
    return stateNames[name]?.get(words.filter { it in set }.joinToString("-")) ?: name
}

` : ''}/** Name of the surface the content sits on. Set by [BassSurface]. */
val LocalBassSurface = compositionLocalOf<String?> { null }

/** Forces a mode. Without it, "light" and "dark" follow the system. */
val LocalBassMode = compositionLocalOf<String?> { null }

object Bass {
    val modes = listOf(${theme.modeNames.map(m => `"${m}"`).join(', ')})

    /** Whether a mode is dark, e.g. for status bar icons. */
    fun isDark(mode: String) = mode in listOf<String>(${theme.modeNames.filter(m => theme.schemes[m] === 'dark').map(m => `"${m}"`).join(', ')})

${material ? `    @Composable
    @ReadOnlyComposable
    internal fun modeName(mode: String?): String = mode?.takeIf { it in modes } ?: (if (isSystemInDarkTheme()) "dark" else "light").takeIf { it in modes } ?: modes[0]

    internal val table: BassTable
        @Composable @ReadOnlyComposable get() = modeName(LocalBassMode.current).let { mode -> LocalBassTable.current?.takeIf { it.mode == mode } ?: tables.getValue(mode).value }

    /** The colours of a mode for MaterialTheme. [BassTheme] sets them. */
    fun colorScheme(mode: String): ColorScheme = tables.getValue(mode).value.${named ? 'page' : `scheme("${theme.surfaces[0]}")`}

    private val surfaces: Map<String, BassValues> @Composable @ReadOnlyComposable get() = table.values
` : `    private val surfaces: Map<String, BassValues>
        @Composable @ReadOnlyComposable get() {
            val system = if (isSystemInDarkTheme()) "dark" else "light"
            return table[LocalBassMode.current] ?: table[system] ?: table.getValue(modes[0])
        }
`}
    @Composable
    @ReadOnlyComposable
    fun values(surface: String?): BassValues = surfaces.let { it[surface] ?: it.getValue("${theme.surfaces[0]}") }

    /** Values of the current surface. */
    val current: BassValues @Composable @ReadOnlyComposable get() = values(LocalBassSurface.current)

    /** Background colour of the current surface, e.g. for a ring drawn from outside a [BassSurface]. */
    val surfaceBackground: Color @Composable @ReadOnlyComposable get() = current.background.colors[0]
}
${material ? materialParts(theme) : ''}${object('BassFg', 'Text and icon colours on the current surface.', theme.roles.fg.map(r => getter('fg', r)))}${object('BassBorder', 'Border colours on the current surface.', theme.roles.border.map(r => getter('border', r)))}${object('BassFixed', 'Colours that are the same everywhere.', Object.entries(theme.fixed).map(([k, c]) => `    val ${ident(k)} = ${color(c.color)}`))}
@JvmInline
value class BassSurfaceName(val name: String)

object BassSurfaces {
${names.map(n => `    val ${ident(n)} = BassSurfaceName("${n}")`).join('\n')}
}

/** Background and default text colour of a surface, for components that draw it themselves. Put their content into [BassOn]. */
val BassSurfaceName.container: Color @Composable @ReadOnlyComposable get() = Bass.values(resolve(this)).background.colors[0]
val BassSurfaceName.content: Color @Composable @ReadOnlyComposable get() = Bass.values(resolve(this)).fg.getValue("${theme.defaultText}")

@Composable
@ReadOnlyComposable
private fun resolve(surface: BassSurfaceName): String = Bass.current.actions[surface.name] ?: surface.name

/** How far an element is lifted. The surface it sits on decides what its shadow looks like. */
@JvmInline
value class BassShadowName(val name: String)
${object('BassShadows', 'Shadows. Needs Compose 1.9 or later.', theme.shadows.map(n => `    val ${ident(n)} = BassShadowName("${n}")`))}
@Composable
private fun Inside(name: String?, content: @Composable () -> Unit) = CompositionLocalProvider(
    LocalBassSurface provides name,
    LocalContentColor provides Bass.values(name).fg.getValue("${theme.defaultText}"),
) {${material ? `
    val style = LocalTextStyle.current
    MaterialTheme(colorScheme = if (name == null) MaterialTheme.colorScheme else Bass.table.scheme(name)) { CompositionLocalProvider(LocalTextStyle provides style, content = content) }
` : ' content() '}}

/** Tells the content which surface it is on, without drawing one. For components that draw their background themselves, such as Material's Card. */
@Composable
fun BassOn(surface: BassSurfaceName?, content: @Composable () -> Unit) = Inside(if (surface == null) LocalBassSurface.current else resolve(surface), content)

${more ? `/** Fades while [of] stays the same: a change of state is soft, another mode or another surface is not. */
@Composable
private fun faded(color: Color, of: Any, millis: Int): Color = key(of) { animateColorAsState(color, tween(millis), label = "BASS").value }

/** Two dp wide, two dp away. Drawn outside, so the parent must not clip it. */
private fun Modifier.ring(shape: Shape, color: Color) = drawBehind {
    val gap = 3.dp.toPx()
    val outline = shape.createOutline(Size(size.width + gap * 2, size.height + gap * 2), layoutDirection, this)
    translate(-gap, -gap) { drawOutline(outline, color, style = Stroke(2.dp.toPx())) }
}

` : ''}/**
 * Opens a surface: fills the background and makes every BASS colour inside resolve against it.
 * [border] is read inside the surface, so \`border = { BassBorder.x }\` takes the colour that belongs to this surface.
 * ${more ? 'Hover, press, focus and [enabled] change the look by themselves, if the theme has colours for them. Say when it is [selected] or [invalid].\n * For a text field inside, pass the [interaction] source of the field, so that the surface knows about its focus.\n * [fade] is how long a change of state takes, in milliseconds. 0 switches at once. Gradients always do.\n * ' : ''}Without a [surface] it keeps the current one and only reacts to hover and press, e.g. for list rows.
 */
@Composable
fun BassSurface(
    surface: BassSurfaceName? = null,
    modifier: Modifier = Modifier,
    shape: Shape = RectangleShape,
    onClick: (() -> Unit)? = null,
    hoverable: Boolean = onClick != null,
    contentAlignment: Alignment = Alignment.TopStart,
    border: (@Composable () -> Color)? = null,
    borderWidth: Dp = 1.dp,
    role: Role? = Role.Button,
    shadow: BassShadowName? = null,
    enabled: Boolean = true,
${more ? '    selected: Boolean = false,\n    invalid: Boolean = false,\n    interaction: MutableInteractionSource? = null,\n    fade: Int = 150,\n' : ''}    content: @Composable BoxScope.() -> Unit,
) {
    val outer = LocalBassSurface.current
${more ? `    val plain = (if (surface == null) outer else Bass.values(outer).actions[surface.name] ?: surface.name) ?: "${theme.surfaces[0]}"
    val words = if (surface == null) emptyList() else stateWords[plain].orEmpty()
    val own = remember { MutableInteractionSource() }
    val source = interaction ?: own` : '    val name = if (surface == null) outer else Bass.values(outer).actions[surface.name] ?: surface.name\n    val values = Bass.values(name)\n    val source = remember { MutableInteractionSource() }'}
    val hovered by source.collectIsHoveredAsState()
    val pressed by source.collectIsPressedAsState()
${more ? `    val focused by source.collectIsFocusedAsState()
    val name = if (surface == null) plain else stated(plain, buildSet {
        if (hovered) add("hover")
        if (pressed) add("pressed")
        if (focused) add("focus")
        if (selected) add("selected")
        if (invalid) add("invalid")
        if (!enabled) add("disabled")
    })
    val values = Bass.values(name)
    val ring = if (!focused || surface == null) null else values.outline ?: Bass.values(outer).outline ?: Bass.values(outer).fg.getValue("${theme.defaultText}")
` : ''}
    val active = hoverable && enabled && (hovered || pressed)
    val inner = if (active) values.hoverSurface ?: name else name

${more ? `    val base = Bass.values(plain)
    val paint = if (active) values.hover else values.background
    val fill = if (words.isEmpty() || paint.colors.size > 1) paint.brush else SolidColor(faded(paint.colors[0], base, fade))
    val text = Bass.values(inner).fg.getValue("${theme.defaultText}").let { if (words.isEmpty()) it else faded(it, base, fade) }

` : ''}    var box = modifier
${more ? '    if (selected) box = box.semantics { isSelected = true }\n    if (ring != null) box = box.ring(shape, ring)\n' : ''}${theme.shadows.length ? '    if (shadow != null) Bass.values(outer).shadows[shadow.name]?.asReversed()?.forEach { box = box.dropShadow(shape, it) }\n' : ''}    if (onClick != null) box = box.clip(shape)
${more ? '    if (active || surface != null) box = box.background(fill, shape)' : '    if (active) box = box.background(values.hover.brush, shape)\n    else if (surface != null) box = box.background(values.background.brush, shape)'}
    if (onClick != null) box = box.clickable(source, ${more ? 'if ("hover" in words || "pressed" in words) null else ' : ''}LocalIndication.current, enabled = enabled, role = role, onClick = onClick)
    else if (${more ? '(hoverable || "hover" in words)' : 'hoverable'} && enabled) box = box.hoverable(source)

${more ? `    Inside(inner) {
        val line = border?.invoke()?.let { if (words.isEmpty()) it else faded(it, base, fade) }
        CompositionLocalProvider(LocalContentColor provides text) { Box(if (line == null) box else box.border(borderWidth, line, shape), contentAlignment, content = content) }
    }` : '    Inside(inner) { Box(if (border == null) box else box.border(borderWidth, border(), shape), contentAlignment, content = content) }'}
}
` }
}

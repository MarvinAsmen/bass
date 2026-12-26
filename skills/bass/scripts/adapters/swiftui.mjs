// SwiftUI. The environment carries the name of the current surface; styles look their value up when drawn.
import { ThemeError, valueOf, surfaceIn, actionTarget, shadowOn, hasStates, looksOf, STATES } from '../theme.mjs'
import { luminance } from '../color.mjs'

const KEYWORDS = new Set(['default', 'in', 'is', 'as', 'for', 'if', 'else', 'case', 'let', 'var', 'func', 'class', 'struct', 'enum', 'self', 'static', 'return', 'switch', 'where', 'while', 'repeat', 'public', 'private', 'internal', 'extension', 'import', 'init', 'true', 'false', 'nil', 'do', 'try', 'catch', 'throw', 'throws', 'guard', 'defer', 'operator', 'protocol', 'super', 'any', 'break', 'continue'])
const camel = s => s.replace(/-(.)/g, (_, c) => c.toUpperCase())
const ident = s => KEYWORDS.has(camel(s)) ? `\`${camel(s)}\`` : camel(s)
const hex = c => 'c(0x' + [c.r, c.g, c.b, c.a * 255].map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase() + ')'
const dict = entries => entries.length ? `[${entries.map(([k, v]) => `"${k}": ${v}`).join(', ')}]` : '[:]'

/**
 * Themes with states or ring colours get more: every combination of states is a complete surface with a hidden name, and only the name is chosen at runtime.
 * access "public": for a Swift package that other modules import.
 * native: SwiftUI's own .secondary, .tertiary, tint and system colours follow the surface too.
 * live: the app can replace palette colours while it runs, e.g. with the user's own.
 */
export function swiftui(theme, { access, native = false, live = false } = {}) {
  if (access && access !== 'public') throw new ThemeError('SwiftUI: "access" can only be "public"')
  const pub = access ? 'public ' : '', role = names => names.find(r => theme.roles.fg.includes(r))
  const muted = role(['muted', 'secondary']), faint = role(['faint', 'subtle', 'tertiary']), tint = role(['tint', 'accent', 'primary', 'brand']), text = `BassStyle(slot: .fg("${theme.defaultText}"))`
  const levels = [text, ...(native ? [muted, muted && faint].filter(Boolean).map(r => `BassStyle(slot: .fg("${r}"))`) : [])].join(', ')
  const names64 = [], UInt = live ? 'UInt64' : 'UInt32'
  const statics = ['surfaceBackground']
  const unique = name => { if (statics.includes(name)) throw new ThemeError(`SwiftUI: two names both become "${name}"`); statics.push(name); return name }
  const names = [...theme.surfaces, ...theme.actions.map(a => `action-${a}`)]
  if (new Set(names.map(camel)).size < names.length) throw new ThemeError('SwiftUI: two surfaces end up with the same Swift name')
  // Plain number lists with a fixed type, because Swift is slow at type-checking large nested literals.
  // With "live" the upper half says which palette colour it is and how much of it: 0x(share in ‰)(number)(RRGGBBAA).
  const four = n => n.toString(16).padStart(4, '0').toUpperCase()
  const number = (c, refs) => {
    const plain = hex(c).slice(2, -1); if (!live || !refs?.length) return plain
    const chain = refs.filter(r => r.share === refs[0].share).map(r => r.name).join(' '); if (!names64.includes(chain)) names64.push(chain)
    return `0x${four(Math.round(refs[0].share * 1000))}${four(names64.indexOf(chain) + 1)}${plain.slice(2)}`
  }
  const numbers = (colors, refs) => `[${colors.map((c, i) => number(c, refs?.[i])).join(', ')}]`
  const more = hasStates(theme), every = [...theme.surfaces, ...looksOf(theme)], scheme = native || more          // whether surfaces know if they are dark
  const values = theme.modeNames.flatMap((mode, m) => every.map((name, n) => {
    const s = surfaceIn(theme, mode, name), hover = s.hover ?? s.bg, roles = kind => (all => numbers(all.map(v => v.color), all.map(v => v.refs)))(theme.roles[kind].map(r => valueOf(theme, s, kind, r)))
    const layer = l => [l.x, l.y, l.blur, l.spread, number(l.color, l.refs).slice(2)].join(' ')
    const dark = scheme ? `, dark: ${luminance(valueOf(theme, s, 'fg', theme.defaultText).color) > luminance(s.bg.colors[0])}` : ''
    return `    private static ${live ? `func v${m}_${n}(_ live: BassLive?) -> BassValues { BassValues(live: live,` : `let v${m}_${n}: BassValues = BassValues(`}\n        background: ${numbers(s.bg.colors, s.bg.refs)}, angle: ${s.bg.angle ?? 90}, hover: ${numbers(hover.colors, hover.refs)}, hoverAngle: ${hover.angle ?? 90},${hover.surface ? ` hoverSurface: "${hover.surface}",` : ''}\n        fg: ${roles('fg')},\n        border: ${roles('border')},\n        actions: [${theme.actions.map(a => `"${actionTarget(theme, mode, name, a)}"`).join(', ')}],\n        shadows: [${theme.shadows.map(k => `"${shadowOn(s, k).map(layer).join(', ')}"`).join(', ')}]${dark}${s.outline ? `, outline: ${number(s.outline.color, s.outline.refs)}` : ''})${live ? ' }' : ''}`
  }))
  const strings = list => `[${list.map(x => `"${x}"`).join(', ')}]`
  if (new Set(theme.shadows.map(camel)).size < theme.shadows.length) throw new ThemeError('SwiftUI: two shadows end up with the same Swift name')
  const system = scheme => theme.modes[scheme] ? scheme : theme.modeNames[0]
  const launch = scheme => { const c = surfaceIn(theme, system(scheme), theme.surfaces[0]).bg.colors[0], part = v => (v / 255).toFixed(4); return { 'color-space': 'srgb', components: { red: part(c.r), green: part(c.g), blue: part(c.b), alpha: '1.0000' } } }
  const info = { author: 'bass', version: 1 }, json = v => JSON.stringify(v, null, 2) + '\n'
  const style = (name, expr) => `    ${pub}static var ${name}: BassStyle { ${expr} }`
  const table = Object.entries(theme.stateTable)
  const stateParts = `/// States a surface can be in. BASS finds hover, pressed, focus and disabled by itself.
nonisolated ${pub}enum BassState: String, Sendable { case ${STATES.join(', ')} }

nonisolated extension Bass {
    private static let stateWords: [String: [String]] = ${dict(table.map(([n, t]) => [n, strings(t.words)]))}
    private static let stateNames: [String: [String: String]] = ${dict(table.map(([n, t]) => [n, dict(Object.entries(t.names).map(([k, v]) => [k, `"${v}"`]))]))}

    fileprivate static func reacts(_ name: String?, to state: BassState) -> Bool { stateWords[name ?? defaultSurface]?.contains(state.rawValue) ?? false }

    /// The look of a surface in these states. The theme says which one wins.
    fileprivate static func stated(_ name: String?, _ active: Set<BassState>) -> String? {
        let surface = name ?? defaultSurface
        guard !active.isEmpty, let words = stateWords[surface] else { return name }
        var set = active
        if set.contains(.disabled) { set.subtract([.hover, .pressed]) }
        if set.contains(.pressed) { set.insert(.hover) }
        let key = words.filter { word in set.contains { $0.rawValue == word } }.joined(separator: "-")
        return stateNames[surface]?[key] ?? name
    }
}

`
  const liveParts = live ? `
/// The theme with some palette colours replaced. The last few are kept, so that views do not calculate them again.
nonisolated private final class BassLive: @unchecked Sendable {
    private static let names: [[String]] = [${names64.map(c => strings(c.split(' '))).join(', ')}]
    @MainActor private static var known: [BassLive] = []
    private let colors: [String: Color]
    private(set) var table: [String: [String: BassValues]] = [:]

    private init(_ colors: [String: Color]) { self.colors = colors }

    @MainActor static func with(_ colors: [String: Color]) -> BassLive {
        if let found = known.first(where: { $0.colors == colors }) { return found }
        let new = BassLive(colors)
        new.table = Bass.build(new)  // now, because styles may be read on another thread later
        known = [new] + known.prefix(3)
        return new
    }

    func color(_ v: UInt64) -> Color? {
        let number = Int(v >> 32 & 0xFFFF)
        guard number > 0, let color = Self.names[number - 1].lazy.compactMap({ self.colors[$0] }).first else { return nil }
        let share = Double(v >> 48) / 1000
        return share == 1 ? color : color.opacity(share)
    }

    static func isLighter(_ a: Color, than b: Color) -> Bool? {
        guard #available(iOS 17, macOS 14, tvOS 17, watchOS 10, *) else { return nil }
        func light(_ c: Color) -> Float { let r = c.resolve(in: EnvironmentValues()); return r.linearRed * 0.2126 + r.linearGreen * 0.7152 + r.linearBlue * 0.0722 }
        return light(a) > light(b)
    }
}

nonisolated private struct BassLiveKey: EnvironmentKey { static let defaultValue: BassLive? = nil }
` : ''
  return {
    // Colour of the window the system draws while the app starts. It can only follow the system's light or dark setting.
    'Bass.xcassets/Contents.json': json({ info }),
    'Bass.xcassets/BassLaunch.colorset/Contents.json': json({ colors: [{ color: launch('light'), idiom: 'universal' }, { appearances: [{ appearance: 'luminosity', value: 'dark' }], color: launch('dark'), idiom: 'universal' }], info }),
    'Bass.swift': `// Generated by BASS from "${theme.name.replace(/[\r\n]/g, ' ')}". Edit the theme file, not this file.
import SwiftUI

nonisolated ${pub}struct BassPaint: Sendable {
    ${pub}let colors: [Color]
    ${pub}let angle: Double

    /// Pass the size of the filled area for gradients that are not horizontal or vertical, so that they match the web.
    ${pub}func style(size: CGSize = CGSize(width: 1, height: 1)) -> AnyShapeStyle {
        guard colors.count > 1 else { return AnyShapeStyle(colors[0]) }
        let w = max(size.width, 1), h = max(size.height, 1)
        let x = sin(angle * .pi / 180), y = -cos(angle * .pi / 180), half = (abs(w * x) + abs(h * y)) / 2
        // SwiftUI mixes gradients perceptually by default; .device mixes like CSS and Android.
        return AnyShapeStyle(.linearGradient(Gradient(colors: colors).colorSpace(.device), startPoint: UnitPoint(x: 0.5 - x * half / w, y: 0.5 - y * half / h), endPoint: UnitPoint(x: 0.5 + x * half / w, y: 0.5 + y * half / h)))
    }
}

nonisolated ${pub}struct BassShadowLayer: Sendable {
    ${pub}let x, y, blur, spread: CGFloat
    ${pub}let color: Color
}

nonisolated ${pub}final class BassValues: Sendable {
    ${pub}let background: BassPaint
    ${pub}let hover: BassPaint
    /// Set if hovering turns this surface into another one.
    ${pub}let hoverSurface: String?
    ${pub}let fg: [String: Color]
    ${pub}let border: [String: Color]
    ${pub}let actions: [String: String]
${more ? `    /// Colour of the focus ring, if this surface has its own.
    ${pub}let outline: Color?
` : ''}${scheme ? `    /// Whether SwiftUI's own colours must be the ones for a dark background here.
    ${pub}let dark: Bool
` : ''}    ${pub}let shadows: [String: [BassShadowLayer]]

    /// Lists follow the order of the names in \`Bass\`. Colours are 0xRRGGBBAA, shadow layers are "x y blur spread colour".
    @inline(never)
    fileprivate init(${live ? 'live: BassLive?, ' : ''}background: [${UInt}], angle: Double, hover: [${UInt}], hoverAngle: Double, hoverSurface: String? = nil, fg: [${UInt}], border: [${UInt}], actions: [String], shadows: [String]${scheme ? ', dark: Bool' : ''}${more ? `, outline: ${UInt}? = nil` : ''}) {${live ? '\n        let color = { (v: UInt64) -> Color in live?.color(v) ?? Bass.color(UInt32(truncatingIfNeeded: v)) }' : ''}
        func named<V, R>(_ names: [String], _ values: [V], _ convert: (V) -> R) -> [String: R] {
            Dictionary(uniqueKeysWithValues: zip(names, values.map(convert)))
        }
        self.background = BassPaint(colors: background.map(${live ? 'color' : 'Bass.color'}), angle: angle)
        self.hover = BassPaint(colors: hover.map(${live ? 'color' : 'Bass.color'}), angle: hoverAngle)
        self.hoverSurface = hoverSurface
        self.fg = named(Bass.fgRoles, fg, ${live ? 'color' : 'Bass.color'})
        self.border = named(Bass.borderRoles, border, ${live ? 'color' : 'Bass.color'})
        self.actions = named(Bass.actionNames, actions) { $0 }
        self.shadows = named(Bass.shadowNames, shadows) { (layers: String) -> [BassShadowLayer] in
            layers.split(separator: ",").map { layer in
                let parts = layer.split(separator: " ").map(String.init), n = parts.prefix(4).map { CGFloat(Double($0) ?? 0) }
                return BassShadowLayer(x: n[0], y: n[1], blur: n[2], spread: n[3], color: ${live ? 'color' : 'Bass.color'}(${UInt}(parts[4], radix: 16) ?? 0))
            }
        }${more ? `
        self.outline = outline.map(${live ? 'color' : 'Bass.color'})` : ''}${scheme ? (live ? `
        self.dark = live == nil ? dark : BassLive.isLighter(self.fg["${theme.defaultText}"]!, than: self.background.colors[0]) ?? dark` : '\n        self.dark = dark') : ''}
    }
}
${live ? liveParts : ''}
nonisolated ${pub}enum Bass {
    ${pub}static let modes = [${theme.modeNames.map(m => `"${m}"`).join(', ')}]
    ${pub}static let defaultSurface = "${theme.surfaces[0]}"

    ${pub}static let fgRoles: [String] = ${strings(theme.roles.fg)}
    ${pub}static let borderRoles: [String] = ${strings(theme.roles.border)}
    ${pub}static let actionNames: [String] = ${strings(theme.actions.map(a => `action-${a}`))}
    ${pub}static let shadowNames: [String] = ${strings(theme.shadows)}

    fileprivate static func color(_ v: UInt32) -> Color {
        Color(.sRGB, red: Double(v >> 24 & 255) / 255, green: Double(v >> 16 & 255) / 255, blue: Double(v >> 8 & 255) / 255, opacity: Double(v & 255) / 255)
    }
${values.join('\n')}

    ${live ? 'fileprivate static func build(_ live: BassLive?) -> [String: [String: BassValues]] { [' : 'private static let table: [String: [String: BassValues]] = ['}
${theme.modeNames.map((mode, m) => `        "${mode}": ${dict(every.map((s, n) => [s, `v${m}_${n}${live ? '(live)' : ''}`]))}`).join(',\n')}
    ]${live ? ' }\n    private static let table = build(nil)' : ''}

    ${pub}static func mode(_ env: EnvironmentValues) -> String { mode(env.bassMode, env.colorScheme) }

    fileprivate static func mode(_ mode: String?, _ scheme: SwiftUI.ColorScheme) -> String {
        if let mode, table[mode] != nil { return mode }
        let system = scheme == .dark ? "dark" : "light"
        return table[system] != nil ? system : modes[0]
    }

    /// Whether a mode is dark, e.g. for \`.preferredColorScheme\`.
    ${pub}static func isDark(_ mode: String) -> Bool { [${theme.modeNames.filter(m => theme.schemes[m] === 'dark').map(m => `"${m}"`).join(', ')}].contains(mode) }

    ${pub}static func values(_ surface: String?, _ env: EnvironmentValues) -> BassValues { values(surface, mode(env)${live ? ', env.bassLive' : ''}) }

    fileprivate static func values(_ surface: String?, _ mode: String${live ? ', _ live: BassLive?' : ''}) -> BassValues {
        let surfaces = ${live ? '(live?.table ?? table)' : 'table'}[mode]!
        return surfaces[surface ?? defaultSurface] ?? surfaces[defaultSurface]!
    }
}

${more ? stateParts : ''}nonisolated private struct BassSurfaceKey: EnvironmentKey { static let defaultValue: String? = nil }
nonisolated private struct BassModeKey: EnvironmentKey { static let defaultValue: String? = nil }

nonisolated extension EnvironmentValues {
    /// Name of the surface a view sits on. Set by \`.surface(_:)\`.
    ${pub}var bassSurface: String? { get { self[BassSurfaceKey.self] } set { self[BassSurfaceKey.self] = newValue } }
    /// Forces a mode. Without it, "light" and "dark" follow the system.
    ${pub}var bassMode: String? { get { self[BassModeKey.self] } set { self[BassModeKey.self] = newValue } }
${live ? '    fileprivate var bassLive: BassLive? { get { self[BassLiveKey.self] } set { self[BassLiveKey.self] = newValue } }\n' : ''}}

nonisolated ${pub}struct BassSurface: Hashable, Sendable {
    ${pub}let name: String
    /// Background of this surface, for places that only take a style, such as a list row. Tell the content with \`.onSurface(_:)\`.
    ${pub}var container: BassStyle { BassStyle(slot: .container(name)) }
${names.map(n => `    ${pub}static let ${ident(n)} = BassSurface(name: "${n}")`).join('\n')}
}

/// How far an element is lifted. The surface it sits on decides what its shadow looks like.
nonisolated ${pub}struct BassShadow: Hashable, Sendable {
    ${pub}let name: String
${theme.shadows.map(n => `    ${pub}static let ${ident(n)} = BassShadow(name: "${n}")`).join('\n')}
}

nonisolated ${pub}struct BassStyle: ShapeStyle, View {
    enum Slot: Sendable { case fg(String), border(String), background, container(String), fixed(UInt32) }
    let slot: Slot

    ${pub}func resolve(in env: EnvironmentValues) -> AnyShapeStyle {
        let values = Bass.values(env.bassSurface, env)
        switch slot {
        case .fg(let role): return AnyShapeStyle(values.fg[role]!)
        case .border(let role): return AnyShapeStyle(values.border[role]!)
        case .background: return AnyShapeStyle(values.background.colors[0])
        case .container(let name): return Bass.values(values.actions[name] ?? name, env).background.style()
        case .fixed(let v): return AnyShapeStyle(Bass.color(v))
        }
    }
}

nonisolated extension ShapeStyle where Self == BassStyle {
    /// Background of the current surface. Outside a \`.surface\` modifier this is the surrounding one, e.g. for rings.
    ${pub}static var surfaceBackground: BassStyle { BassStyle(slot: .background) }
${[...theme.roles.fg.map(r => style(unique(camel(`fg-${r}`)), `BassStyle(slot: .fg("${r}"))`)),
    ...theme.roles.border.map(r => style(unique(camel(`border-${r}`)), `BassStyle(slot: .border("${r}"))`)),
    ...Object.entries(theme.fixed).map(([k, c]) => style(unique(camel(`fixed-${k}`)), `BassStyle(slot: .fixed(${hex(c.color).slice(2, -1)}))`))].join('\n')}
}

// A view of its own with explicit types: inside the modifier this takes Swift half a minute to compile.
private struct BassShadowView<S: Shape>: View {
    let shape: S
    let layers: [BassShadowLayer]

    var body: some View {
        GeometryReader { area in
            ForEach(Array(layers.indices.reversed()), id: \\.self) { index in
                draw(layers[index], area.size)
            }
        }
    }

    private func draw(_ layer: BassShadowLayer, _ size: CGSize) -> some View {
        let width: CGFloat = max(size.width + layer.spread * 2, 0)
        let height: CGFloat = max(size.height + layer.spread * 2, 0)
        let x: CGFloat = layer.x - layer.spread
        let y: CGFloat = layer.y - layer.spread
        return shape.fill(layer.color).frame(width: width, height: height).blur(radius: layer.blur / 2).offset(x: x, y: y)
    }
}

${more ? `private struct BassRing<S: Shape>: View {
    let shape: S
    let color: Color

    var body: some View {
        Group {
            if let shape = shape as? any InsettableShape { AnyView(ring(shape)) } else { shape.stroke(color, lineWidth: 2).padding(-3) }
        }.allowsHitTesting(false)
    }

    // Growing the shape itself keeps the corners parallel.
    private func ring(_ shape: some InsettableShape) -> some View { shape.inset(by: -4).strokeBorder(color, lineWidth: 2) }
}

` : ''}private struct BassSurfaceModifier<S: Shape>: ViewModifier {
    @Environment(\\.bassSurface) private var outer
    @Environment(\\.bassMode) private var forced
    @Environment(\\.colorScheme) private var scheme
${native ? '    @Environment(\\.symbolRenderingMode) private var symbols\n' : ''}${live ? '    @Environment(\\.bassLive) private var live\n' : ''}${more ? '    @Environment(\\.isEnabled) private var enabled\n' : ''}    @State private var hovering = false
    let surface: BassSurface?          // nil: keep the current surface, only react to hover
    let shape: S
    let hoverable: Bool
    var pressed = false
    var ignoredEdges: Edge.Set = []
    var shadow: BassShadow? = nil
    var draws = true${more ? '\n    var states: Set<BassState> = []\n    var field = false                  // SwiftUI draws the placeholder and the cursor of a text field' : ''}

    func body(content: Self.Content) -> some View {
        let mode = Bass.mode(forced, scheme)
        let around = Bass.values(outer, mode${live ? ', live' : ''})
${more ? `        let plain = surface.map { around.actions[$0.name] ?? $0.name } ?? outer
        let hover = hovering && enabled, press = pressed && enabled
        let active = states.union(hover && (hoverable || Bass.reacts(plain, to: .hover)) ? [.hover] : []).union(press ? [.pressed] : []).union(enabled ? [] : [.disabled])
        let name = draws && surface != nil ? Bass.stated(plain, active) : plain
        let reacts = hoverable && hover || press` : '        let name = surface.map { around.actions[$0.name] ?? $0.name } ?? outer'}
        let values = Bass.values(name, mode${live ? ', live' : ''})
        ${more ? `let ring = !draws || !states.contains(.focus) ? nil : values.outline ?? around.outline ?? around.fg["${theme.defaultText}"]
        ` : ''}let paint = !draws ? nil : ${more ? 'reacts' : 'hovering || pressed'} ? values.hover : surface == nil ? nil : values.background
        let view = content
            .foregroundStyle(${levels})${native ? `${muted ? `
            .symbolRenderingMode(symbols ?? .monochrome)  // with several styles, symbols would be drawn in several colours` : ''}${tint ? `
            .tint(values.fg["${tint}"]!)` : ''}
            .environment(\\.colorScheme, values.dark ? .dark : .light)
            .environment(\\.bassMode, mode)  // the line above is for SwiftUI's own colours, it must not change the mode` : more ? `
            .environment(\\.colorScheme, field ? (values.dark ? .dark : .light) : scheme)
            .environment(\\.bassMode, field ? mode : forced)  // the line above must not change the mode` : ''}
            .background {
                if let paint {
                    GeometryReader { area in shape.fill(paint.style(size: area.size)) }.ignoresSafeArea(edges: ignoredEdges)
                }
            }
            .environment(\\.bassSurface, ${more ? 'reacts' : 'hovering || pressed'} ? values.hoverSurface ?? name : name)${more ? `
            .overlay { if let ring { BassRing(shape: shape, color: ring) } }
            .accessibilityAddTraits(states.contains(.selected) ? .isSelected : [])` : ''}
            .background {
                if let shadow, let layers = around.shadows[shadow.name] {
                    BassShadowView(shape: shape, layers: layers).allowsHitTesting(false)
                }
            }
        #if os(macOS) || os(iOS) || os(visionOS)
        view.onHover { hovering = ${more ? '' : 'hoverable && '}$0 }
        #else
        view
        #endif
    }
}

${more ? `// Watches the focus from outside: SwiftUI does not reliably tell a button style about it.
private struct BassButtonModifier<S: Shape>: ViewModifier {
    @FocusState private var focused: Bool
    let surface: BassSurface
    let shape: S
    let selected: Bool
    let shadow: BassShadow?

    func body(content: Self.Content) -> some View {
        content.focused($focused).buttonStyle(BassButtonStyle(surface: surface, shape: shape, shadow: shadow, states: Set((focused ? [.focus] : []) + (selected ? [.selected] : [])))).focusEffectDisabled()
    }
}

private struct BassFieldModifier<S: Shape>: ViewModifier {
    @FocusState private var focused: Bool
    let surface: BassSurface
    let shape: S
    let invalid: Bool

    func body(content: Self.Content) -> some View {
        content.focused($focused).modifier(BassSurfaceModifier(surface: surface, shape: shape, hoverable: false, states: Set((focused ? [.focus] : []) + (invalid ? [.invalid] : [])), field: true))
    }
}

` : ''}/// A button that is a surface and reacts to press and hover. Without a surface it suits list rows.
${pub}struct BassButtonStyle<S: Shape>: ButtonStyle {
    let surface: BassSurface?
    let shape: S
    var shadow: BassShadow? = nil${more ? '\n    var states: Set<BassState> = []' : ''}

    ${pub}func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .contentShape(shape)
            .modifier(BassSurfaceModifier(surface: surface, shape: shape, hoverable: true, pressed: configuration.isPressed, shadow: shadow${more ? ', states: states' : ''}))
    }
}

extension ButtonStyle {
    ${pub}static func bassSurface<S: Shape>(_ surface: BassSurface?, in shape: S, shadow: BassShadow? = nil${more ? ', selected: Bool = false' : ''}) -> Self where Self == BassButtonStyle<S> {
        BassButtonStyle(surface: surface, shape: shape, shadow: shadow${more ? ', states: selected ? [.selected] : []' : ''})
    }
    ${pub}static func bassSurface(_ surface: BassSurface?) -> Self where Self == BassButtonStyle<Rectangle> {
        BassButtonStyle(surface: surface, shape: Rectangle())
    }
}

extension View {
    /// Opens a surface: fills the background and makes every BASS style inside resolve against it.
    /// Pass \`ignoresSafeArea: .all\` for the outermost surface of a screen or sheet.
    ${pub}func surface<S: Shape>(_ surface: BassSurface, in shape: S = Rectangle(), hoverable: Bool = false, shadow: BassShadow? = nil, ignoresSafeArea edges: Edge.Set = []) -> some View {
        modifier(BassSurfaceModifier(surface: surface, shape: shape, hoverable: hoverable, ignoredEdges: edges, shadow: shadow))
    }
${more ? `    /// Opens a surface in states that only the app knows, such as \`.selected\`. Hover and disabled come by themselves.
    ${pub}func surface<S: Shape>(_ surface: BassSurface, in shape: S = Rectangle(), states: Set<BassState>, shadow: BassShadow? = nil) -> some View {
        modifier(BassSurfaceModifier(surface: surface, shape: shape, hoverable: false, shadow: shadow, states: states))
    }
    /// Makes a button a surface. Hover, press, disabled and the focus ring come by themselves.
    ${pub}func buttonSurface<S: Shape>(_ surface: BassSurface, in shape: S = Rectangle(), selected: Bool = false, shadow: BassShadow? = nil) -> some View {
        modifier(BassButtonModifier(surface: surface, shape: shape, selected: selected, shadow: shadow))
    }
    /// A surface people type into. It knows by itself whether the field inside has the focus.
    ${pub}func fieldSurface<S: Shape>(_ surface: BassSurface, in shape: S = Rectangle(), invalid: Bool = false) -> some View {
        modifier(BassFieldModifier(surface: surface, shape: shape, invalid: invalid))
    }
` : ''}    /// Tells the content which surface it is on without drawing one, if something else draws the background, such as \`.listRowBackground(BassSurface.card.container)\`.
    ${pub}func onSurface(_ surface: BassSurface) -> some View {
        modifier(BassSurfaceModifier(surface: surface, shape: Rectangle(), hoverable: false, draws: false))
    }
${live ? `    /// Replaces palette colours of the theme file everywhere inside, e.g. with the user's own. Leave out what stays as it is.
    ${pub}func bassPalette(_ colors: [String: Color]) -> some View { environment(\\.bassLive, colors.isEmpty ? nil : BassLive.with(colors)) }
` : ''}    /// Hover effect for an element without its own surface, such as a list row.
    ${pub}func hoverable<S: Shape>(in shape: S = Rectangle()) -> some View {
        modifier(BassSurfaceModifier(surface: nil, shape: shape, hoverable: true))
    }
}
`,
  }
}

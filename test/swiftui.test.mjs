import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { normalize } from '../skills/bass/scripts/theme.mjs'
import { swiftui } from '../skills/bass/scripts/adapters/swiftui.mjs'
import { conformance, temp, near } from './helpers.mjs'

const swift = process.platform === 'darwin' && spawnSync('xcrun', ['--find', 'swiftc']).status === 0
const camel = s => s.replace(/-(.)/g, (_, c) => c.toUpperCase())
test('SwiftUI passes the conformance cases', { skip: !swift && 'needs macOS with Xcode' }, () => {
  const dir = temp(), theme = normalize(conformance.theme)
  fs.writeFileSync(path.join(dir, 'Bass.swift'), swiftui(theme)['Bass.swift'] + 'extension View { func pressed(_ s: BassSurface) -> some View { modifier(BassSurfaceModifier(surface: s, shape: Rectangle(), hoverable: true, pressed: true)) } }\n')
  // A square in the text colour on the innermost surface: read the middle (fg) and just outside the square (bg).
  const view = c => `Rectangle().fill(.${camel('fg-' + (c.role ?? 'base-primary'))}).frame(width: 10, height: 10)${[...c.path].reverse().map(s => `.padding(6).surface(.${camel(s)})`).join('')}.environment(\\.colorScheme, .${c.mode})`
  fs.writeFileSync(path.join(dir, 'Main.swift'), `import SwiftUI
struct Content {}  // an app type with this name must not break the generated file
@MainActor func points<V: View>(_ view: V, _ at: [(Int, Int)], all: Bool = false) {
    let image = ImageRenderer(content: view).cgImage!, w = image.width, h = image.height
    let context = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    context.draw(image, in: CGRect(x: 0, y: 0, width: w, height: h))
    let bytes = context.data!.assumingMemoryBound(to: UInt8.self)
    if !all { print(at.map { p in String(bytes[(p.1 * w + p.0) * 4]) }.joined(separator: " ")) } else { print(at.map { p in (0..<3).map { String(bytes[(p.1 * w + p.0) * 4 + $0]) }.joined(separator: ",") }.joined(separator: " ")) }
}
@MainActor func colors<V: View>(_ view: V, _ at: [(Int, Int)]) { points(view, at, all: true) }
@MainActor func read<V: View>(_ view: V) {
    let image = ImageRenderer(content: view).cgImage!, w = image.width, h = image.height
    let context = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    context.draw(image, in: CGRect(x: 0, y: 0, width: w, height: h))
    let bytes = context.data!.assumingMemoryBound(to: UInt8.self)
    print([w / 2, w / 2 + 8].map { x in (0..<3).map { String(bytes[(h / 2 * w + x) * 4 + $0]) }.joined(separator: ",") }.joined(separator: " "))
}
@main struct Main { @MainActor static func main() {
${conformance.cases.map(c => `    read(${view(c)})`).join('\n')}
    read(Rectangle().fill(.surfaceBackground).frame(width: 30, height: 30).surface(.contrastPrimary).environment(\\.bassMode, "dark"))
${conformance.gradients.map(g => `    points(Color.clear.frame(width: ${g.size[0]}, height: ${g.size[1]}).surface(.${camel(g.surface)}).environment(\\.colorScheme, .${g.mode}), [${g.points.map(p => `(${p[0]}, ${p[1]})`)}])`).join('\n')}
    read(Color.clear.frame(width: 30, height: 30).pressed(.${camel(conformance.pressed.surface)}).environment(\\.colorScheme, .${conformance.pressed.mode}))
    read(Rectangle().fill(.fgBasePrimary).frame(width: 10, height: 10).padding(6).pressed(.${camel(conformance.pressedInto.surface)}).environment(\\.colorScheme, .${conformance.pressedInto.mode}))
    _ = Button("x") {}.buttonStyle(.bassSurface(.actionPrimary, in: Capsule()))
    _ = Button("x") {}.buttonStyle(.bassSurface(nil))
    _ = Button("x") {}.buttonStyle(.bassSurface(.actionPrimary, in: Capsule(), shadow: .hard))
    print(Bass.isDark("dark"), Bass.isDark("light"))
${conformance.shadows.map(s => `    colors(Color.clear.frame(width: 80, height: 80).surface(.${camel(s.on)}, shadow: .${camel(s.shadow)}).frame(width: 160, height: 160).surface(.${camel(s.under)}).environment(\\.colorScheme, .${s.mode}), [${s.points.map(p => `(${p[0]}, ${p[1]})`)}])`).join('\n')}
} }
`)
  const built = spawnSync('xcrun', ['swiftc', '-parse-as-library', '-Xfrontend', '-warn-long-function-bodies=3000', '-Xfrontend', '-warn-long-expression-type-checking=3000', '-target', `${process.arch === 'arm64' ? 'arm64' : 'x86_64'}-apple-macos14`, 'Bass.swift', 'Main.swift', '-o', 'run'], { cwd: dir, encoding: 'utf8', timeout: 100000 })
  assert.equal(built.status, 0, built.stderr)
  assert.doesNotMatch(built.stderr, /took \d+ms to type-check/, 'the generated file must compile quickly')
  const ran = spawnSync(path.join(dir, 'run'), { encoding: 'utf8', timeout: 20000 }), lines = ran.stdout.trim().split('\n')
  conformance.cases.forEach((c, i) => assert.equal(lines[i], `${c.fg} ${c.bg}`, c.name))
  assert.equal(lines[conformance.cases.length], '255,255,0 255,255,0', 'bassMode overrides the system mode')
  const rest = lines.slice(conformance.cases.length + 1)
  for (const g of conformance.gradients) { const seen = rest.shift(); seen.split(' ').forEach((v, i) => assert.ok(Math.abs(v - g.points[i][2]) <= 6, `gradient: ${seen}`)) }
  assert.equal(rest.shift(), `${conformance.pressed.bg} ${conformance.pressed.bg}`, 'pressed'); assert.equal(rest.shift(), `${conformance.pressedInto.fg} ${conformance.pressedInto.bg}`, 'pressed into another surface'); assert.equal(rest.shift(), 'true false')
  for (const s of conformance.shadows) { const seen = rest.shift().split(' ').map(p => p.split(',').map(Number)); s.points.forEach((p, i) => assert.ok(near(seen[i], p[2], 8), `${s.name} at ${p[0]},${p[1]}: ${seen[i]} instead of ${p[2]}`)) }
})

test('SwiftUI: other modules, own colours of SwiftUI and colours of the user', { skip: !swift && 'needs macOS with Xcode' }, () => {
  const dir = temp(), hero = on => ({ bg: '{tint}', fg: { text: on, muted: '#00ffff', tint: '#ffff00' } })
  const theme = normalize({ defaultText: 'text', palette: { tint: '#800080', ink: '#000000' }, modes: {
    light: { page: { bg: '#ffffff', fg: { text: '{ink}', muted: '{ink/50%}', tint: '{tint}' } }, hero: hero('#ffffff') },
    dark: { page: { bg: '#000000', fg: { text: '#ffffff', muted: '#808080', tint: '{tint}' } }, hero: hero('#ffffff') } } })
  fs.writeFileSync(path.join(dir, 'Bass.swift'), swiftui(theme, { access: 'public', native: true, live: true })['Bass.swift'])
  fs.writeFileSync(path.join(dir, 'Main.swift'), `import SwiftUI
import Kit
@MainActor func read<V: View>(_ view: V) {
    let image = ImageRenderer(content: view).cgImage!, w = image.width, h = image.height
    let context = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    context.draw(image, in: CGRect(x: 0, y: 0, width: w, height: h))
    let bytes = context.data!.assumingMemoryBound(to: UInt8.self), at = (h / 2 * w + w / 2) * 4
    print((0..<3).map { String(bytes[at + $0]) }.joined(separator: ","))
}
@main struct Main { static func main() {
    func box<S: ShapeStyle>(_ style: S) -> some View { Rectangle().foregroundStyle(style).frame(width: 10, height: 10).padding(5) }
    read(box(.secondary).surface(.hero))
    read(box(.tint).surface(.hero))
    read(box(Color(nsColor: .textBackgroundColor)).surface(.hero))
    read(box(BassStyle.fgMuted).surface(.page).surface(.hero).environment(\\.colorScheme, .dark))
    read(box(BassStyle.fgText).onSurface(.hero).background(BassSurface.page.container))
    read(Color.clear.frame(width: 20, height: 20).surface(.hero).bassPalette(["tint": Color(.sRGB, red: 0, green: 1, blue: 0)]))
    read(box(BassStyle.fgMuted).surface(.page).bassPalette(["ink": Color(.sRGB, red: 1, green: 0, blue: 0)]))
} }
`)
  // New Xcode projects put everything on the main actor. The file must also work there.
  const flags = ['-swift-version', '6', '-default-isolation', 'MainActor', '-target', `${process.arch === 'arm64' ? 'arm64' : 'x86_64'}-apple-macos14`]
  const kit = spawnSync('xcrun', ['swiftc', ...flags, '-parse-as-library', '-emit-library', '-static', '-emit-module', '-module-name', 'Kit', 'Bass.swift', '-o', 'libKit.a'], { cwd: dir, encoding: 'utf8', timeout: 100000 })
  assert.equal(kit.status, 0, kit.stderr)
  const built = spawnSync('xcrun', ['swiftc', ...flags, '-parse-as-library', '-I', '.', '-L', '.', '-lKit', 'Main.swift', '-o', 'run'], { cwd: dir, encoding: 'utf8', timeout: 100000 })
  assert.equal(built.status, 0, built.stderr)
  const seen = spawnSync(path.join(dir, 'run'), { encoding: 'utf8', timeout: 20000 }).stdout.trim().split('\n').map(l => l.split(',').map(Number))
  const expected = { '.secondary is the role "muted"': [0, 255, 255], 'tint is the role "tint"': [255, 255, 0], 'system colours are the dark ones on a dark surface': [30, 30, 30], 'the mode stays the same inside': [128, 128, 128],
    'onSurface sets the text, container the background': [255, 255, 255], 'the user replaces a palette colour': [0, 255, 0], 'also where only a part of it is used': [255, 128, 128] }
  Object.entries(expected).forEach(([name, rgb], i) => assert.ok(near(seen[i], rgb, 4), `${name}: ${seen[i]}`))
})

test('SwiftUI passes the conformance cases for states', { skip: !swift && 'needs macOS with Xcode' }, () => {
  const dir = temp(), { theme: json, cases } = conformance.states
  // Without a mouse and a keyboard, the states are handed to the modifier directly. Next to it: every public way to use them must compile.
  const add = 'extension View { func inStates(_ s: BassSurface, _ states: Set<BassState>, pressed: Bool) -> some View { modifier(BassSurfaceModifier(surface: s, shape: Rectangle(), hoverable: false, pressed: pressed, states: states)) } }\n'
  const box = c => {
    const inner = c.active.filter(a => !['disabled', 'pressed'].includes(a))
    return `HStack(spacing: 0) { Rectangle().fill(.fgText).frame(width: 10, height: 10); Rectangle().fill(.borderLine).frame(width: 10, height: 10) }.padding(10).inStates(.${camel(c.path.at(-1))}, [${inner.map(a => `.${a}`).join(', ')}], pressed: ${c.active.includes('pressed')}).disabled(${c.active.includes('disabled')}).padding(10)${c.path.slice(0, -1).reverse().map(s => `.surface(.${camel(s)})`).join('')}.environment(\\.colorScheme, .${c.mode})`
  }
  for (const [name, options] of Object.entries({ plain: {}, 'native and live': { native: true, live: true } })) {
    fs.writeFileSync(path.join(dir, 'Bass.swift'), swiftui(normalize(json), options)['Bass.swift'] + add)
    fs.writeFileSync(path.join(dir, 'Main.swift'), `import SwiftUI
@MainActor func read<V: View>(_ view: V) {
    let image = ImageRenderer(content: view).cgImage!, w = image.width, h = image.height
    let context = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    context.draw(image, in: CGRect(x: 0, y: 0, width: w, height: h))
    let bytes = context.data!.assumingMemoryBound(to: UInt8.self)
    print([14, 24, 34, 7].map { x in (0..<3).map { String(bytes[(h / 2 * w + x) * 4 + $0]) }.joined(separator: ",") }.joined(separator: " "))
}
struct Uses: View {
    @State private var text = ""
    var body: some View {
        Button("x") {}.buttonSurface(.actionMain, in: Capsule())
        Button("x") {}.buttonSurface(.actionChip, selected: true)
        Button("x") {}.buttonStyle(.bassSurface(.actionChip, in: Capsule(), selected: true))
        TextField("x", text: $text).fieldSurface(.actionField, in: RoundedRectangle(cornerRadius: 8), invalid: text.isEmpty)
        Text("x").surface(.chip, states: [.selected])
    }
}
@main struct Main { @MainActor static func main() {
${cases.map(c => `    read(${box(c)})`).join('\n')}
} }
`)
    const built = spawnSync('xcrun', ['swiftc', '-parse-as-library', '-target', `${process.arch === 'arm64' ? 'arm64' : 'x86_64'}-apple-macos14`, 'Bass.swift', 'Main.swift', '-o', 'run'], { cwd: dir, encoding: 'utf8', timeout: 100000 })
    assert.equal(built.status, 0, built.stderr)
    const lines = spawnSync(path.join(dir, 'run'), { encoding: 'utf8', timeout: 20000 }).stdout.trim().split('\n')
    cases.forEach((c, i) => { const [bg, fg, line, ring] = lines[i].split(' '); assert.deepEqual([bg, fg, line], [c.bg, c.fg, c.line].map(String), `${name}: ${c.name}`); if (c.ring) assert.equal(ring, String(c.ring), `${name}, ring: ${c.name}`) })
  }
})

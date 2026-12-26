// Builds a small app, runs it on a connected Android device or emulator and compares real pixels with the conformance cases.
// Usage: npm run test:android        Needs ANDROID_HOME, a JDK 17+ and Gradle 9.4+ (PATH or GRADLE).
//        npm run test:android -- --build-only
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { normalize } from '../skills/bass/scripts/theme.mjs'
import { compose, androidResources } from '../skills/bass/scripts/adapters/compose.mjs'
import { fromMaterial } from '../skills/bass/scripts/material.mjs'
import { conformance, temp, near } from './helpers.mjs'

const sdk = process.env.ANDROID_HOME ?? path.join(os.homedir(), 'Library/Android/sdk'), adb = path.join(sdk, 'platform-tools/adb')
const camel = s => s.replace(/-(.)/g, (_, c) => c.toUpperCase())
const run = (cmd, args, options) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', ...options })
  if (r.status !== 0) { console.error(r.error?.message ?? (r.stdout + r.stderr).slice(-4000)); process.exit(1) }
  return r.stdout
}
const dir = process.env.BASS_ANDROID_DIR ?? temp(), code = path.join(dir, 'src/main/kotlin')
fs.cpSync(new URL('android', import.meta.url), dir, { recursive: true }); fs.mkdirSync(code, { recursive: true })

// The default theme is compiled too, as a check for a realistic size.
const starter = JSON.parse(fs.readFileSync(new URL('../skills/bass/themes/default.json', import.meta.url), 'utf8'))
fs.writeFileSync(path.join(code, 'Starter.kt'), compose(normalize(starter), { package: 'bass.starter' })['Bass.kt'])
// With Material: once a theme with its own names, once one taken from a Material project.
fs.writeFileSync(path.join(code, 'Material.kt'), compose(normalize(starter), { package: 'bass.material', material: true })['Bass.kt'])
const project = path.join(temp(), 'theme'); fs.mkdirSync(project); fs.writeFileSync(path.join(project, 'Theme.kt'), 'package app\nval Light = lightColorScheme(primary = Color(0xFF8B418F))\nval Dark = darkColorScheme(primary = Color(0xFFFFA9FE))')
fs.writeFileSync(path.join(code, 'Taken.kt'), compose(normalize(fromMaterial(project, path.join(project, 'bass.theme.json')).theme), { package: 'bass.taken', material: true })['Bass.kt'])
// States, once plain and once with Material.
const states = conformance.states.cases
for (const [name, material] of [['states', false], ['statesmaterial', true]]) fs.writeFileSync(path.join(code, `${name}.kt`), compose(normalize(conformance.states.theme), { package: `bass.${name}`, material })['Bass.kt'])
const theme = structuredClone(conformance.theme)
fs.writeFileSync(path.join(code, 'Bass.kt'), compose(normalize(theme))['Bass.kt'])

const { cases, gradients, shadows } = conformance
for (const [name, xml] of Object.entries(androidResources(normalize(theme)))) { const to = path.join(dir, 'src/main/res', name); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, xml) }
const inner = c => [...c.path].reverse().reduce((content, s) => `BassSurface(BassSurfaces.${camel(s)}, Modifier.fillMaxSize()) { ${content} }`,
  `Marker(BassFg.${camel(c.role ?? 'base-primary')})`)
/** Interactions stand in for the mouse and the keyboard. */
const stated = (c, pkg) => { const n = s => `bass.${pkg}.BassSurfaces.${camel(s)}`, on = a => c.active.includes(a)
  const active = `bass.${pkg}.BassSurface(${n(c.path.at(-1))}, Modifier.padding(6.dp).fillMaxSize(), selected = ${on('selected')}, invalid = ${on('invalid')}, enabled = ${!on('disabled')}, interaction = acting(${['hover', 'pressed', 'focus'].map(on)})) { Marker(bass.${pkg}.BassBorder.line) }`
  return `CompositionLocalProvider(bass.${pkg}.LocalBassMode provides "${c.mode}") { ${c.path.slice(0, -1).reverse().reduce((content, s) => `bass.${pkg}.BassSurface(${n(s)}, Modifier.fillMaxSize()) { ${content} }`, active)} }` }
fs.writeFileSync(path.join(code, 'MainActivity.kt'), `package bass.test

import android.graphics.Bitmap
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.PixelCopy
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.interaction.*
import androidx.compose.foundation.layout.*
import androidx.compose.material3.LocalContentColor
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.unit.dp
import bass.*

/** Left half: the role. Right half: text colour a plain Text would get. Around it: the surface. */
@Composable
fun BoxScope.Marker(color: Color) {
    Row(Modifier.align(Alignment.Center).size(16.dp, 10.dp)) {
        Box(Modifier.weight(1f).fillMaxHeight().background(color))
        Box(Modifier.weight(1f).fillMaxHeight().background(LocalContentColor.current))
    }
}

@Composable
fun acting(hover: Boolean, pressed: Boolean, focus: Boolean): MutableInteractionSource {
    val source = remember { MutableInteractionSource() }
    LaunchedEffect(source) {
        kotlinx.coroutines.delay(300)          // until the surface listens
        if (hover) source.emit(HoverInteraction.Enter())
        if (pressed) source.emit(PressInteraction.Press(Offset.Zero))
        if (focus) source.emit(FocusInteraction.Focus())
    }
    return source
}

class MainActivity : ComponentActivity() {
    private val bounds = mutableMapOf<Int, Rect>()

    @Composable
    private fun Case(index: Int, mode: String, width: Int = 60, height: Int = 30, content: @Composable () -> Unit) = CompositionLocalProvider(LocalBassMode provides mode) {
        Box(Modifier.size(width.dp, height.dp).onGloballyPositioned { bounds[index] = it.boundsInWindow() }) { content() }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { FlowRow(Modifier.padding(top = 30.dp)) {
${cases.map((c, i) => `            Case(${i}, "${c.mode}") { ${inner(c)} }`).join('\n')}
${gradients.map((g, i) => `            Case(${100 + i}, "${g.mode}", ${g.size}) { BassSurface(BassSurfaces.${camel(g.surface)}, Modifier.fillMaxSize()) { } }`).join('\n')}
${shadows.map((s, i) => `            Case(${200 + i}, "${s.mode}", 160, 160) { BassSurface(BassSurfaces.${camel(s.under)}, Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { BassSurface(BassSurfaces.${camel(s.on)}, Modifier.size(80.dp), shadow = BassShadows.${camel(s.shadow)}) { } } }`).join('\n')}
${['states', 'statesmaterial'].flatMap((pkg, p) => states.map((c, i) => `            Case(${300 + p * 50 + i}, "${c.mode}", 44, 30) { ${stated(c, pkg)} }`)).join('\n')}
        } }
        window.decorView.postDelayed(::read, 2500)
    }

    private fun read() {
        val view = window.decorView
        val bitmap = Bitmap.createBitmap(view.width, view.height, Bitmap.Config.ARGB_8888)
        PixelCopy.request(window, bitmap, { result ->
            val dp = resources.displayMetrics.density
            for ((i, b) in bounds.toSortedMap().headMap(100)) {
                fun at(x: Float) = bitmap.getPixel(x.toInt(), b.center.y.toInt()).let { "\${it shr 16 and 255},\${it shr 8 and 255},\${it and 255}" }
                Log.i("BASS", "$i \${at(b.center.x - 4 * dp)} \${at(b.center.x + 4 * dp)} \${at(b.left + 4 * dp)} \${at(b.right - 4 * dp)}")
            }
${gradients.map((g, i) => `            bounds[${100 + i}]!!.let { b -> Log.i("BASS", "gradient${i} " + listOf(${g.points.map(p => `${p[0]} to ${p[1]}`)}).joinToString(" ") { (x, y) -> "\${bitmap.getPixel((b.left + x * dp).toInt(), (b.top + y * dp).toInt()) shr 16 and 255}" }) }`).join('\n')}
${shadows.map((s, i) => `            bounds[${200 + i}]!!.let { b -> Log.i("BASS", "shadow${i} " + listOf(${s.points.map(p => `${p[0]} to ${p[1]}`)}).joinToString(" ") { (x, y) -> bitmap.getPixel((b.left + (x + .5f) * dp).toInt(), (b.top + (y + .5f) * dp).toInt()).let { "\${it shr 16 and 255},\${it shr 8 and 255},\${it and 255}" } }) }`).join('\n')}
            for ((i, b) in bounds.toSortedMap().tailMap(300)) {
                fun at(x: Float) = bitmap.getPixel(x.toInt(), b.center.y.toInt()).let { "\${it shr 16 and 255},\${it shr 8 and 255},\${it and 255}" }
                Log.i("BASS", "state$i \${at(b.left + 12 * dp)} \${at(b.center.x + 4 * dp)} \${at(b.center.x - 4 * dp)} \${at(b.left + 3 * dp)}")
            }
            Log.i("BASS", "done $result")
        }, Handler(Looper.getMainLooper()))
    }
}
`)
console.log(`Building in ${dir}`)
run(process.env.GRADLE ?? 'gradle', ['assembleDebug', '--console=plain', '-q'], { cwd: dir, env: { ...process.env, ANDROID_HOME: sdk } })
console.log('Built')
if (process.argv.includes('--build-only')) process.exit(0)

const apk = path.join(dir, 'build/outputs/apk/debug', fs.readdirSync(path.join(dir, 'build/outputs/apk/debug')).find(f => f.endsWith('.apk')))
run(adb, ['install', '-r', apk]); run(adb, ['logcat', '-c']); run(adb, ['shell', 'am', 'start', '-W', '-n', 'bass.test/.MainActivity'])
let log = ''
for (let i = 0; i < 30 && !log.includes('done'); i++) { spawnSync('sleep', ['1']); log = run(adb, ['logcat', '-d', '-v', 'raw', '-s', 'BASS:I']) }
run(adb, ['uninstall', 'bass.test'])
let failed = 0
cases.forEach((c, i) => {
  const seen = log.match(new RegExp(`^${i} (\\S+) (\\S+) (\\S+) (\\S+)$`, 'm'))?.slice(1).map(s => s.split(',').map(Number))
  const plain = c.role ? null : c.fg          // without a role, a plain Text must get the same colour
  const ok = seen && `${seen[0]}` === `${c.fg}` && (!plain || `${seen[1]}` === `${plain}`) && `${seen[2]}` === `${c.bg}`
  if (!ok) failed++
  console.log(`${ok ? 'ok    ' : 'FAILED'} ${c.name}${ok ? '' : `: ${JSON.stringify(seen)}`}`)
})
gradients.forEach((g, i) => {
  const seen = log.match(new RegExp(`^gradient${i} (.*)$`, 'm'))?.[1].split(' ').map(Number), ok = seen && seen.every((v, n) => Math.abs(v - g.points[n][2]) <= 6)
  if (!ok) failed++
  console.log(`${ok ? 'ok    ' : 'FAILED'} gradient on ${g.surface}: ${seen}`)
})
shadows.forEach((s, i) => {
  const seen = log.match(new RegExp(`^shadow${i} (.*)$`, 'm'))?.[1].split(' ').map(p => p.split(',').map(Number)), ok = seen && s.points.every((p, n) => near(seen[n], p[2], 8))
  if (!ok) failed++
  console.log(`${ok ? 'ok    ' : 'FAILED'} shadow, ${s.name}: ${seen?.join(' | ')}`)
})
for (const [p, pkg] of ['states', 'states with Material'].entries()) states.forEach((c, i) => {
  const seen = log.match(new RegExp(`^state${300 + p * 50 + i} (.*)$`, 'm'))?.[1].split(' '), want = [c.bg, c.fg, c.line, ...c.ring ? [c.ring] : []].map(String), ok = seen && want.every((v, n) => v === seen[n])
  if (!ok) failed++
  console.log(`${ok ? 'ok    ' : 'FAILED'} ${pkg}, ${c.name}${ok ? '' : `: ${seen} instead of ${want}`}`)
})
console.log(failed ? `${failed} failed` : `All ${cases.length + gradients.length + shadows.length + states.length * 2} cases pass`); process.exit(failed ? 1 : 0)

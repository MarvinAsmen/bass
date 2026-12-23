import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'

export const conformance = JSON.parse(fs.readFileSync(new URL('../skills/bass/conformance.json', import.meta.url), 'utf8'))
export const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'bass-'))
export const chrome = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => p && fs.existsSync(p))

/** Opens a page and returns the JSON it writes into <pre id="out">. Chrome may not exit by itself, so stop it once the page is there. */
export function inBrowser(html, dir) {
  const file = path.join(dir, 'page.html'); fs.writeFileSync(file, html)
  return new Promise((resolve, reject) => {
    const p = spawn(chrome, ['--headless=new', '--no-first-run', `--user-data-dir=${path.join(dir, 'profile')}`, '--dump-dom', `file://${file}`], { stdio: ['ignore', 'pipe', 'ignore'] })
    let out = ''
    const timer = setTimeout(() => { p.kill(); reject(new Error('Chrome did not answer in 25 s')) }, 25000)
    p.stdout.on('data', d => {
      out += d; const m = out.match(/<pre id="out">([\s\S]*?)<\/pre>/)
      if (m && out.includes('</html>')) { clearTimeout(timer); p.kill(); resolve(JSON.parse(m[1].replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&'))) }
    })
    p.on('error', reject)
  })
}

/** Takes a screenshot and returns (x, y) => [r, g, b]. */
export async function pixels(html, dir, width, height) {
  const file = path.join(dir, 'shot.html'), png = path.join(dir, 'shot.png'); fs.writeFileSync(file, html)
  const p = spawn(chrome, ['--headless=new', '--no-first-run', '--hide-scrollbars', '--force-device-scale-factor=1', '--force-color-profile=srgb', `--window-size=${width},${height}`, `--user-data-dir=${path.join(dir, 'shot-profile')}`, `--screenshot=${png}`, `file://${file}`], { stdio: 'ignore' })
  const complete = () => fs.existsSync(png) && fs.readFileSync(png).subarray(-8, -4).toString() === 'IEND'
  for (let i = 0; i < 250 && !complete(); i++) await new Promise(r => setTimeout(r, 100))
  p.kill(); if (!complete()) throw new Error('Chrome took no screenshot in 25 s')
  const data = fs.readFileSync(png), parts = []; let w, channels
  for (let i = 8; i < data.length; i += data.readUInt32BE(i) + 12) {
    const type = data.toString('latin1', i + 4, i + 8)
    if (type === 'IHDR') { w = data.readUInt32BE(i + 8); channels = data[i + 17] === 6 ? 4 : 3 } else if (type === 'IDAT') parts.push(data.subarray(i + 8, i + 8 + data.readUInt32BE(i)))
  }
  const raw = zlib.inflateSync(Buffer.concat(parts)), row = w * channels, out = Buffer.alloc(raw.length)
  for (let y = 0; y * (row + 1) < raw.length; y++) for (let x = 0; x < row; x++) {
    const a = x >= channels ? out[y * row + x - channels] : 0, b = y ? out[(y - 1) * row + x] : 0, c = y && x >= channels ? out[(y - 1) * row + x - channels] : 0
    const q = a + b - c, [da, db, dc] = [a, b, c].map(v => Math.abs(q - v)), paeth = da <= db && da <= dc ? a : db <= dc ? b : c
    out[y * row + x] = raw[y * (row + 1) + 1 + x] + [0, a, b, (a + b) >> 1, paeth][raw[y * (row + 1)]]
  }
  return (x, y) => [...out.subarray(y * row + x * channels, y * row + x * channels + 3)]
}
/** True if every channel is within the tolerance. */
export const near = (a, b, tolerance) => a?.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tolerance)

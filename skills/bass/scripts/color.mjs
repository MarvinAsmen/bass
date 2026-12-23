// Colour parsing and WCAG contrast. Colours are { r, g, b, a } with r/g/b 0-255 and a 0-1.
const NAMED = { black: '#000', white: '#fff', red: '#f00', green: '#008000', blue: '#00f', yellow: '#ff0', orange: '#ffa500', purple: '#800080', pink: '#ffc0cb', gray: '#808080', grey: '#808080', cyan: '#0ff', magenta: '#f0f', transparent: '#0000' }

const number = (s, percentOf = 1) => s.endsWith('%') ? parseFloat(s) / 100 * percentOf : parseFloat(s)

function fromOklch([L, C, H, a = '1']) {
  const l = number(L), c = number(C, .4), h = parseFloat(H) * Math.PI / 180, A = c * Math.cos(h), B = c * Math.sin(h)
  const [x, y, z] = [l + .3963377774 * A + .2158037573 * B, l - .1055613458 * A - .0638541728 * B, l - .0894841775 * A - 1.291485548 * B].map(v => v ** 3)
  const channel = v => Math.min(255, Math.max(0, 255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055)))
  return { r: channel(4.0767416621 * x - 3.3077115913 * y + .2309699292 * z), g: channel(-1.2684380046 * x + 2.6097574011 * y - .3413193965 * z), b: channel(-.0041960863 * x - .7034186147 * y + 1.707614701 * z), a: number(a) }
}

/** Returns the colour, or null if the text is not a supported colour. */
export function parse(text) {
  const s = (Object.hasOwn(NAMED, text.trim().toLowerCase()) ? NAMED[text.trim().toLowerCase()] : text).trim().toLowerCase()
  const hex = s.match(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/)?.[1]
  if (hex) {
    const full = hex.length < 5 ? [...hex].map(c => c + c).join('') : hex
    const [r, g, b, a = 255] = full.match(/../g).map(p => parseInt(p, 16))
    return { r, g, b, a: a / 255 }
  }
  const fn = s.match(/^(rgba?|hsla?|oklch)\(([^()]+)\)$/)
  if (!fn) return null
  const parts = fn[2].split(/[\s,/]+/).filter(Boolean)
  if (parts.length < 3 || parts.length > 4 || parts.some(p => !/^-?[\d.]+(%|deg)?$/.test(p) || Number.isNaN(parseFloat(p)))) return null
  if (fn[1] === 'oklch') return fromOklch(parts)
  if (fn[1].startsWith('hsl')) {
    const h = ((parseFloat(parts[0]) % 360) + 360) % 360, [S, l] = parts.slice(1, 3).map(p => parseFloat(p) / 100), spread = S * Math.min(l, 1 - l)
    const channel = n => { const k = (n + h / 30) % 12; return 255 * (l - spread * Math.max(-1, Math.min(k - 3, 9 - k, 1))) }
    return { r: channel(0), g: channel(8), b: channel(4), a: number(parts[3] ?? '1') }
  }
  const [r, g, b] = parts.map(p => number(p, 255))
  return { r, g, b, a: number(parts[3] ?? '1') }
}

export const over = (top, bottom) => ({ r: bottom.r + (top.r - bottom.r) * top.a, g: bottom.g + (top.g - bottom.g) * top.a, b: bottom.b + (top.b - bottom.b) * top.a, a: 1 })
export const mix = (a, b, t) => ({ r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t, a: 1 })
export const BLACK = { r: 0, g: 0, b: 0, a: 1 }, WHITE = { r: 255, g: 255, b: 255, a: 1 }

export const luminance = c => {
  const [r, g, b] = [c.r, c.g, c.b].map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
  return .2126 * r + .7152 * g + .0722 * b
}
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + .05) / (lo + .05)
}
/** What a background can look like: every gradient stop, and translucent colours over both white and black. */
export const appearances = colors => colors.flatMap(c => c.a === 1 ? [c] : [over(c, WHITE), over(c, BLACK)])
/** Lowest contrast of a foreground on any appearance of a background. */
export const worstContrast = (fg, bg) => Math.min(...appearances(bg).map(b => contrast(over(fg, b), b)))

export function toHex(c) {
  const h = v => Math.round(v).toString(16).padStart(2, '0')
  return '#' + h(c.r) + h(c.g) + h(c.b) + (c.a < 1 ? h(c.a * 255) : '')
}

// Simulation of colour vision deficiencies: Machado, Oliveira and Fernandes 2009, full severity, applied to linear RGB.
const DEFICIENCY = {
  protanopia: [[.152286, 1.052583, -.204868], [.114503, .786281, .099216], [-.003882, -.048116, 1.051998]],
  deuteranopia: [[.367322, .860646, -.227968], [.280085, .672501, .047413], [-.01182, .04294, .968881]],
  tritanopia: [[1.255528, -.076749, -.178779], [-.078411, .930809, .147602], [.004733, .691367, .3039]],
}
function oklab(c, deficiency) {
  let v = [c.r, c.g, c.b].map(x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)
  if (deficiency) v = DEFICIENCY[deficiency].map(m => Math.min(1, Math.max(0, m[0] * v[0] + m[1] * v[1] + m[2] * v[2])))
  const [r, g, b] = v
  const [l, m, s] = [.4122214708 * r + .5363325363 * g + .0514459929 * b, .2119034982 * r + .6806995451 * g + .1073969566 * b, .0883024619 * r + .2817188376 * g + .6299787005 * b].map(Math.cbrt)
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]
}
/** Perceived difference (OKLab distance x 100), optionally as seen with a deficiency. Below about 8 colours are easy to confuse. */
export function difference(a, b, deficiency) {
  const x = oklab(a, deficiency), y = oklab(b, deficiency)
  return 100 * Math.hypot(...x.map((v, i) => v - y[i]))
}

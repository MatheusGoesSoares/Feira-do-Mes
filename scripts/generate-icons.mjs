/**
 * Gera os ícones PNG do PWA sem nenhuma dependência externa.
 *
 * - Renderiza o desenho com SDF (signed distance fields), o que dá antialiasing
 *   limpo em qualquer tamanho.
 * - Codifica o PNG na mão (zlib do próprio Node + CRC32).
 *
 * Uso:  npm run icons
 */
import zlib from 'node:zlib'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const OUT_DIR = path.join(__dirname, '..', 'public', 'icons')

/* ------------------------------------------------------------------ *
 * PNG encoder
 * ------------------------------------------------------------------ */

const CRC_TABLE = (() => {
  const table = new Int32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c
  }
  return table
})()

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const typeBuf = Buffer.from(type, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([len, typeBuf, data, crc])
}

/** rgba: Uint8Array de width*height*4 */
function encodePNG(width, height, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // color type RGBA
  ihdr[10] = 0 // compression
  ihdr[11] = 0 // filter
  ihdr[12] = 0 // interlace

  // scanlines com filtro 0
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0
    Buffer.from(rgba.buffer, rgba.byteOffset + y * stride, stride).copy(
      raw,
      y * (stride + 1) + 1
    )
  }

  const idat = zlib.deflateSync(raw, { level: 9 })

  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

/* ------------------------------------------------------------------ *
 * SDF helpers (unidades normalizadas: 1.0 = largura do ícone)
 * ------------------------------------------------------------------ */

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const len = (x, y) => Math.sqrt(x * x + y * y)

/** Retângulo com cantos arredondados centrado em (cx, cy). */
function sdRoundRect(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - (hw - r)
  const qy = Math.abs(py - cy) - (hh - r)
  return len(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
}

/** Polígono convexo ou côncavo (algoritmo clássico de sdPolygon). */
function sdPolygon(px, py, verts) {
  const n = verts.length
  let d = (px - verts[0][0]) ** 2 + (py - verts[0][1]) ** 2
  let s = 1
  for (let i = 0, j = n - 1; i < n; j = i, i++) {
    const [vix, viy] = verts[i]
    const [vjx, vjy] = verts[j]
    const ex = vjx - vix
    const ey = vjy - viy
    const wx = px - vix
    const wy = py - viy
    const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1)
    const bx = wx - ex * t
    const by = wy - ey * t
    d = Math.min(d, bx * bx + by * by)
    const c1 = py >= viy
    const c2 = py < vjy
    const c3 = ex * wy > ey * wx
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s
  }
  return s * Math.sqrt(d)
}

/** Meia-rosca (alça da cesta): anel cortado por um semiplano. */
function sdHalfRing(px, py, cx, cy, radius, thickness) {
  const dx = px - cx
  const dy = py - cy
  const ring = Math.abs(len(dx, dy) - radius) - thickness / 2
  return Math.max(ring, dy) // mantém só a metade de cima
}

const opUnion = (a, b) => Math.min(a, b)
const opSubtract = (a, b) => Math.max(a, -b) // a menos b

/* ------------------------------------------------------------------ *
 * O desenho: uma cesta de compras
 * ------------------------------------------------------------------ */

const BRAND_TOP = [16, 185, 129] // #10b981
const BRAND_BOTTOM = [4, 120, 87] // #047857

/**
 * @param {number} px coordenada normalizada (-0.5 .. 0.5)
 * @param {number} py idem
 * @param {number} g  escala do glifo
 */
function basketDistance(px, py, g) {
  const x = px / g
  const y = (py - 0.014 * g) / g

  const body = sdPolygon(x, y, [
    [-0.215, -0.045],
    [0.215, -0.045],
    [0.146, 0.202],
    [-0.146, 0.202],
  ])
  const bodyRounded = body - 0.016

  const rim = sdRoundRect(x, y, 0, -0.072, 0.247, 0.034, 0.03)
  const handle = sdHalfRing(x, y, 0, -0.086, 0.126, 0.04)

  let d = opUnion(opUnion(bodyRounded, rim), handle)

  // três frestas verticais dentro da cesta
  const slot = (ox) => sdRoundRect(x, y, ox, 0.082, 0.018, 0.058, 0.017)
  const slots = opUnion(opUnion(slot(-0.084), slot(0)), slot(0.084))
  d = opSubtract(d, slots)

  return d * g
}

/**
 * @param {object} opts
 * @param {number} opts.size
 * @param {number} [opts.cornerRadius] fração da largura (0 = quadrado cheio)
 * @param {number} [opts.glyphScale]
 * @param {number} [opts.width] para imagens não quadradas (splash)
 * @param {number} [opts.height]
 */
function render({ size, cornerRadius = 0, glyphScale = 1, width, height }) {
  const W = width ?? size
  const H = height ?? size
  const S = Math.min(W, H)
  const out = new Uint8Array(W * H * 4)

  for (let yi = 0; yi < H; yi++) {
    for (let xi = 0; xi < W; xi++) {
      // coordenadas normalizadas pela menor dimensão
      const nx = (xi + 0.5 - W / 2) / S
      const ny = (yi + 0.5 - H / 2) / S

      // fundo
      let bgCov = 1
      if (cornerRadius > 0) {
        const dBg = sdRoundRect(nx, ny, 0, 0, 0.5, 0.5, cornerRadius)
        bgCov = clamp(0.5 - dBg * S, 0, 1)
      }

      // gradiente vertical ao longo de toda a imagem
      const t = clamp((yi + 0.5) / H, 0, 1)
      const r = BRAND_TOP[0] + (BRAND_BOTTOM[0] - BRAND_TOP[0]) * t
      const g = BRAND_TOP[1] + (BRAND_BOTTOM[1] - BRAND_TOP[1]) * t
      const b = BRAND_TOP[2] + (BRAND_BOTTOM[2] - BRAND_TOP[2]) * t

      // glifo branco
      const dGlyph = basketDistance(nx, ny, glyphScale)
      const glyphCov = clamp(0.5 - dGlyph * S, 0, 1) * bgCov

      const i = (yi * W + xi) * 4
      out[i + 0] = Math.round(r + (255 - r) * glyphCov)
      out[i + 1] = Math.round(g + (255 - g) * glyphCov)
      out[i + 2] = Math.round(b + (255 - b) * glyphCov)
      out[i + 3] = Math.round(bgCov * 255)
    }
  }

  return encodePNG(W, H, out)
}

/* ------------------------------------------------------------------ *
 * Saída
 * ------------------------------------------------------------------ */

fs.mkdirSync(OUT_DIR, { recursive: true })

const targets = [
  // iOS aplica a própria máscara no apple-touch-icon → quadrado cheio.
  { file: 'apple-touch-icon.png', opts: { size: 180, cornerRadius: 0, glyphScale: 1 } },
  { file: 'icon-192.png', opts: { size: 192, cornerRadius: 0.22, glyphScale: 1 } },
  { file: 'icon-512.png', opts: { size: 512, cornerRadius: 0.22, glyphScale: 1 } },
  // maskable: glifo dentro da zona segura (80% centrais)
  { file: 'icon-maskable-512.png', opts: { size: 512, cornerRadius: 0, glyphScale: 0.72 } },
  // splash do iPhone 13 / 13 Pro (390x844 @3x)
  {
    file: 'splash-1170x2532.png',
    opts: { size: 1170, width: 1170, height: 2532, cornerRadius: 0, glyphScale: 0.62 },
  },
]

for (const { file, opts } of targets) {
  const buf = render(opts)
  fs.writeFileSync(path.join(OUT_DIR, file), buf)
  console.log(`✓ ${file}  (${(buf.length / 1024).toFixed(1)} KB)`)
}

console.log(`\nÍcones gerados em public/icons/`)

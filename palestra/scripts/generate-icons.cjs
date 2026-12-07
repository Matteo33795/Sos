// Genera icone PWA (192x192 e 512x512) come semplici PNG disegnati a mano,
// senza dipendenze esterne (usa solo zlib incluso in Node).
const zlib = require('zlib')
const fs = require('fs')
const path = require('path')

function crc32(buf) {
  let c
  const table = crc32.table || (crc32.table = (() => {
    const t = []
    for (let n = 0; n < 256; n++) {
      c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      t[n] = c
    }
    return t
  })())
  let crc = 0xffffffff
  for (let i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii')
  const lenBuf = Buffer.alloc(4)
  lenBuf.writeUInt32BE(data.length, 0)
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf])
}

function makePng(size, drawPixel) {
  const width = size
  const height = size
  const raw = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1)
    raw[rowStart] = 0 // filtro "none"
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = drawPixel(x, y, width, height)
      const off = rowStart + 1 + x * 4
      raw[off] = r
      raw[off + 1] = g
      raw[off + 2] = b
      raw[off + 3] = a
    }
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // color type RGBA
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const idat = zlib.deflateSync(raw)

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

// Design: sfondo verde scuro, un manubrio bianco stilizzato al centro.
function drawIcon(x, y, w) {
  const bg = [6, 78, 59, 255] // emerald-900
  const fg = [255, 255, 255, 255]
  const accent = [16, 185, 129, 255] // emerald-500
  const u = w / 100
  const rect = (x1, y1, x2, y2) => x >= x1 * u && x <= x2 * u && y >= y1 * u && y <= y2 * u
  // barra
  if (rect(30, 47, 70, 53)) return fg
  // dischi grandi
  if (rect(20, 30, 29, 70) || rect(71, 30, 80, 70)) return accent
  // dischi piccoli
  if (rect(13, 37, 20, 63) || rect(80, 37, 87, 63)) return fg
  return bg
}

const outDir = path.join(__dirname, '..', 'public', 'icons')
fs.mkdirSync(outDir, { recursive: true })

for (const size of [192, 512]) {
  const png = makePng(size, drawIcon)
  fs.writeFileSync(path.join(outDir, `icon-${size}.png`), png)
  console.log(`Creata icons/icon-${size}.png`)
}

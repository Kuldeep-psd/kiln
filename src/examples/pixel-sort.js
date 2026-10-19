// Pixel sorting — within each column/row, runs of pixels whose key falls between
// `low` and `high` are sorted. Uses the first image in Assets (or a placeholder).
const P = params({
  low: [0.3, 0, 1],
  high: [0.9, 0, 1],
  key: ['brightness', 'hue', 'saturation'],
  direction: ['vertical', 'horizontal'],
  reverse: false,
  resolution: [900, 200, 2400, 10], // working width in pixels
})

let img, g, src, last = ''

function preload() {
  const name = assets.first('image')
  if (name) img = loadImage(assets.url(name))
}

function setup() {
  createCanvas(windowWidth, windowHeight)
  if (!img) img = placeholder()
}

function metric(px, kind) {
  const m = new Float32Array(px.length / 4)
  for (let i = 0; i < m.length; i++) {
    const r = px[i * 4] / 255, gg = px[i * 4 + 1] / 255, b = px[i * 4 + 2] / 255
    const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b)
    if (kind === 'brightness') m[i] = 0.299 * r + 0.587 * gg + 0.114 * b
    else if (kind === 'saturation') m[i] = mx ? (mx - mn) / mx : 0
    else {
      const d = mx - mn
      m[i] = !d ? 0 : (mx === r ? ((gg - b) / d + 6) % 6 : mx === gg ? (b - r) / d + 2 : (r - gg) / d + 4) / 6
    }
  }
  return m
}

function draw() {
  const key = JSON.stringify(P)
  if (key !== last) {
    last = key
    const W = P.resolution, H = round((W * height) / width)
    if (!g || g.width !== W || g.height !== H) {
      g = createGraphics(W, H)
      g.pixelDensity(1)
      const s = Math.max(W / img.width, H / img.height)
      g.image(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s)
      g.loadPixels()
      src = g.pixels.slice()
    }
    const m = metric(src, P.key)
    const in32 = new Uint32Array(src.buffer), out32 = new Uint32Array(g.pixels.buffer)
    out32.set(in32)
    const vertical = P.direction === 'vertical'
    const lines = vertical ? W : H, len = vertical ? H : W
    const at = (line, k) => (vertical ? k * W + line : line * W + k)
    const dir = P.reverse ? -1 : 1
    for (let line = 0; line < lines; line++) {
      let k = 0
      while (k < len) {
        while (k < len && !(m[at(line, k)] >= P.low && m[at(line, k)] <= P.high)) k++
        const start = k
        while (k < len && m[at(line, k)] >= P.low && m[at(line, k)] <= P.high) k++
        if (k - start < 2) continue
        const idx = []
        for (let j = start; j < k; j++) idx.push(at(line, j))
        const sorted = idx.map(i => i).sort((a, b) => (m[a] - m[b]) * dir)
        for (let j = 0; j < idx.length; j++) out32[idx[j]] = in32[sorted[j]]
      }
    }
    g.updatePixels()
  }
  image(g, 0, 0, width, height)
}

function placeholder() {
  const p = createGraphics(900, 1125)
  p.pixelDensity(1)
  p.noStroke()
  for (let y = 0; y < p.height; y += 4) { p.fill(lerpColor(color('#120c2c'), color('#ff9f68'), y / p.height)); p.rect(0, y, p.width, 4) }
  for (let i = 0; i < 50; i++) { p.fill(random(['#fff1d6', '#ff2d55', '#2de2e6', '#6a4cff'])); p.circle(random(p.width), random(p.height), random(10, 200)) }
  p.fill(255)
  p.textAlign(CENTER, CENTER)
  p.textStyle(BOLD)
  p.textSize(120)
  p.text('DROP\nAN\nIMAGE', p.width / 2, p.height / 2)
  return p
}

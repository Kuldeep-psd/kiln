// Halftone — CMY (or mono) dot screens at classic angles, multiplied onto paper.
// Uses the first image in Assets (or a placeholder).
const P = params({
  cell: [11, 4, 40],
  dot: [1.15, 0.2, 2],
  mode: ['CMY', 'mono'],
  rotate: [0, -90, 90],          // extra screen rotation (animatable)
  misregister: [1.5, 0, 12],     // offset plates like a cheap print
  paper: '#f6f1e7',
})

let img, work

function preload() {
  const name = assets.first('image')
  if (name) img = loadImage(assets.url(name))
}

function setup() {
  createCanvas(windowWidth, windowHeight)
  if (!img) img = placeholder()
  const W = 400, H = round((W * height) / width)
  work = createGraphics(W, H)
  work.pixelDensity(1)
  const s = Math.max(W / img.width, H / img.height)
  work.image(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s)
  work.loadPixels()
}

function sample(x, y, ch) {
  const px = constrain(floor((x / width) * work.width), 0, work.width - 1)
  const py = constrain(floor((y / height) * work.height), 0, work.height - 1)
  const i = (py * work.width + px) * 4
  if (ch < 0) return 1 - (0.299 * work.pixels[i] + 0.587 * work.pixels[i + 1] + 0.114 * work.pixels[i + 2]) / 255
  return 1 - work.pixels[i + ch] / 255
}

function draw() {
  background(P.paper)
  const ctx = drawingContext
  ctx.globalCompositeOperation = 'multiply'
  const plates = P.mode === 'CMY'
    ? [['#00aeef', 0, 15], ['#ec008c', 1, 75], ['#fff200', 2, 0]]
    : [['#1d1d1b', -1, 45]]
  const c = P.cell, D = Math.hypot(width, height) / 2
  plates.forEach(([ink, ch, angle], pi) => {
    const a = radians(angle + P.rotate), ca = Math.cos(a), sa = Math.sin(a)
    const dx = Math.cos(pi * 2.1) * P.misregister, dy = Math.sin(pi * 2.1) * P.misregister
    ctx.fillStyle = ink
    ctx.beginPath()
    for (let u = -D; u < D; u += c) for (let v = -D; v < D; v += c) {
      const x = width / 2 + u * ca - v * sa, y = height / 2 + u * sa + v * ca
      if (x < -c || y < -c || x > width + c || y > height + c) continue
      const r = Math.sqrt(sample(x, y, ch)) * c * 0.5 * P.dot
      if (r < 0.3) continue
      ctx.moveTo(x + dx + r, y + dy)
      ctx.arc(x + dx, y + dy, r, 0, TAU)
    }
    ctx.fill()
  })
  ctx.globalCompositeOperation = 'source-over'
}

function placeholder() {
  const g = createGraphics(900, 1125)
  g.pixelDensity(1)
  g.noStroke()
  for (let y = 0; y < g.height; y += 4) { g.fill(lerpColor(color('#0f3057'), color('#ffd29a'), y / g.height)); g.rect(0, y, g.width, 4) }
  for (let i = 0; i < 30; i++) { g.fill(random(['#ff2d55', '#2de2e6', '#1d1d1b', '#ffffff'])); g.circle(random(g.width), random(g.height), random(30, 300)) }
  g.fill(20)
  g.textAlign(CENTER, CENTER)
  g.textStyle(BOLD)
  g.textSize(130)
  g.text('DROP\nAN\nIMAGE', g.width / 2, g.height / 2)
  return g
}

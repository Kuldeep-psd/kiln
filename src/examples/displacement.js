// Image displacement — slice the image into bands and push each band by noise,
// with the RGB channels split apart. Uses the first image in Assets (or a placeholder).
const P = params({
  slices: [120, 4, 500, 1],
  amount: [0.1, 0, 0.6],
  frequency: [0.035, 0.001, 0.2],
  speed: [0.4, 0, 3],
  rgbSplit: [0.012, 0, 0.08],
  direction: ['horizontal', 'vertical'],
  paper: '#000000',
})

let img, channels

function preload() {
  const name = assets.first('image')
  if (name) img = loadImage(assets.url(name))
}

function setup() {
  createCanvas(windowWidth, windowHeight)
  if (!img) img = placeholder()
  const src = img.canvas ?? img.elt
  // pre-split the image into pure R, G and B layers; drawn with 'lighter' they add back up
  channels = ['#ff0000', '#00ff00', '#0000ff'].map(c => {
    const cv = Object.assign(document.createElement('canvas'), { width: src.width, height: src.height })
    const x = cv.getContext('2d')
    x.drawImage(src, 0, 0)
    x.globalCompositeOperation = 'multiply'
    x.fillStyle = c
    x.fillRect(0, 0, cv.width, cv.height)
    return cv
  })
}

function draw() {
  background(P.paper)
  const ctx = drawingContext
  const iw = channels[0].width, ih = channels[0].height
  const s = Math.max(width / iw, height / ih) // cover
  const ox = (width - iw * s) / 2, oy = (height - ih * s) / 2
  const vertical = P.direction === 'vertical'
  const n = P.slices, len = vertical ? width : height
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < n; i++) {
    const a = (i / n) * len, b = ((i + 1) / n) * len
    const off = (noise(i * P.frequency, time() * P.speed) - 0.5) * 2 * P.amount * len
    channels.forEach((cv, ci) => {
      const d = off + (ci - 1) * P.rgbSplit * len
      if (vertical) ctx.drawImage(cv, (a - ox) / s, 0, (b - a) / s, ih, a, oy + d, b - a + 0.5, ih * s)
      else ctx.drawImage(cv, 0, (a - oy) / s, iw, (b - a) / s, ox + d, a, iw * s, b - a + 0.5)
    })
  }
  ctx.globalCompositeOperation = 'source-over'
}

function placeholder() {
  const g = createGraphics(900, 1125)
  g.pixelDensity(1)
  g.noStroke()
  for (let y = 0; y < g.height; y += 4) { g.fill(lerpColor(color('#1b2a49'), color('#ff7a59'), y / g.height)); g.rect(0, y, g.width, 4) }
  for (let i = 0; i < 36; i++) { g.fill(random(['#ffd29a', '#ff2d55', '#2de2e6', '#f2ede4'])); g.circle(random(g.width), random(g.height), random(20, 240)) }
  g.fill(255)
  g.textAlign(CENTER, CENTER)
  g.textStyle(BOLD)
  g.textSize(120)
  g.text('DROP\nAN\nIMAGE', g.width / 2, g.height / 2)
  return g
}

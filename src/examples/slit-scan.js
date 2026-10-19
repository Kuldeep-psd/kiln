// Slit-scan — every strip of the output shows the source from a different moment in time.
// Uses the first video in Assets (exports seek it frame-accurately); otherwise a synthetic source.
const P = params({
  frames: [60, 2, 120, 1],       // how far back in time the last strip reaches
  direction: ['horizontal', 'vertical'],
  wave: [0, 0, 1],               // bend the time offset with a sine
  paper: '#000000',
})

let vid, src
const hist = []
let head = 0

function setup() {
  createCanvas(windowWidth, windowHeight)
  const name = assets.first('video')
  if (name) {
    vid = createVideo(assets.url(name))
    vid.elt.muted = true
    vid.loop()
    vid.hide()
  }
  src = createGraphics(480, round((480 * height) / width))
  src.pixelDensity(1)
}

function synth(g) {
  const t = time()
  g.background(8)
  g.noStroke()
  g.colorMode(HSB)
  for (let i = 0; i < 7; i++) {
    g.fill((i * 50 + t * 40) % 360, 80, 100)
    g.circle(g.width * (0.5 + 0.38 * sin(t * (0.6 + i * 0.13) + i)), g.height * (0.5 + 0.35 * cos(t * (0.9 + i * 0.07) + i * 2)), g.height * 0.28)
  }
  g.colorMode(RGB)
  g.fill(255)
  g.push()
  g.translate(g.width / 2, g.height / 2)
  g.rotate(t)
  g.rect(-g.width, -6, g.width * 2, 12)
  g.pop()
}

function draw() {
  if (vid && vid.elt.videoWidth) {
    const v = vid.elt, s = Math.max(src.width / v.videoWidth, src.height / v.videoHeight)
    src.drawingContext.drawImage(v, (src.width - v.videoWidth * s) / 2, (src.height - v.videoHeight * s) / 2, v.videoWidth * s, v.videoHeight * s)
  } else synth(src)

  const N = P.frames
  const slot = (hist[head % N] ??= Object.assign(document.createElement('canvas'), { width: src.width, height: src.height }))
  slot.getContext('2d').drawImage(src.elt, 0, 0)
  head++

  background(P.paper)
  const ctx = drawingContext, vertical = P.direction === 'vertical'
  const sw = (vertical ? src.height : src.width) / N, dw = (vertical ? height : width) / N
  for (let i = 0; i < N; i++) {
    const back = Math.round(i + sin((i / N) * TWO_PI) * P.wave * N * 0.3)
    const frame = hist[Math.max(0, head - 1 - constrain(back, 0, N - 1)) % N] ?? slot
    if (vertical) ctx.drawImage(frame, 0, i * sw, src.width, sw, 0, i * dw, width, dw + 1)
    else ctx.drawImage(frame, i * sw, 0, sw, src.height, i * dw, 0, dw + 1, height)
  }
}

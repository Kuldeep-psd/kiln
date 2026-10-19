// Noise ridges — stacked noise profiles, each occluding the ones behind it.
const P = params({
  lines: [64, 8, 160, 1],
  amplitude: [0.16, 0, 0.5],     // fraction of height
  detail: [0.0055, 0.001, 0.03],
  speed: [0.2, 0, 2],
  peak: [4, 1, 12],              // how centred the mountains are
  weight: [1.4, 0.3, 4],
  ink: '#f2ede4',
  paper: '#0e0e10',
  accent: '#ff5c39',
  accentEvery: [0, 0, 20, 1],    // colour every n-th line (0 = off)
})

function setup() {
  createCanvas(windowWidth, windowHeight)
}

function draw() {
  background(P.paper)
  const m = width * 0.12, top = height * 0.2, bottom = height * 0.9
  const gap = (bottom - top) / P.lines
  const amp = P.amplitude * height
  strokeWeight(P.weight)
  strokeJoin(ROUND)

  for (let i = 0; i < P.lines; i++) {
    const y0 = top + i * gap
    const pts = []
    for (let x = m; x <= width - m + 0.1; x += 3) {
      const u = (x - m) / (width - 2 * m)
      const env = pow(sin(u * PI), P.peak)
      const n = noise(x * P.detail, i * 0.18, time() * P.speed)
      pts.push([x, y0 - env * n * amp - n * gap * 0.6])
    }
    // fill below the ridge with paper so it hides the lines behind
    noStroke()
    fill(P.paper)
    beginShape()
    for (const [x, y] of pts) vertex(x, y)
    vertex(width - m, bottom + gap)
    vertex(m, bottom + gap)
    endShape(CLOSE)

    noFill()
    stroke(P.accentEvery && i % P.accentEvery === 0 ? P.accent : P.ink)
    beginShape()
    for (const [x, y] of pts) vertex(x, y)
    endShape()
  }
}

// Data-driven radial — project files can be imported directly. Edit data.json and watch it update.
import data from './data.json'

const P = params({
  inner: [0.16, 0, 0.4],
  outer: [0.44, 0.2, 0.5],
  gap: [0.18, 0, 0.8],
  wobble: [0.15, 0, 1],
  labels: true,
  paper: '#0e0e12',
  ink: '#e8e6e3',
})

function setup() {
  createCanvas(windowWidth, windowHeight)
}

function draw() {
  background(P.paper)
  translate(width / 2, height / 2)
  const R0 = min(width, height) * P.inner, R1 = min(width, height) * P.outer
  const n = data.months.length
  const max = Math.max(...data.series.flatMap(s => s.values))
  const slice = TAU / n
  const bandW = (slice * (1 - P.gap)) / data.series.length

  data.series.forEach((s, si) => {
    fill(s.color)
    noStroke()
    s.values.forEach((v, i) => {
      const a0 = -HALF_PI + i * slice + (slice * P.gap) / 2 + si * bandW
      const grow = 1 + sin(time() * 1.5 + i * 0.6 + si) * P.wobble * 0.1
      const r = R0 + (v / max) * (R1 - R0) * grow
      beginShape()
      for (let k = 0; k <= 12; k++) vertex(cos(a0 + (bandW * k) / 12) * R0, sin(a0 + (bandW * k) / 12) * R0)
      for (let k = 12; k >= 0; k--) vertex(cos(a0 + (bandW * k) / 12) * r, sin(a0 + (bandW * k) / 12) * r)
      endShape(CLOSE)
    })
  })

  if (!P.labels) return
  fill(P.ink)
  textAlign(CENTER, CENTER)
  textSize(min(width, height) * 0.018)
  data.months.forEach((m, i) => {
    const a = -HALF_PI + (i + 0.5) * slice
    text(m, cos(a) * (R1 + 28), sin(a) * (R1 + 28))
  })
  textSize(min(width, height) * 0.03)
  text(data.title, 0, 0)
}

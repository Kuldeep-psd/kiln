// Procedural forms — Gielis' superformula drawn as nested, twisting layers.
const P = params({
  m: [5, 0, 16],
  n1: [0.35, 0.05, 4],
  n2: [0.9, 0.05, 4],
  n3: [0.9, 0.05, 4],
  morph: [1.6, 0, 6],         // how much n1 changes from outer to inner layers
  layers: [48, 1, 140, 1],
  twist: [0.035, -0.2, 0.2],
  scale: [0.42, 0.05, 0.6],
  alpha: [0.6, 0.05, 1],
  weight: [1.2, 0.2, 4],
  outer: '#ffb547',
  inner: '#ff2d55',
  paper: '#0b0b0f',
})

function sf(phi, m, n1, n2, n3) {
  const t1 = Math.abs(Math.cos((m * phi) / 4)) ** n2
  const t2 = Math.abs(Math.sin((m * phi) / 4)) ** n3
  return (t1 + t2) ** (-1 / n1)
}

function setup() {
  createCanvas(windowWidth, windowHeight)
}

function draw() {
  background(P.paper)
  translate(width / 2, height / 2)
  rotate(time() * 0.05)
  noFill()
  strokeWeight(P.weight)
  const R = min(width, height) * P.scale
  const steps = 720
  const r = new Float32Array(steps)
  for (let l = 0; l < P.layers; l++) {
    const k = 1 - l / P.layers // 1 outer → 0 inner
    let max = 0
    for (let i = 0; i < steps; i++) {
      r[i] = sf((i / steps) * TAU, P.m, P.n1 + (1 - k) * P.morph, P.n2, P.n3)
      if (isFinite(r[i]) && r[i] > max) max = r[i]
    }
    const c = lerpColor(color(P.inner), color(P.outer), k)
    c.setAlpha(255 * P.alpha)
    stroke(c)
    push()
    rotate(l * P.twist + sin(time() * 0.7 + l * 0.1) * P.twist)
    beginShape()
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * TAU, rr = (isFinite(r[i]) ? r[i] / max : 0) * R * k
      vertex(cos(a) * rr, sin(a) * rr)
    }
    endShape(CLOSE)
    pop()
  }
}

// Particle system — orbiting emitters, central gravity + swirl, additive glow.
const P = params({
  emitters: [3, 1, 8, 1],
  rate: [30, 1, 80, 1],          // particles per frame per emitter
  life: [2.2, 0.2, 6],           // seconds
  gravity: [0.05, -0.3, 0.3],
  swirl: [0.7, 0, 3],
  drag: [0.985, 0.9, 1],
  size: [5, 0.5, 14],
  hue: [12, 0, 360],
  spread: [40, 0, 180],          // hue spread across emitters
  glow: true,
})

let ps = []

function setup() {
  createCanvas(windowWidth, windowHeight)
  colorMode(HSB, 360, 100, 100, 1)
  noStroke()
}

function draw() {
  blendMode(BLEND)
  background(250, 30, 4, 0.22)
  if (P.glow) blendMode(ADD)

  const t = time(), cx = width / 2, cy = height / 2
  for (let e = 0; e < P.emitters; e++) {
    const a = t * 0.6 + (e / P.emitters) * TAU
    const ex = cx + cos(a) * width * 0.28
    const ey = cy + sin(a * 1.7) * height * 0.22
    for (let i = 0; i < P.rate; i++) {
      const ang = random(TAU), sp = random(0.5, 3)
      ps.push({
        x: ex, y: ey, vx: cos(ang) * sp, vy: sin(ang) * sp, age: 0,
        life: P.life * 60 * random(0.4, 1),
        h: (P.hue + (e / P.emitters) * P.spread + random(-12, 12) + 360) % 360,
      })
    }
  }

  for (const p of ps) {
    const dx = cx - p.x, dy = cy - p.y, d = sqrt(dx * dx + dy * dy) + 1
    p.vx = (p.vx + (dx / d) * P.gravity - (dy / d) * P.swirl * 0.05) * P.drag
    p.vy = (p.vy + (dy / d) * P.gravity + (dx / d) * P.swirl * 0.05) * P.drag
    p.x += p.vx
    p.y += p.vy
    const k = 1 - ++p.age / p.life
    fill(p.h, 75, 100, k * 0.55)
    circle(p.x, p.y, P.size * k + 0.5)
  }
  ps = ps.filter(p => p.age < p.life)
}

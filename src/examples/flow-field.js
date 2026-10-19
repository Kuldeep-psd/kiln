// Flow field — particles follow the angle of a 3D noise field and leave trails.
const P = params({
  count: [6000, 500, 20000, 100],
  noiseScale: [0.0018, 0.0003, 0.008],
  evolve: [0.06, 0, 0.5],        // how fast the field drifts over time
  speed: [1.6, 0.2, 5],
  fade: [6, 0, 40, 1],           // background alpha per frame (0 = permanent ink)
  weight: [1.1, 0.3, 4],
  palette: ['ember', 'ocean', 'mono', 'acid'],
})

const PALETTES = {
  ember: ['#0b0a0f', '#ff5c39', '#ffb547', '#f7e3c6', '#c92a4d'],
  ocean: ['#04121c', '#1f7a8c', '#bfdbf7', '#e1e5f2', '#3d5a80'],
  mono: ['#0a0a0a', '#f2f2f2', '#9a9a9a', '#ffffff', '#5a5a5a'],
  acid: ['#0d0221', '#2de2e6', '#f706cf', '#fdf500', '#ff6c11'],
}
let particles = []

function setup() {
  createCanvas(windowWidth, windowHeight)
  background(PALETTES[P.palette][0])
}

function spawn() {
  return { x: random(width), y: random(height), px: 0, py: 0, life: random(80, 400), c: floor(random(1, 5)) }
}

function draw() {
  const pal = PALETTES[P.palette]
  const bg = color(pal[0])
  bg.setAlpha(P.fade)
  background(bg)

  while (particles.length < P.count) particles.push(spawn())
  particles.length = P.count

  const z = time() * P.evolve
  strokeWeight(P.weight)
  for (const p of particles) {
    p.px = p.x; p.py = p.y
    const a = noise(p.x * P.noiseScale, p.y * P.noiseScale, z) * TAU * 2
    p.x += cos(a) * P.speed
    p.y += sin(a) * P.speed
    const c = color(pal[p.c])
    c.setAlpha(140)
    stroke(c)
    line(p.px, p.py, p.x, p.y)
    if (--p.life < 0 || p.x < 0 || p.x > width || p.y < 0 || p.y > height) Object.assign(p, spawn())
  }
}

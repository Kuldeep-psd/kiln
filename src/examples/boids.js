// Boids — Reynolds flocking with a spatial hash for neighbour lookups.
const P = params({
  count: [900, 10, 3000, 10],
  perception: [42, 10, 150],
  separation: [1.6, 0, 4],
  alignment: [1.0, 0, 4],
  cohesion: [0.8, 0, 4],
  maxSpeed: [3.2, 0.5, 8],
  size: [9, 1, 24],
  trails: [0.18, 0.02, 1],
  bird: '#e8e6e3',
  fast: '#ff5c39',
  sky: '#0b1020',
})

let boids = []

function setup() {
  createCanvas(windowWidth, windowHeight)
  noStroke()
}

function draw() {
  const sky = color(P.sky)
  sky.setAlpha(255 * P.trails)
  background(sky)
  while (boids.length < P.count) boids.push({ p: createVector(random(width), random(height)), v: p5.Vector.random2D().mult(random(1, P.maxSpeed)) })
  boids.length = P.count

  // spatial hash
  const cell = P.perception, grid = new Map()
  for (const b of boids) {
    const k = floor(b.p.x / cell) + ',' + floor(b.p.y / cell)
    if (!grid.has(k)) grid.set(k, [])
    grid.get(k).push(b)
  }

  const slow = color(P.bird), fast = color(P.fast)
  for (const b of boids) {
    const sep = createVector(), ali = createVector(), coh = createVector()
    let n = 0
    const gx = floor(b.p.x / cell), gy = floor(b.p.y / cell)
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      for (const o of grid.get(gx + i + ',' + (gy + j)) ?? []) {
        if (o === b) continue
        const d = b.p.dist(o.p)
        if (d > P.perception) continue
        sep.add(p5.Vector.sub(b.p, o.p).div(d * d + 0.01))
        ali.add(o.v)
        coh.add(o.p)
        n++
      }
    }
    if (n) {
      ali.div(n).setMag(P.maxSpeed).sub(b.v).limit(0.05)
      coh.div(n).sub(b.p).setMag(P.maxSpeed).sub(b.v).limit(0.05)
      sep.setMag(P.maxSpeed).sub(b.v).limit(0.08)
      b.v.add(sep.mult(P.separation)).add(ali.mult(P.alignment)).add(coh.mult(P.cohesion))
    }
    b.v.limit(P.maxSpeed)
    b.p.add(b.v)
    b.p.x = (b.p.x + width) % width
    b.p.y = (b.p.y + height) % height

    push()
    translate(b.p.x, b.p.y)
    rotate(b.v.heading())
    fill(lerpColor(slow, fast, b.v.mag() / P.maxSpeed))
    triangle(P.size, 0, -P.size, P.size * 0.5, -P.size, -P.size * 0.5)
    pop()
  }
}

// Voronoi relaxation — cells from d3-delaunay (imported straight from npm),
// Lloyd-relaxed every frame so clustered seeds slowly settle into a foam.
import { Delaunay } from 'd3-delaunay'

const P = params({
  cells: [600, 20, 4000, 10],
  clusters: [5, 1, 20, 1],
  relax: [0.04, 0, 1],
  gap: [3, 0, 12],
  round: true,
  palette: ['terracotta', 'lagoon', 'ink', 'candy'],
})

const PALETTES = {
  terracotta: ['#1a1414', '#e07a5f', '#f2cc8f', '#81b29a', '#3d405b', '#f4f1de'],
  lagoon: ['#03191e', '#0b6e4f', '#08a045', '#6bbf59', '#ddb771', '#e8f1f2'],
  ink: ['#f4f1ea', '#111111', '#2b2b2b', '#555555', '#888888', '#d7d2c8'],
  candy: ['#120d1d', '#ff6b9a', '#ffd93d', '#6bcbef', '#a685e2', '#fefae0'],
}
let pts, tone

function seedPoints() {
  const centers = Array.from({ length: P.clusters }, () => [random(width), random(height), random(0.05, 0.3) * width])
  pts = new Float64Array(P.cells * 2)
  tone = []
  for (let i = 0; i < P.cells; i++) {
    const [cx, cy, r] = random(centers)
    pts[i * 2] = constrain(cx + randomGaussian() * r, 0, width)
    pts[i * 2 + 1] = constrain(cy + randomGaussian() * r, 0, height)
    tone.push(floor(random(1, 6)))
  }
}

function setup() {
  createCanvas(windowWidth, windowHeight)
  seedPoints()
}

function draw() {
  if (pts.length !== P.cells * 2) seedPoints()
  const pal = PALETTES[P.palette]
  background(pal[0])
  const vor = new Delaunay(pts).voronoi([0, 0, width, height])
  strokeJoin(ROUND)
  for (let i = 0; i < P.cells; i++) {
    const poly = vor.cellPolygon(i)
    if (!poly) continue
    let cx = 0, cy = 0
    for (const [x, y] of poly) { cx += x; cy += y }
    cx /= poly.length; cy /= poly.length
    // shrink toward the centroid to make the gaps
    fill(pal[tone[i]])
    stroke(pal[tone[i]])
    strokeWeight(P.round ? P.gap * 1.5 : 0)
    beginShape()
    for (const [x, y] of poly) {
      const dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy) || 1
      const k = Math.max(0, l - P.gap * (P.round ? 1.75 : 1)) / l
      vertex(cx + dx * k, cy + dy * k)
    }
    endShape(CLOSE)
    // Lloyd relaxation
    pts[i * 2] += (cx - pts[i * 2]) * P.relax
    pts[i * 2 + 1] += (cy - pts[i * 2 + 1]) * P.relax
  }
}

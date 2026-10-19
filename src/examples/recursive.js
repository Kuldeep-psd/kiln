// Recursive subdivision — split a rectangle until depth runs out or chance says stop,
// then decorate each leaf. randomSeed(seed) every frame keeps the composition stable.
const P = params({
  depth: [7, 1, 12, 1],
  chance: [0.82, 0, 1],      // probability to keep splitting
  split: [0.5, 0.2, 0.8],
  breathe: [0.06, 0, 0.2],   // animate split ratios over time
  gap: [6, 0, 30],
  corner: [4, 0, 40],
  palette: ['bauhaus', 'risograph', 'night'],
})

const PALETTES = {
  bauhaus: { bg: '#efe9dd', inks: ['#1d1d1b', '#d7263d', '#f4b400', '#1b4b8f', '#efe9dd'] },
  risograph: { bg: '#f7f1e3', inks: ['#ff48b0', '#0078bf', '#ffe800', '#00a95c', '#2b2b2b'] },
  night: { bg: '#0d0e12', inks: ['#ff5c39', '#ffb547', '#3a86ff', '#e8e6e3', '#1f2430'] },
}
let pal

function setup() {
  createCanvas(windowWidth, windowHeight)
}

function draw() {
  pal = PALETTES[P.palette]
  randomSeed(seed)
  background(pal.bg)
  noStroke()
  const m = P.gap * 2
  split(m, m, width - 2 * m, height - 2 * m, P.depth)
}

function split(x, y, w, h, d) {
  const go = d > 0 && (d >= P.depth - 1 || random() < P.chance) && min(w, h) > P.gap * 4
  if (!go) return leaf(x, y, w, h)
  const s = constrain(P.split + random(-0.2, 0.2) + sin(time() + d * 1.7 + x * 0.01) * P.breathe, 0.15, 0.85)
  if (w > h) { split(x, y, w * s, h, d - 1); split(x + w * s, y, w * (1 - s), h, d - 1) }
  else { split(x, y, w, h * s, d - 1); split(x, y + h * s, w, h * (1 - s), d - 1) }
}

function leaf(x, y, w, h) {
  const g = P.gap / 2
  x += g; y += g; w -= P.gap; h -= P.gap
  if (w <= 0 || h <= 0) return
  const [a, b] = shuffle(pal.inks).slice(0, 2)
  fill(a)
  rect(x, y, w, h, P.corner)
  fill(b)
  const kind = floor(random(5))
  const r = min(w, h)
  if (kind === 0) circle(x + w / 2, y + h / 2, r * 0.7)
  else if (kind === 1) arc(x, y + h, r * 2, r * 2, -HALF_PI, 0)
  else if (kind === 2) for (let i = 0; i < w; i += 8) rect(x + i, y, 3, h)
  else if (kind === 3) triangle(x, y + h, x + w, y + h, x + w / 2, y + h - r * 0.8)
}

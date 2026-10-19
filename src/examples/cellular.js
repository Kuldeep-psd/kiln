// Cellular automata — Wolfram's elementary rules, each cell coloured by its neighbourhood,
// so rules read like woven textiles. Try rules 30, 45, 73, 90, 105, 110, 150.
const P = params({
  rule: [30, 0, 255, 1],
  cell: [8, 2, 24, 1],
  start: ['single', 'random'],
  density: [0.5, 0.01, 1],
  scroll: [8, 0, 60],            // generations per second
  gap: [0.12, 0, 0.5],
  palette: ['paper', 'loom', 'neon'],
})

const PALETTES = {
  loom: ['#16161a', '#e9d8a6', '#ee9b00', '#ca6702', '#bb3e03', '#ae2012', '#94d2bd', '#0a9396', '#005f73'],
  neon: ['#07060c', '#f72585', '#b5179e', '#7209b7', '#560bad', '#4361ee', '#4cc9f0', '#80ffdb', '#fdf500'],
  paper: ['#f4efe6', '#1d1d1b', '#3a3a38', '#d1495b', '#edae49', '#00798c', '#30638e', '#003d5b', '#8d6a9f'],
}

function setup() {
  createCanvas(windowWidth, windowHeight)
}

function draw() {
  randomSeed(seed)
  const pal = PALETTES[P.palette]
  background(pal[0])
  const c = P.cell, cols = ceil(width / c), rows = ceil(height / c)
  let row = new Uint8Array(cols)
  if (P.start === 'single') row[floor(cols / 2)] = 1
  else for (let x = 0; x < cols; x++) row[x] = random() < P.density ? 1 : 0

  // scroll smoothly: whole generations come from the simulation, the fraction from a pixel offset
  const pos = time() * P.scroll, skip = floor(pos), offset = (pos - skip) * c
  const buckets = Array.from({ length: 8 }, () => [])
  for (let g = 0; g <= rows + skip; g++) {
    const next = new Uint8Array(cols)
    for (let x = 0; x < cols; x++) {
      const pat = (row[(x - 1 + cols) % cols] << 2) | (row[x] << 1) | row[(x + 1) % cols]
      next[x] = (P.rule >> pat) & 1
      if (g >= skip && row[x]) buckets[pat].push(x * c, (g - skip) * c - offset)
    }
    row = next
  }
  const ctx = drawingContext, s = c * (1 - P.gap)
  buckets.forEach((b, i) => {
    ctx.fillStyle = pal[1 + i]
    ctx.beginPath()
    for (let k = 0; k < b.length; k += 2) ctx.rect(b[k], b[k + 1], s, s)
    ctx.fill()
  })
}

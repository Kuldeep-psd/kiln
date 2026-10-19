// L-system garden — grammar rewriting + a turtle. Animate `growth` 0 → 1 to grow the plants.
const P = params({
  iterations: [4, 1, 6, 1],
  angle: [22.5, 5, 45],
  plants: [5, 1, 12, 1],
  length: [0.42, 0.2, 1.2],
  growth: [1, 0, 1],
  sway: [0.06, 0, 0.3],
  rule: ['bush', 'weed', 'fern'],
  stem: '#2a2622',
  tip: '#ff5c39',
  leaf: '#ffb547',
  paper: '#f2ede4',
})

const RULES = {
  bush: { axiom: 'F', F: 'FF+[+F-F-F]-[-F+F+F]' },
  weed: { axiom: 'F', F: 'F[+F]F[-F]F' },
  fern: { axiom: 'X', X: 'F+[[X]-X]-F[-FX]+X', F: 'FF' },
}
const cache = {}
function expand(name, n) {
  const k = name + n
  if (cache[k]) return cache[k]
  const r = RULES[name]
  let s = r.axiom
  for (let i = 0; i < n; i++) s = [...s].map(c => r[c] ?? c).join('')
  return (cache[k] = s)
}

function setup() {
  createCanvas(windowWidth, windowHeight)
}

function draw() {
  background(P.paper)
  randomSeed(seed)
  const s = expand(P.rule, P.iterations)
  const total = [...s].filter(c => c === 'F').length
  const ctx = drawingContext
  ctx.lineCap = 'round'
  const stem = color(P.stem), tip = color(P.tip)

  for (let p = 0; p < P.plants; p++) {
    const baseX = width * ((p + 0.5) / P.plants + random(-0.04, 0.04))
    const len = (height * 0.62 * P.length * random(0.7, 1.1)) / Math.pow(P.rule === 'weed' ? 3 : 2.1, P.iterations)
    const jitter = random(-4, 4)
    let x = baseX, y = height * 0.95, a = -HALF_PI + radians(random(-6, 6)), drawn = 0
    const stack = []
    const byDepth = [] // collect segments per depth, stroke once per depth (fast)
    for (const c of s) {
      if (c === 'F') {
        if (drawn++ > total * P.growth) break
        const sway = sin(time() * 1.3 + p + stack.length * 0.6) * P.sway * stack.length * 0.1
        const nx = x + cos(a + sway) * len, ny = y + sin(a + sway) * len
        ;(byDepth[stack.length] ??= []).push(x, y, nx, ny)
        x = nx; y = ny
      } else if (c === '+') a += radians(P.angle + jitter)
      else if (c === '-') a -= radians(P.angle - jitter)
      else if (c === '[') stack.push([x, y, a])
      else if (c === ']') {
        fill(P.leaf)
        noStroke()
        circle(x, y, 3 + stack.length)
        ;[x, y, a] = stack.pop()
      }
    }
    byDepth.forEach((segs, depth) => {
      const k = depth / Math.max(1, byDepth.length - 1)
      ctx.strokeStyle = lerpColor(stem, tip, k * k).toString()
      ctx.lineWidth = Math.max(0.6, 4 - depth * 0.7)
      ctx.beginPath()
      for (let i = 0; i < segs.length; i += 4) { ctx.moveTo(segs[i], segs[i + 1]); ctx.lineTo(segs[i + 2], segs[i + 3]) }
      ctx.stroke()
    })
  }
}

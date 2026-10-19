// Clifford attractor — plain canvas 2D, no library. Points accumulate into a density
// buffer which is log tone-mapped into a three-colour ramp. Animate a–d on the timeline.
const P = params({
  a: [-1.7, -3, 3],
  b: [1.3, -3, 3],
  c: [-0.1, -3, 3],
  d: [-1.21, -3, 3],
  points: [1000000, 20000, 4000000, 10000], // per frame, per 1080×1080 pixels
  smoothing: [0.85, 0, 0.98],    // how much of the previous frame survives while the shape animates
  zoom: [0.22, 0.05, 0.5],
  exposure: [2.4, 0.3, 5],
  paper: '#07070a',
  colorA: '#c92a4d',
  colorB: '#ffd29a',
})

const canvas = document.createElement('canvas')
document.body.append(canvas)
const ctx = canvas.getContext('2d')
const W = (canvas.width = Math.round(innerWidth * devicePixelRatio))
const H = (canvas.height = Math.round(innerHeight * devicePixelRatio))
canvas.style.width = innerWidth + 'px'
canvas.style.height = innerHeight + 'px'
const density = new Float32Array(W * H)
const img = ctx.createImageData(W, H)
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))

let x = 0.1, y = 0.1, total = 0, key = ''

function frame() {
  const { a, b, c, d } = P
  const k = [a, b, c, d, P.zoom].join()
  if (k !== key) {
    // Shape changed: fade the old density instead of wiping it. A fresh sample every frame
    // is Poisson noise (sparkle); keeping some history averages it out over frames.
    for (let i = 0; i < density.length; i++) density[i] *= P.smoothing
    total *= P.smoothing
    key = k
  }

  const s = Math.min(W, H) * P.zoom
  const n = Math.round(P.points * (W * H) / (1080 * 1080)) // same points per pixel at any resolution
  total += n
  for (let i = 0; i < n; i++) {
    const nx = Math.sin(a * y) + c * Math.cos(a * x)
    const ny = Math.sin(b * x) + d * Math.cos(b * y)
    x = nx; y = ny
    const px = (x * s + W / 2) | 0, py = (y * s + H / 2) | 0
    if (px >= 0 && px < W && py >= 0 && py < H) density[py * W + px]++
  }

  const p = rgb(P.paper), A = rgb(P.colorA), B = rgb(P.colorB)
  // White point from the average density, not the single hottest pixel: the max jumps
  // around from frame to frame and made the whole image pulse.
  const lm = Math.log(1 + (total / (W * H)) * 40), g = 1 / P.exposure, data = img.data
  for (let i = 0, j = 0; i < density.length; i++, j += 4) {
    const v = density[i] ? Math.min(1, Math.pow(Math.log(density[i] + 1) / lm, g)) : 0
    const u = v < 0.5 ? v * 2 : (v - 0.5) * 2
    const from = v < 0.5 ? p : A, to = v < 0.5 ? A : B
    data[j] = from[0] + (to[0] - from[0]) * u
    data[j + 1] = from[1] + (to[1] - from[1]) * u
    data[j + 2] = from[2] + (to[2] - from[2]) * u
    data[j + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

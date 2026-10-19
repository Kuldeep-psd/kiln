// Feedback — each frame redraws the previous frame slightly zoomed, rotated and hue-shifted,
// like pointing a camera at its own monitor. Plain canvas 2D.
const P = params({
  zoom: [1.03, 0.95, 1.12],
  rotate: [0.8, -6, 6],          // degrees per frame
  hueShift: [5, 0, 40],          // degrees per frame
  decay: [0.965, 0.6, 1],
  drift: [0.25, 0, 1],
  sides: [5, 3, 12, 1],
  size: [0.16, 0.02, 0.5],
  weight: [5, 0.5, 30],
  color: '#ff5c39',
  paper: '#050507',
})

const canvas = document.createElement('canvas')
document.body.append(canvas)
const W = (canvas.width = Math.round(innerWidth * devicePixelRatio))
const H = (canvas.height = Math.round(innerHeight * devicePixelRatio))
canvas.style.width = innerWidth + 'px'
canvas.style.height = innerHeight + 'px'
const ctx = canvas.getContext('2d')
const buf = Object.assign(document.createElement('canvas'), { width: W, height: H })
const bctx = buf.getContext('2d')

function frame() {
  const t = time()
  bctx.globalCompositeOperation = 'copy'
  bctx.drawImage(canvas, 0, 0)

  ctx.fillStyle = P.paper
  ctx.fillRect(0, 0, W, H)
  ctx.save()
  ctx.translate(W / 2 + Math.sin(t * 0.7) * W * P.drift * 0.02, H / 2 + Math.cos(t * 0.53) * H * P.drift * 0.02)
  ctx.rotate((P.rotate * Math.PI) / 180)
  ctx.scale(P.zoom, P.zoom)
  ctx.globalAlpha = P.decay
  ctx.filter = `hue-rotate(${P.hueShift}deg)`
  ctx.drawImage(buf, -W / 2, -H / 2)
  ctx.restore()

  // the seed shape that gets fed back
  const R = Math.min(W, H) * P.size * (1 + 0.35 * Math.sin(t * 2.1))
  ctx.save()
  ctx.translate(W / 2, H / 2)
  ctx.rotate(t * 0.8)
  ctx.strokeStyle = P.color
  ctx.lineWidth = P.weight * devicePixelRatio
  ctx.lineJoin = 'round'
  ctx.beginPath()
  for (let i = 0; i <= P.sides; i++) {
    const a = (i / P.sides) * Math.PI * 2
    ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R)
  }
  ctx.stroke()
  ctx.restore()
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

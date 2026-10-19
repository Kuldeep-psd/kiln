// p5.js global mode works as usual. Extras: params(), time(), assets, seed.
const P = params({
  count: [12, 1, 60, 1],
  radius: [0.32, 0.05, 0.5],
  spin: [0.2, -2, 2],
  color: '#ff5c39',
})

function setup() {
  createCanvas(windowWidth, windowHeight)
}

function draw() {
  background(12)
  translate(width / 2, height / 2)
  noFill()
  stroke(P.color)
  strokeWeight(2)
  for (let i = 0; i < P.count; i++) {
    const a = (i / P.count) * TAU + time() * P.spin
    const r = width * P.radius
    circle(cos(a) * r * 0.5, sin(a) * r * 0.5, r)
  }
}

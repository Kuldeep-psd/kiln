// Kinetic type — each letter is stretched by a travelling wave.
// Drop a .ttf/.otf/.woff into Assets and it is used automatically.
const P = params({
  text: 'WORKBENCH',
  rows: [9, 1, 24, 1],
  wave: [0.55, 0, 2],
  speed: [1.2, 0, 4],
  stretch: [0.75, 0, 2],
  ink: '#f2ede4',
  accent: '#ff5c39',
  paper: '#0d0d0f',
  uppercase: true,
})

// top-level await works: the sketch starts after the font is ready
const fontFile = assets.first('font')
const family = fontFile ? await assets.font(fontFile) : 'Helvetica,Arial,sans-serif' // no spaces: p5 quotes names containing spaces

function setup() {
  createCanvas(windowWidth, windowHeight)
  textFont(family)
  textStyle(BOLD)
  textAlign(CENTER, BASELINE)
}

function draw() {
  background(P.paper)
  const str = P.uppercase ? P.text.toUpperCase() : P.text
  const rowH = height / P.rows
  textSize(10)
  const fit = (width * 0.9) / max(1, textWidth(str)) * 10
  textSize(min(fit, rowH * 1.1))
  const widths = [...str].map(c => textWidth(c))
  const total = widths.reduce((a, b) => a + b, 0)

  for (let r = 0; r < P.rows; r++) {
    let x = (width - total) / 2
    const y = (r + 1) * rowH - rowH * 0.12
    for (let i = 0; i < str.length; i++) {
      const phase = time() * P.speed - r * P.wave - i * P.wave * 0.5
      const s = 1 + sin(phase) * P.stretch * 0.5
      push()
      translate(x + widths[i] / 2, y)
      scale(1, max(0.05, s))
      fill(lerpColor(color(P.ink), color(P.accent), constrain((s - 1 - P.stretch * 0.25) / (P.stretch * 0.25 + 1e-6), 0, 1)))
      text(str[i], 0, 0)
      pop()
      x += widths[i]
    }
  }
}

// Fragment shader — the GLSL lives in shader.frag (a separate project file) and is imported as a string.
import frag from './shader.frag'

const P = params({
  scale: [2.2, 0.5, 8],
  warp: [4, 0, 10],
  speed: [0.25, 0, 2],
  colorA: '#0b0a1a',
  colorB: '#ff5c39',
  colorC: '#ffe0b5',
  grain: [0.05, 0, 0.3],
})

// p5 1.x full-screen quad: rect(0,0,w,h) has aPosition in 0..1
const vert = `
attribute vec3 aPosition;
void main() { gl_Position = vec4(aPosition.xy * 2.0 - 1.0, 0.0, 1.0); }`

let sh

function setup() {
  createCanvas(windowWidth, windowHeight, WEBGL)
  sh = createShader(vert, frag)
  noStroke()
}

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)

function draw() {
  shader(sh)
  sh.setUniform('uResolution', [width * pixelDensity(), height * pixelDensity()])
  sh.setUniform('uTime', time() * P.speed)
  sh.setUniform('uScale', P.scale)
  sh.setUniform('uWarp', P.warp)
  sh.setUniform('uSeed', (seed % 1000) * 0.137)
  sh.setUniform('uGrain', P.grain)
  sh.setUniform('uColA', rgb(P.colorA))
  sh.setUniform('uColB', rgb(P.colorB))
  sh.setUniform('uColC', rgb(P.colorC))
  rect(0, 0, width, height)
}

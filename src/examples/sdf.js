// 2D signed distance fields — shapes combined with smooth booleans, shown as contour bands.
const P = params({
  smooth: [0.12, 0, 0.4],        // smooth-union radius
  bands: [14, 1, 60],
  outline: [0.004, 0, 0.03],
  orbs: [5, 1, 9, 1],
  speed: [0.6, 0, 3],
  outside: '#101018',
  inside: '#ff5c39',
  core: '#ffd29a',
})

const frag = /* glsl */ `
precision highp float;
uniform vec2 uRes;
uniform float uTime, uK, uBands, uLine, uOrbs;
uniform vec3 uA, uB, uC;

float sdCircle(vec2 p, float r) { return length(p) - r; }
float sdBox(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  float d = sdBox(rot(uTime * 0.3) * p, vec2(0.14)) - 0.03;
  for (int i = 0; i < 9; i++) {
    if (float(i) >= uOrbs) break;
    float fi = float(i), a = fi * 6.2831 / uOrbs;
    vec2 c = vec2(cos(uTime * 0.5 + a), sin(uTime * 0.7 + a * 1.3)) * 0.3;
    d = smin(d, sdCircle(p - c, 0.05 + 0.025 * sin(uTime + fi)), uK);
  }
  float band = 0.5 + 0.5 * cos(d * uBands * 6.2831);
  vec3 col = d < 0.0 ? mix(uB, uC, band * smoothstep(0.0, -0.15, d)) : mix(uA, uA + 0.08, band) * (1.0 - 0.6 * smoothstep(0.0, 0.8, d));
  float aa = 1.5 / uRes.y;
  col = mix(col, vec3(1.0), 1.0 - smoothstep(uLine, uLine + aa, abs(d)));
  gl_FragColor = vec4(col, 1.0);
}`
const vert = 'attribute vec3 aPosition; void main() { gl_Position = vec4(aPosition.xy * 2.0 - 1.0, 0.0, 1.0); }'
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
let sh

function setup() {
  createCanvas(windowWidth, windowHeight, WEBGL)
  sh = createShader(vert, frag)
  noStroke()
}

function draw() {
  shader(sh)
  sh.setUniform('uRes', [width * pixelDensity(), height * pixelDensity()])
  sh.setUniform('uTime', time() * P.speed)
  sh.setUniform('uK', P.smooth)
  sh.setUniform('uBands', P.bands)
  sh.setUniform('uLine', P.outline)
  sh.setUniform('uOrbs', P.orbs)
  sh.setUniform('uA', rgb(P.outside))
  sh.setUniform('uB', rgb(P.inside))
  sh.setUniform('uC', rgb(P.core))
  rect(0, 0, width, height)
}

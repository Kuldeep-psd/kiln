// Reaction diffusion — Gray-Scott model on the GPU (three.js ping-pong render targets).
// The simulation grid has a fixed size, so exports at any resolution match the preview.
import * as THREE from 'three'

const P = params({
  feed: [0.0545, 0.01, 0.1],
  kill: [0.062, 0.04, 0.075],
  steps: [16, 1, 40, 1],         // simulation steps per frame
  grid: [512, 128, 1024, 64],    // re-run to apply
  zoom: [1, 0.5, 4],
  colorA: '#0b0b10',
  colorB: '#ff5c39',
  colorC: '#ffe8c2',
})
// Try: coral 0.0545/0.062 · mitosis 0.0367/0.0649 · worms 0.078/0.061 · spots 0.03/0.062

const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true })
renderer.setPixelRatio(devicePixelRatio)
renderer.setSize(innerWidth, innerHeight)
document.body.append(renderer.domElement)

const N = P.grid
const aspect = innerWidth / innerHeight
const GW = Math.round(N * Math.max(1, aspect)), GH = Math.round(N / Math.min(1, aspect))
const rt = () => new THREE.WebGLRenderTarget(GW, GH, {
  type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
  wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false,
})
let a = rt(), b = rt()

// seeded initial state: chemical B in random blobs
const init = new Float32Array(GW * GH * 4)
const blobs = Array.from({ length: 60 }, () => [Math.random() * GW, Math.random() * GH, 3 + Math.random() * 8])
for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
  const i = (y * GW + x) * 4
  init[i] = 1
  init[i + 1] = blobs.some(([bx, by, r]) => (x - bx) ** 2 + (y - by) ** 2 < r * r) ? 1 : 0
  init[i + 3] = 1
}
const initTex = new THREE.DataTexture(init, GW, GH, THREE.RGBAFormat, THREE.FloatType)
initTex.needsUpdate = true

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
const scene = new THREE.Scene().add(quad)
const vertexShader = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }'

const sim = new THREE.ShaderMaterial({
  uniforms: { state: { value: initTex }, texel: { value: new THREE.Vector2(1 / GW, 1 / GH) }, feed: { value: 0 }, kill: { value: 0 } },
  vertexShader,
  fragmentShader: /* glsl */ `
    uniform sampler2D state; uniform vec2 texel; uniform float feed, kill; varying vec2 vUv;
    void main() {
      vec2 c = texture2D(state, vUv).rg;
      vec2 lap = -c
        + 0.2 * (texture2D(state, vUv + vec2(texel.x, 0.)).rg + texture2D(state, vUv - vec2(texel.x, 0.)).rg
               + texture2D(state, vUv + vec2(0., texel.y)).rg + texture2D(state, vUv - vec2(0., texel.y)).rg)
        + 0.05 * (texture2D(state, vUv + texel).rg + texture2D(state, vUv - texel).rg
               + texture2D(state, vUv + vec2(texel.x, -texel.y)).rg + texture2D(state, vUv - vec2(texel.x, -texel.y)).rg);
      float abb = c.r * c.g * c.g;
      vec2 next = c + vec2(1.0 * lap.r - abb + feed * (1. - c.r), 0.5 * lap.g + abb - (kill + feed) * c.g);
      gl_FragColor = vec4(clamp(next, 0., 1.), 0., 1.);
    }`,
})
const show = new THREE.ShaderMaterial({
  uniforms: { state: { value: null }, zoom: { value: 1 }, ca: { value: new THREE.Color() }, cb: { value: new THREE.Color() }, cc: { value: new THREE.Color() } },
  vertexShader,
  fragmentShader: /* glsl */ `
    uniform sampler2D state; uniform float zoom; uniform vec3 ca, cb, cc; varying vec2 vUv;
    void main() {
      float v = texture2D(state, (vUv - 0.5) / zoom + 0.5).g;
      vec3 col = mix(ca, cb, smoothstep(0.08, 0.25, v));
      col = mix(col, cc, smoothstep(0.3, 0.45, v));
      gl_FragColor = vec4(col, 1.);
      #include <colorspace_fragment>
    }`,
})

renderer.setAnimationLoop(() => {
  quad.material = sim
  sim.uniforms.feed.value = P.feed
  sim.uniforms.kill.value = P.kill
  for (let i = 0; i < P.steps; i++) {
    renderer.setRenderTarget(b)
    renderer.render(scene, camera)
    ;[a, b] = [b, a]
    sim.uniforms.state.value = a.texture
  }
  renderer.setRenderTarget(null)
  quad.material = show
  show.uniforms.state.value = a.texture
  show.uniforms.zoom.value = P.zoom
  show.uniforms.ca.value.set(P.colorA)
  show.uniforms.cb.value.set(P.colorB)
  show.uniforms.cc.value.set(P.colorC)
  renderer.render(scene, camera)
})

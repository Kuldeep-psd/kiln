// Instanced field — 20k boxes in one draw call, heights from 3D Perlin noise.
import * as THREE from 'three'
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js'

const P = params({
  height: [9, 0, 30],
  frequency: [0.045, 0.005, 0.2],
  speed: [0.35, 0, 2],
  gap: [0.12, 0, 0.8],
  orbit: [0.06, -0.5, 0.5],
  tilt: [0.55, 0.1, 1.4],
  low: '#151a33',
  high: '#ff5c39',
  peak: '#ffe7c2',
  fog: '#07080c',
})
const N = 140 // grid size (re-run after changing)

const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setPixelRatio(devicePixelRatio)
renderer.setSize(innerWidth, innerHeight)
renderer.toneMapping = THREE.ACESFilmicToneMapping
document.body.append(renderer.domElement)

const scene = new THREE.Scene()
scene.fog = new THREE.Fog('#07080c', N * 0.6, N * 1.6)
const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 1, 1000)
scene.add(new THREE.HemisphereLight('#c8d4ff', '#201810', 1.2))
const sun = new THREE.DirectionalLight('#fff3e0', 2.4)
sun.position.set(1, 2, 0.6)
scene.add(sun)

const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.1 }), N * N)
mesh.setColorAt(0, new THREE.Color())
scene.add(mesh)

const perlin = new ImprovedNoise()
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3(), col = new THREE.Color()
const cLow = new THREE.Color(), cHigh = new THREE.Color(), cPeak = new THREE.Color()
const off = Math.random() * 100 // seeded

renderer.setAnimationLoop(() => {
  const t = time() * P.speed
  cLow.set(P.low); cHigh.set(P.high); cPeak.set(P.peak)
  for (let x = 0, i = 0; x < N; x++) for (let z = 0; z < N; z++, i++) {
    const n = perlin.noise(x * P.frequency + off, z * P.frequency, t) * 0.5 + 0.5
    const hgt = Math.pow(n, 2.2) * P.height + 0.1
    pos.set(x - N / 2, hgt / 2, z - N / 2)
    scl.set(1 - P.gap, hgt, 1 - P.gap)
    mesh.setMatrixAt(i, m.compose(pos, q, scl))
    const k = hgt / (P.height + 0.1)
    mesh.setColorAt(i, k < 0.5 ? col.lerpColors(cLow, cHigh, k * 2) : col.lerpColors(cHigh, cPeak, k * 2 - 1))
  }
  mesh.instanceMatrix.needsUpdate = true
  mesh.instanceColor.needsUpdate = true

  scene.background = scene.fog.color.set(P.fog)
  const a = time() * P.orbit + 0.8, r = N * 0.85
  camera.position.set(Math.sin(a) * r * Math.cos(P.tilt), Math.sin(P.tilt) * r, Math.cos(a) * r * Math.cos(P.tilt))
  camera.lookAt(0, 0, 0)
  renderer.render(scene, camera)
})

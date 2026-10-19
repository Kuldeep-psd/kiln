// Procedural 3D — noise-displaced icosphere, physical material, bloom, keyframed camera.
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createNoise4D } from 'simplex-noise' // any npm package works — fetched from esm.sh

const cam = params('Camera', {
  cameraAngle: [0, -180, 180],   // keyframed on the timeline
  cameraHeight: [0.6, -3, 3],
})
const shape = params('Shape', {
  displacement: [0.45, 0, 1.2],
  frequency: [1.4, 0.2, 4],
  flow: [0.25, 0, 2],
})
const look = params('Look', {
  color: '#ff3d1f',
  metalness: [0.05, 0, 1],
  roughness: [0.32, 0, 1],
  bloom: [0.35, 0, 2],
  wireframe: false,
})

const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setPixelRatio(devicePixelRatio)
renderer.setSize(innerWidth, innerHeight)
renderer.toneMapping = THREE.ACESFilmicToneMapping
document.body.append(renderer.domElement)

const scene = new THREE.Scene()
scene.background = new THREE.Color('#07080a')
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture
scene.environmentIntensity = 0.35
scene.fog = new THREE.Fog('#07080a', 8, 18)
const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.1, 100)

const geo = new THREE.IcosahedronGeometry(1.6, 40)
const base = geo.attributes.position.array.slice()
const mat = new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.2 })
const blob = new THREE.Mesh(geo, mat)
scene.add(blob)

const ring = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.012, 8, 256), new THREE.MeshBasicMaterial({ color: '#ffffff' }))
ring.rotation.x = Math.PI / 2.2
scene.add(ring)

const key = new THREE.DirectionalLight('#ffffff', 2)
key.position.set(4, 6, 3)
const rim = new THREE.DirectionalLight('#6a8cff', 1.5)
rim.position.set(-5, -2, -4)
scene.add(key, rim)

const composer = new EffectComposer(renderer)
composer.addPass(new RenderPass(scene, camera))
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.35, 0.5, 0.85)
composer.addPass(bloom)
composer.addPass(new OutputPass())

const noise4 = createNoise4D(Math.random) // Math.random is seeded by the workbench
const v = new THREE.Vector3()

renderer.setAnimationLoop(() => {
  const t = time() * shape.flow
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    v.fromArray(base, i * 3)
    const n = noise4(v.x * shape.frequency * 0.6, v.y * shape.frequency * 0.6, v.z * shape.frequency * 0.6, t)
    v.multiplyScalar(1 + n * shape.displacement * 0.5)
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()

  mat.color.set(look.color)
  mat.metalness = look.metalness
  mat.roughness = look.roughness
  mat.wireframe = look.wireframe
  bloom.strength = look.bloom
  ring.rotation.z = time() * 0.2

  const a = THREE.MathUtils.degToRad(cam.cameraAngle)
  camera.position.set(Math.sin(a) * 7, cam.cameraHeight, Math.cos(a) * 7)
  camera.lookAt(0, 0, 0)
  composer.render()
})

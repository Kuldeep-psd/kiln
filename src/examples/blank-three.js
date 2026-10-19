import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

const P = params({
  color: '#ff5c39',
  roughness: [0.25, 0, 1],
  speed: [0.4, 0, 3],
})

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(devicePixelRatio) // keeps exports resolution-independent
renderer.setSize(innerWidth, innerHeight)
renderer.toneMapping = THREE.ACESFilmicToneMapping
document.body.append(renderer.domElement)

const scene = new THREE.Scene()
scene.background = new THREE.Color('#0d0e11')
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 100)
camera.position.set(0, 1.2, 6)
new OrbitControls(camera, renderer.domElement)

scene.add(new THREE.HemisphereLight('#ffffff', '#202030', 1.2))
const sun = new THREE.DirectionalLight('#ffffff', 2.5)
sun.position.set(3, 5, 2)
scene.add(sun)

const material = new THREE.MeshStandardMaterial()
const mesh = new THREE.Mesh(new THREE.TorusKnotGeometry(1, 0.32, 256, 48), material)
scene.add(mesh)

renderer.setAnimationLoop(() => {
  material.color.set(P.color)
  material.roughness = P.roughness
  mesh.rotation.set(time() * P.speed, time() * P.speed * 0.7, 0)
  renderer.render(scene, camera)
})

// Model + HDR — drop a .glb/.gltf and an .hdr/.exr into Assets. Without them you get a
// chrome knot in a studio environment. GLTF animations are driven by time(), so exports are exact.
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

const P = params({
  turntable: [0.35, -3, 3],      // radians per second
  exposure: [1, 0.1, 3],
  showBackground: true,
  blur: [0.35, 0, 1],
  fov: [32, 10, 90],
  shadow: [0.35, 0, 1],
  tint: '#d8d2c8',               // fallback object colour
})

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(devicePixelRatio)
renderer.setSize(innerWidth, innerHeight)
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.shadowMap.enabled = true
document.body.append(renderer.domElement)

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(P.fov, innerWidth / innerHeight, 0.01, 100)
camera.position.set(2.6, 1.4, 3.4)
const controls = new OrbitControls(camera, renderer.domElement)
controls.enableDamping = true

const hdrName = assets.first('hdr')
const env = hdrName
  ? await assets.environment(hdrName)
  : new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture
scene.environment = env

const modelName = assets.list('model').find(n => /\.(glb|gltf)$/i.test(n))
const fallbackMat = new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.12, clearcoat: 1 })
let mixer = null
let object
if (modelName) {
  const gltf = await assets.model(modelName)
  object = gltf.scene
  if (gltf.animations.length) {
    mixer = new THREE.AnimationMixer(object)
    gltf.animations.forEach(clip => mixer.clipAction(clip).play())
  }
} else {
  object = new THREE.Mesh(new THREE.TorusKnotGeometry(0.7, 0.24, 300, 48), fallbackMat)
  console.info('Tip: drop a .glb into Assets to see it here')
}
object.traverse(o => { if (o.isMesh) o.castShadow = true })

// centre and normalise to ~2 units
const box = new THREE.Box3().setFromObject(object)
const size = box.getSize(new THREE.Vector3()).length()
object.position.sub(box.getCenter(new THREE.Vector3()))
const turntable = new THREE.Group()
turntable.add(object)
turntable.scale.setScalar(2.4 / size)
scene.add(turntable)

const light = new THREE.DirectionalLight('#ffffff', 1.5)
light.position.set(2, 5, 3)
light.castShadow = true
light.shadow.mapSize.set(2048, 2048)
light.shadow.radius = 6
scene.add(light)
const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.35 }))
floor.rotation.x = -Math.PI / 2
floor.position.y = -box.getSize(new THREE.Vector3()).y * (1.2 / size) - 0.001
floor.receiveShadow = true
scene.add(floor)

renderer.setAnimationLoop(() => {
  turntable.rotation.y = time() * P.turntable
  mixer?.setTime(time())
  renderer.toneMappingExposure = P.exposure
  scene.background = P.showBackground ? env : null
  scene.backgroundBlurriness = P.blur
  floor.material.opacity = P.shadow
  fallbackMat.color.set(P.tint)
  if (camera.fov !== P.fov) { camera.fov = P.fov; camera.updateProjectionMatrix() }
  controls.update()
  renderer.render(scene, camera)
})

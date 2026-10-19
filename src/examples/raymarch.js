// Raymarching — an SDF scene rendered in a full-screen three.js shader:
// smooth-unioned metaballs + torus, soft shadows, ambient occlusion, fog. `orbit` is keyframed.
import * as THREE from 'three'

const P = params({
  orbit: [0, 0, 360],
  height: [1.4, 0.2, 4],
  distance: [5.5, 3, 10],
  blend: [0.45, 0.01, 1],
  colorA: '#ff5c39',
  colorB: '#ffd29a',
  sky: '#1a1c2c',
  floor: '#d9d4cc',
})

const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true })
renderer.setPixelRatio(devicePixelRatio)
renderer.setSize(innerWidth, innerHeight)
document.body.append(renderer.domElement)

const uniforms = {
  uRes: { value: new THREE.Vector2() }, uTime: { value: 0 }, uK: { value: 0 },
  uCam: { value: new THREE.Vector3() },
  uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uFloor: { value: new THREE.Color() },
}

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: /* glsl */ `
    uniform vec2 uRes; uniform float uTime, uK; uniform vec3 uCam, uA, uB, uSky, uFloor;

    float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
    float sdTorus(vec3 p, vec2 t) { return length(vec2(length(p.xz) - t.x, p.y)) - t.y; }

    vec2 map(vec3 p) {
      float s = sdTorus(p - vec3(0., 0.1, 0.), vec2(1.1, 0.22));
      for (int i = 0; i < 5; i++) {
        float fi = float(i);
        vec3 c = vec3(sin(uTime * 0.6 + fi * 1.7) * 1.2, 0.35 + 0.55 * sin(uTime * 0.9 + fi * 2.1), cos(uTime * 0.5 + fi * 1.3) * 1.2);
        s = smin(s, length(p - c) - 0.38, uK);
      }
      float fl = p.y + 0.9;
      return fl < s ? vec2(fl, 0.) : vec2(s, 1.);
    }
    vec3 normal(vec3 p) {
      const vec2 e = vec2(1e-3, -1e-3);
      return normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x);
    }
    float shadow(vec3 ro, vec3 rd) {
      float res = 1., t = 0.02;
      for (int i = 0; i < 64; i++) { float h = map(ro + rd * t).x; res = min(res, 10. * h / t); t += clamp(h, 0.01, 0.2); if (res < 0.001 || t > 8.) break; }
      return clamp(res, 0., 1.);
    }
    float ao(vec3 p, vec3 n) {
      float o = 0., s = 1.;
      for (int i = 1; i <= 5; i++) { float h = 0.03 * float(i); o += (h - map(p + n * h).x) * s; s *= 0.8; }
      return clamp(1. - 3. * o, 0., 1.);
    }
    void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
      vec3 ro = uCam, ta = vec3(0., 0.1, 0.);
      vec3 f = normalize(ta - ro), r = normalize(cross(f, vec3(0, 1, 0))), u = cross(r, f);
      vec3 rd = normalize(uv.x * r + uv.y * u + 1.6 * f);
      vec3 col = mix(uSky * 1.4, uSky * 0.4, clamp(rd.y * 2. + 0.3, 0., 1.));
      float t = 0.; vec2 h;
      for (int i = 0; i < 160; i++) { h = map(ro + rd * t); if (h.x < 1e-4 * t || t > 30.) break; t += h.x; }
      if (t < 30.) {
        vec3 p = ro + rd * t, n = normal(p), l = normalize(vec3(0.6, 0.9, 0.4));
        float dif = clamp(dot(n, l), 0., 1.) * shadow(p + n * 0.01, l), occ = ao(p, n);
        float fre = pow(clamp(1. + dot(n, rd), 0., 1.), 3.);
        float spe = pow(clamp(dot(reflect(rd, n), l), 0., 1.), 32.);
        vec3 alb = h.y < 0.5 ? uFloor * (0.85 + 0.15 * mod(floor(p.x * 2.) + floor(p.z * 2.), 2.)) : mix(uA, uB, clamp(p.y * 0.6 + 0.4, 0., 1.));
        col = alb * (dif * 1.2 + 0.25 * occ * uSky * 2.) + spe * dif * 0.6 + fre * occ * uSky * 0.8;
        col = mix(col, uSky * 0.6, 1. - exp(-0.004 * t * t * t));
      }
      col = pow(col, vec3(0.4545));
      gl_FragColor = vec4(col, 1.);
    }`,
})
const scene = new THREE.Scene().add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material))
const camera = new THREE.Camera()

renderer.setAnimationLoop(() => {
  renderer.getDrawingBufferSize(uniforms.uRes.value)
  uniforms.uTime.value = time()
  uniforms.uK.value = P.blend
  const a = THREE.MathUtils.degToRad(P.orbit)
  uniforms.uCam.value.set(Math.sin(a) * P.distance, P.height, Math.cos(a) * P.distance)
  uniforms.uA.value.set(P.colorA)
  uniforms.uB.value.set(P.colorB)
  uniforms.uSky.value.set(P.sky)
  uniforms.uFloor.value.set(P.floor)
  renderer.render(scene, camera)
})

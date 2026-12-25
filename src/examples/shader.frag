// Domain-warped fbm (after Inigo Quilez, https://iquilezles.org/articles/warp). Resolution-independent: uv is normalised by height.
precision highp float;

uniform vec2 uResolution;
uniform float uTime, uScale, uWarp, uSeed, uGrain;
uniform vec3 uColA, uColB, uColC;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 6; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
  return v;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y * uScale + uSeed;
  vec2 q = vec2(fbm(uv + 0.1 * uTime), fbm(uv + vec2(5.2, 1.3)));
  vec2 r = vec2(fbm(uv + uWarp * q + vec2(1.7, 9.2) + 0.15 * uTime), fbm(uv + uWarp * q + vec2(8.3, 2.8) + 0.126 * uTime));
  float f = fbm(uv + uWarp * r);

  vec3 col = mix(uColA, uColB, clamp(f * f * 3.0, 0.0, 1.0));
  col = mix(col, uColC, clamp(length(q) * 0.7 - 0.2, 0.0, 1.0) * f);
  col = mix(col, uColA, clamp(abs(r.x - 0.5), 0.0, 1.0) * 0.6);
  col *= 0.4 + 1.4 * (f * f * f + 0.6 * f * f + 0.5 * f);
  col += (hash(gl_FragCoord.xy + uTime) - 0.5) * uGrain;
  gl_FragColor = vec4(col, 1.0);
}

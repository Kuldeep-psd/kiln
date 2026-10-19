import type { Tracks } from './params'

const src = import.meta.glob('./examples/*', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const file = (name: string) => src['./examples/' + name] ?? `// missing example file ${name}`

export type Template = {
  id: string
  title: string
  group: string
  tag: string
  description: string
  size: [number, number]
  main: string
  files: Record<string, string>
  duration?: number
  tracks?: Tracks
}

const ex = (id: string, title: string, group: string, tag: string, description: string, size: [number, number], extra: Partial<Template> = {}): Template =>
  ({ id, title, group, tag, description, size, main: 'sketch.js', files: { 'sketch.js': file(id + '.js') }, ...extra })

const G2 = '2D generative', SIM = 'Simulation', IMG = 'Image & video', SH = 'Shaders', D3 = '3D'

export const examples: Template[] = [
  ex('flow-field', 'Flow field', G2, 'p5', 'Thousands of particles tracing a noise field', [1080, 1350]),
  ex('particles', 'Particle system', G2, 'p5', 'Emitters, forces and additive glow', [1080, 1080]),
  ex('noise-ridges', 'Noise ridges', G2, 'p5', 'Layered noise landscape lines', [1080, 1350]),
  ex('attractor', 'Strange attractor', G2, 'canvas', 'Millions of points of a Clifford attractor, tone-mapped', [1080, 1080], {
    tracks: { a: [{ t: 0, v: -1.7, ease: 'smooth' }, { t: 10, v: -1.4, ease: 'smooth' }] },
  }),
  ex('voronoi', 'Voronoi relaxation', G2, 'p5 + npm', "Lloyd-relaxed Voronoi cells via d3-delaunay from npm", [1080, 1080]),
  ex('l-system', 'L-system garden', G2, 'p5', 'Grammar-grown plants with animated growth', [1080, 1350]),
  ex('recursive', 'Recursive subdivision', G2, 'p5', 'Recursive geometry with seeded colour', [1080, 1080]),
  ex('superformula', 'Procedural forms', G2, 'p5', 'Superformula shapes layered into an organism', [1080, 1080], {
    tracks: { m: [{ t: 0, v: 3, ease: 'smooth' }, { t: 5, v: 7, ease: 'smooth' }, { t: 10, v: 3, ease: 'smooth' }] },
  }),
  ex('typography', 'Kinetic type', G2, 'p5', 'Wave-driven typography — drop a font into Assets to use it', [1080, 1350]),
  ex('data', 'Data-driven radial', G2, 'p5 + json', 'Draws a radial chart from data.json (edit the data)', [1080, 1080], {
    files: { 'sketch.js': file('data.js'), 'data.json': file('data.json') },
  }),
  ex('boids', 'Boids', SIM, 'p5', 'Flocking: separation, alignment, cohesion', [1920, 1080]),
  ex('reaction-diffusion', 'Reaction diffusion', SIM, 'three', 'Gray-Scott on the GPU with ping-pong framebuffers', [1080, 1080]),
  ex('cellular', 'Cellular automata', SIM, 'p5', 'Elementary CA rules as woven textiles', [1080, 1350]),
  ex('displacement', 'Image displacement', IMG, 'p5', 'Noise-displaced image slices — uses your first image asset', [1080, 1350]),
  ex('pixel-sort', 'Pixel sorting', IMG, 'p5', 'Threshold-based pixel sorting', [1080, 1350]),
  ex('halftone', 'Halftone', IMG, 'p5', 'Rotated-grid CMY halftone from an image', [1080, 1350]),
  ex('feedback', 'Feedback', IMG, 'canvas', 'Video-feedback zoom/rotate tunnel', [1080, 1080]),
  ex('slit-scan', 'Slit-scan video', IMG, 'p5', 'Time-displaced video — uses your first video asset', [1920, 1080]),
  ex('shader', 'Fragment shader', SH, 'p5 + glsl', 'Domain-warped fbm in a separate .frag file', [1080, 1350], {
    files: { 'sketch.js': file('shader.js'), 'shader.frag': file('shader.frag') },
  }),
  ex('sdf', '2D SDF', SH, 'glsl', 'Signed distance fields with smooth booleans', [1080, 1080]),
  ex('raymarch', 'Raymarching', SH, 'three', 'Raymarched SDF scene with soft shadows', [1920, 1080], {
    tracks: { orbit: [{ t: 0, v: 0, ease: 'linear' }, { t: 10, v: 360, ease: 'linear' }] },
  }),
  ex('procedural-3d', 'Procedural 3D', D3, 'three', 'Displaced geometry, physical materials, bloom, animated camera', [1920, 1080], {
    tracks: { cameraAngle: [{ t: 0, v: 0, ease: 'smooth' }, { t: 10, v: 120, ease: 'smooth' }] },
  }),
  ex('instances', 'Instanced field', D3, 'three', '20k instanced meshes driven by noise', [1920, 1080]),
  ex('model', 'Model + HDR', D3, 'three', 'Drop a .glb and an .hdr into Assets — orbit, PBR, tone mapping', [1920, 1080]),
]

export const templates = {
  p5: ex('blank-p5', 'Untitled p5', '', '', '', [1080, 1080]),
  three: ex('blank-three', 'Untitled three', '', '', '', [1920, 1080]),
}

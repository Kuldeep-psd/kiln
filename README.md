# Workbench

A browser-based creative-coding workbench: write a sketch, see it live, tweak it in the inspector, keyframe it on the timeline, and export it at high resolution. It's a static web app with no backend. Projects and assets are stored in your browser (IndexedDB).

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static output in dist/
```

**Deploy to Vercel:** import the repo (Vercel detects Vite: build `npm run build`, output `dist`), or run `npx vercel`. No env vars or server needed.

## Writing sketches

The entry file (★) runs as an ES module inside a sandboxed iframe.

- **p5.js 1.11** global mode works as-is (`setup`, `draw`, `preload`, events). Pasted p5 sketches run unchanged, and `loadImage('assets/photo.jpg')` finds `photo.jpg` in Assets.
- **three.js r186**: `import * as THREE from 'three'`, addons via `three/addons/...`.
- **Any npm package**: `import { Delaunay } from 'd3-delaunay'` loads from esm.sh, sharing the same three.js instance.
- **Project files**: import them with `import { f } from './utils'`, `import frag from './shader.frag'` (string) or `import data from './data.json'`. `.ts` files are transpiled.

Extra globals:

```js
const P = params({
  count: [5000, 100, 20000, 1],  // [value, min, max, step] → slider
  speed: 1.2,                    // number box
  color: '#ff5c39',              // colour picker
  trails: true,                  // checkbox
  mode: ['flow', 'curl'],        // dropdown
})
P.count            // live value: inspector edits and keyframes show up here

time()             // timeline seconds; deterministic during export
seed               // Math.random, p5 random() and noise() are seeded with this

assets.url('photo.jpg')           // blob URL, works with any loader
await assets.image('photo.jpg')   // HTMLImageElement
assets.video('clip.mp4')          // muted looping <video>, seeked frame by frame during export
await assets.font('Inter.ttf')    // returns the CSS family name
await assets.model('object.glb')  // GLTF
await assets.environment('studio.hdr')
assets.first('image')             // first image in Assets
```

For resolution-independent output, respect `devicePixelRatio`. p5 does this by default. In three.js, call `renderer.setPixelRatio(devicePixelRatio)`.

## Motion

Click ◆ next to a parameter to keyframe it at the playhead. Once a parameter has a track, any edit made at another time adds a keyframe there (auto-key). You can drag keyframes, double-click a lane to add one, and change easing (smooth, linear, hold) per keyframe. Procedural animation in code keeps working as normal.

## Export

**Export → format & size → Render.** The sketch is re-run in a hidden iframe on a virtual clock, with `performance.now`, `requestAnimationFrame` and `Date.now` patched. It is stepped frame by frame at the target pixel density and encoded with WebCodecs ([mediabunny](https://mediabunny.dev)). Formats: PNG, JPEG, WebP, MP4 (H.264/HEVC/AV1), WebM (VP9/AV1), transparent WebM (VP9 alpha) and a PNG-sequence `.zip`. Frames before the start time are simulated, so particle trails and simulations come out the way they look in the preview.

## Keys

`⌘↵` / `⌘S` run · `⌘R` new seed · `Space` play/pause · `⌫` delete the selected keyframe

Panels: `⌘1` sidebar · `⌘E` code · `⌘J` timeline · `⌘I` parameters · `⌘\` focus (canvas only, `Esc` to leave). Your layout is remembered between visits.

To scrub a number, drag its label (parameters, Duration, W/H/Seed). Hold `Shift` for fine steps and `Alt` for coarse ones. Use `params('Camera', {...})` to group parameters into collapsible sections.

## Limits

- The sketch shares the page's main thread. An infinite loop freezes the tab. Code is autosaved before every run, and after a reload the workbench skips autorun if the last run never started.
- Video export has no audio track.
- `setTimeout`/`setInterval`-driven animation isn't virtualised during export. Use `time()` or `requestAnimationFrame` instead.
- Video encoding depends on the browser's WebCodecs support. Chrome and Edge support all formats.
- p5, three.js and npm imports load from jsdelivr and esm.sh, so you need a network connection.

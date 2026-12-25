# Writing sketches

The file marked **main** runs first, as an ES module. Everything here is also in the editor's autocomplete.

## Libraries and files

- **p5.js 1.11.** `setup`, `draw`, `preload` and the mouse and keyboard functions work as usual.
- **three.js r186.** `import * as THREE from 'three'`, with addons from `three/addons/...`.
- **npm packages.** `import { Delaunay } from 'd3-delaunay'` loads from esm.sh. Packages that use three.js share the same copy.
- **Your own files.** `import { f } from './utils'`, `import frag from './shader.frag'` (a string) or `import data from './data.json'`. TypeScript files work too.

## Controls

| In the code | You get |
| --- | --- |
| `count: [400, 10, 2000, 1]` | A slider: value, minimum, maximum, step |
| `speed: 1.2` | A number box |
| `ink: '#ff5c39'` | A colour picker |
| `trails: true` | A switch |
| `mode: ['flow', 'curl']` | A dropdown |
| `title: 'Hello'` | A text box |

`params('Camera', { ... })` puts a set of controls in its own section.

To scrub a number, drag its label. Hold `Shift` for finer steps or `Alt` for bigger ones.

## Images, video, fonts and models

Drop files anywhere on the page. Click one in the sidebar to copy the line that loads it.

```js
await assets.image('photo.jpg')          // an <img>
assets.video('clip.mp4')                 // a muted, looping <video>, stepped frame by frame in exports
await assets.font('Inter.ttf')           // the font's CSS name
await assets.model('object.glb')         // a glTF model for three.js
await assets.environment('studio.hdr')   // lighting for three.js
assets.url('anything.bin')               // an address any loader can use
assets.first('image')                    // the name of the first image you added
```

p5's own loaders find them as well: `loadImage('photo.jpg')` works.

## Seed and time

`seed` drives `Math.random`, and p5's `random()` and `noise()`. The same seed gives the same picture. `time()` is the position on the timeline in seconds, and `duration` is its length.

## Keyframes

Click the diamond next to a control to add a keyframe at the playhead. From then on, changing that value at another time adds a keyframe there. Drag keyframes to move them, double-click a lane to add one, and choose smooth, linear or hold for each.

## Sharp exports

Exports raise `devicePixelRatio` instead of stretching the picture. p5 follows it already. In three.js, call `renderer.setPixelRatio(devicePixelRatio)`.

| Format | |
| --- | --- |
| PNG, JPEG, WebP | One frame, at the time you choose |
| MP4 | H.264, or HEVC, AV1 or VP9 where the browser can't encode H.264 at that size |
| WebM | VP9, AV1 or VP8, with a transparent version |
| PNG sequence | A `.zip` with one file per frame |

## Shortcuts

Use `Ctrl` in place of `⌘` on Windows and Linux.

| Keys | |
| --- | --- |
| `⌘↵` or `⌘S` | Run |
| `⌘R` | New seed |
| `Space` | Play or pause |
| `⌫` | Delete the selected keyframe |
| `⌘1` `⌘E` `⌘J` `⌘I` | Show or hide the sidebar, code, timeline or controls |
| `⌘\` | Show only the canvas. `Esc` leaves |

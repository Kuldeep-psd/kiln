# Kiln

Creative coding in one view: the code, a control for every value, a timeline and the export, around the thing you're making.

**[Open Kiln](https://kiln-sketch.vercel.app)**, or read [how it was designed](https://www.kuldes.com/project/kiln).

![Kiln with a 3D sketch open: the code on the left, a red displaced sphere in the middle, its sliders on the right and a timeline underneath, playing.](docs/demo.gif)

1. **Write a sketch.** Use p5.js, three.js, GLSL or a plain canvas. Sketches written for p5 run as they are, and any npm package can be imported by name.
2. **Turn values into controls.** Wrap them in `params()` and each one gets a slider, colour picker, dropdown or switch.
3. **Animate them.** Click the diamond next to a control to add a keyframe, then change the value at another time.
4. **Export it.** Kiln runs the sketch again off screen, one frame at a time, so what you save has the same seed and motion as the preview, at up to 16,384 pixels wide.

| Procedural forms | Strange attractor | Voronoi relaxation | Reaction diffusion |
| --- | --- | --- | --- |
| ![Thin gold lines twisting into a three-pointed form](docs/procedural-forms.webp) | ![Fine glowing threads folding over each other](docs/strange-attractor.webp) | ![Coloured cells packed together like foam](docs/voronoi-relaxation.webp) | ![A maze-like pattern grown by a chemical simulation](docs/reaction-diffusion.webp) |

These four are among the 24 examples in the app, which also cover boids, L-systems, pixel sorting, halftones, slit-scan video, raymarching and 3D models. Opening one makes a copy that is yours to edit.

There is no account and no server. Projects and the files you add stay in your browser.

## Run it

You need Node.js 22.12 or later.

```bash
npm install
npm run dev
```

Open http://localhost:5173. `npm run build` writes a static site to `dist`, which any static host can serve.

## Write a sketch

```js
const P = params({
  count: [400, 10, 2000, 1],   // [value, min, max, step] makes a slider
  spin: 0.4,                   // a number box
  ink: '#ff5c39',              // a colour picker
  trails: true,                // a switch
  shape: ['dots', 'lines'],    // a dropdown
})

function setup() {
  createCanvas(windowWidth, windowHeight)
}

function draw() {
  background(9, P.trails ? 20 : 255)
  translate(width / 2, height / 2)
  stroke(P.ink)
  strokeWeight(4)
  for (let i = 0; i < P.count; i++) {
    const a = i * 2.4 + time() * P.spin, r = sqrt(i / P.count) * width * 0.45
    const x = cos(a) * r, y = sin(a) * r
    P.shape === 'dots' ? point(x, y) : line(x, y, x * 0.96, y * 0.96)
  }
}
```

Reading `P.count` always gives the current value, whether it came from the code, a control or a keyframe. `time()` is the position on the timeline in seconds.

[Writing sketches](docs/writing-sketches.md) covers the rest: libraries and imports, images, video, fonts and 3D models, grouping controls, keyframes, and every keyboard shortcut.

## How it works

A sketch runs in its own iframe. Before it starts, Kiln replaces `Math.random` with a seeded version, and passes in `params()`, `time()` and `assets`.

For an export, Kiln opens a second, hidden iframe and also replaces the clock: `performance.now`, `Date.now` and `requestAnimationFrame` only move when Kiln steps them. Each frame can take as long as it needs, because the sketch can't tell. Kiln draws it at the size you asked for, then encodes it with the browser's own WebCodecs. Frames before your start time are simulated too, so trails and simulations look as they did in the preview.

## Where things are

| Path | |
| --- | --- |
| `src/runner.ts` | Builds a sketch's files into modules and starts its iframe |
| `src/runtime.js` | Runs inside the iframe: the seed, the clock, `params()`, `time()` and `assets` |
| `src/export.ts` | Steps the hidden copy frame by frame and encodes the result |
| `src/params.ts` | What each kind of control is, and the values between keyframes |
| `src/ui.ts` | The controls panel and the timeline |
| `src/editor.ts` | The code editor, and TypeScript to JavaScript |
| `src/main.ts` | Projects, files, the toolbar, shortcuts and the export window |
| `src/db.ts` | Saving in the browser |
| `src/examples.ts`, `src/examples/` | The examples and the two blank starting points |

## Limits

- Projects are saved in one browser, at one web address. Clearing that site's data deletes them.
- A sketch can reach the page around it, so only run code you trust.
- An infinite loop freezes the tab. Your code is saved before each run, and after a reload Kiln waits for you to press Run.
- Exported video has no sound.
- Animation driven by `setTimeout` or `setInterval` won't match in an export. Use `time()` or `requestAnimationFrame`.
- Which video formats work depends on the browser. Chrome and Edge support the most.
- It is made for a computer. On a phone you can watch and export a sketch, but not edit it.
- You need to be online: p5.js, three.js and npm packages load from jsDelivr and esm.sh.

## Credits

Built with [Monaco](https://microsoft.github.io/monaco-editor/) (MIT), [Mediabunny](https://mediabunny.dev) (MPL-2.0), [client-zip](https://github.com/Touffy/client-zip) (MIT) and [Lucide](https://lucide.dev) icons (ISC). Sketches run on [p5.js](https://p5js.org) (LGPL-2.1) and [three.js](https://threejs.org) (MIT). The typefaces are [Inter](https://rsms.me/inter/) and [JetBrains Mono](https://www.jetbrains.com/lp/mono/). The fragment shader example follows Inigo Quilez's article on [domain warping](https://iquilezles.org/articles/warp).

## Licence

[MIT](LICENSE), copyright Kuldeep Singh. Libraries, icons and typefaces keep their own licences.

Made by [Kuldeep Singh](https://kuldes.com).

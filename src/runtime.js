// Runs inside the sketch iframe (same origin). `frameElement.__cw` is the host bridge set by runner.ts.
;(() => {
  const cw = window.frameElement.__cw

  // Resolution independence: sketches that respect devicePixelRatio (p5 default, three setPixelRatio) render at export scale.
  Object.defineProperty(window, 'devicePixelRatio', { get: () => cw.dpr, configurable: true })

  // Seeded Math.random (mulberry32) so preview and export produce the same artwork.
  let s = cw.seed >>> 0
  Math.random = () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  // Virtual clock for export: time only advances when the host steps a frame.
  if (cw.virtual) {
    let now = 0, id = 0
    const t0 = Date.now(), queue = new Map()
    performance.now = () => now
    Date.now = () => t0 + now
    window.requestAnimationFrame = f => (queue.set(++id, f), id)
    window.cancelAnimationFrame = i => queue.delete(i)
    cw.flush = ms => {
      now = ms
      const cbs = [...queue.values()]
      queue.clear()
      for (const f of cbs) f(now)
    }
    cw.pending = () => queue.size
  }

  for (const level of ['log', 'info', 'warn', 'error']) {
    const orig = console[level].bind(console)
    console[level] = (...args) => { orig(...args); cw.log(level, args) }
  }
  addEventListener('error', e => cw.error(e.error ?? e.message, e.filename, e.lineno, e.colno))
  addEventListener('unhandledrejection', e => cw.error(e.reason))

  // ---- assets -------------------------------------------------------------
  const find = name => {
    if (typeof name !== 'string') return
    if (cw.urls[name]) return cw.urls[name]
    if (/^[a-z]+:/i.test(name)) return // absolute URL, leave alone
    return cw.urls[name.split(/[?#]/)[0].split('/').pop()]
  }
  const resolve = p => find(p) ?? p
  const url = name => {
    const u = find(name)
    if (!u) throw new Error(`Asset "${name}" not found — add it in the Assets panel.`)
    return u
  }
  const videos = new Set()
  const three = () => import('three')
  const list = kind => Object.keys(cw.kinds).filter(n => !kind || cw.kinds[n] === kind)

  window.assets = {
    url, has: n => !!find(n), list, first: kind => list(kind)[0],
    image: n => new Promise((res, rej) => {
      const img = new Image()
      img.onload = () => res(img)
      img.onerror = () => rej(new Error(`Could not load image "${n}"`))
      img.src = url(n)
    }),
    video(n, { loop = true, muted = true } = {}) {
      const v = Object.assign(document.createElement('video'), { src: url(n), loop, muted, playsInline: true })
      videos.add(v)
      if (!cw.virtual) v.play().catch(() => {})
      return v
    },
    audio: n => new Audio(url(n)),
    text: n => fetch(url(n)).then(r => r.text()),
    json: n => fetch(url(n)).then(r => r.json()),
    buffer: n => fetch(url(n)).then(r => r.arrayBuffer()),
    async font(n) {
      const family = n.replace(/\.[^.]+$/, '')
      const face = await new FontFace(family, `url(${url(n)})`).load()
      document.fonts.add(face)
      return family
    },
    async texture(n) {
      const T = await three()
      const tex = await new T.TextureLoader().loadAsync(url(n))
      tex.colorSpace = T.SRGBColorSpace
      return tex
    },
    async model(n) {
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
      return new GLTFLoader().loadAsync(url(n))
    },
    async environment(n) {
      const T = await three()
      const { HDRLoader } = await import('three/addons/loaders/HDRLoader.js')
      const { EXRLoader } = await import('three/addons/loaders/EXRLoader.js')
      const tex = await (/\.exr$/i.test(n) ? new EXRLoader() : /\.hdr$/i.test(n) ? new HDRLoader() : new T.TextureLoader()).loadAsync(url(n))
      tex.mapping = T.EquirectangularReflectionMapping
      return tex
    },
  }

  // Let plain relative paths (`loadImage('photo.jpg')`, `fetch('data.json')`) find project assets.
  const fetch0 = window.fetch
  window.fetch = (u, o) => fetch0(resolve(u), o)
  const patchP5 = () => {
    // p5 rounds density up (Math.ceil); use the exact value so the canvas matches the displayed /
    // exported pixels instead of being downsampled (which aliases and shimmers on fine detail).
    window.p5.prototype.registerMethod('init', function () {
      const inst = this instanceof window.p5 ? this : window.p5.instance // global mode calls hooks on window
      if (inst) inst._pixelDensity = window.devicePixelRatio
    })
    for (const m of ['loadImage', 'loadJSON', 'loadStrings', 'loadTable', 'loadXML', 'loadBytes', 'loadFont',
      'loadModel', 'loadShader', 'createVideo', 'createAudio', 'createImg', 'loadSound']) {
      const orig = window.p5.prototype[m]
      if (orig) window.p5.prototype[m] = function (p, ...rest) {
        return orig.call(this, Array.isArray(p) ? p.map(resolve) : resolve(p), ...rest)
      }
    }
  }

  // ---- sketch API ---------------------------------------------------------
  window.params = (a, b) => (typeof a === 'string' ? cw.params(b, a) : cw.params(a)) // params('Group', {...}) or params({...})
  window.time = () => cw.time()
  window.seed = cw.seed
  window.duration = cw.duration

  // The largest visible canvas is "the artwork".
  cw.canvas = () => [...document.querySelectorAll('canvas')]
    .filter(c => c.checkVisibility?.() ?? true)
    .sort((a, b) => b.width * b.height - a.width * a.height)[0]

  let started = false
  cw.isReady = () => {
    if (!started || !cw.canvas()) return false
    const inst = window.p5?.instance
    return inst ? inst._setupDone : true
  }

  const seek = (v, t) => new Promise(res => {
    const go = () => {
      v.pause()
      const target = v.duration ? t % v.duration : 0
      if (Math.abs(v.currentTime - target) < 1e-4) return res()
      v.addEventListener('seeked', res, { once: true })
      v.currentTime = target
    }
    v.readyState >= 1 ? go() : v.addEventListener('loadedmetadata', go, { once: true })
    setTimeout(res, 3000) // never hang an export on a broken video
  })

  // Export step: sync video, advance clock, run one frame, hand the canvas to the host
  // synchronously (before the WebGL drawing buffer is cleared).
  cw.step = async (ms, onFrame) => {
    const all = new Set([...videos, ...document.querySelectorAll('video')])
    await Promise.all([...all].map(v => seek(v, cw.time())))
    cw.flush(ms)
    onFrame(cw.canvas())
  }

  window.__cwBoot = () => {
    if (window.p5) {
      patchP5()
      if (cw.virtual) window.p5.disableFriendlyErrors = true
    }
    const script = document.createElement('script')
    script.type = 'module'
    script.src = cw.entry
    document.head.append(script)
  }

  window.__cwStarted = () => {
    // Before the load event, p5 starts global mode by itself; after it (top-level await), we start it.
    if (document.readyState === 'complete' && (window.setup || window.draw) && window.p5 && !window.p5.instance) new window.p5()
    started = true
  }
})()

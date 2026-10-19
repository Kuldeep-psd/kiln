// Host side of the sketch sandbox: builds the module graph, creates the iframe, exposes the bridge.
import runtime from './runtime.js?raw'

const P5_URL = 'https://cdn.jsdelivr.net/npm/p5@1.11.13/lib/p5.min.js'
const THREE = 'https://cdn.jsdelivr.net/npm/three@0.186.1/'
const IMPORT_MAP = JSON.stringify({
  imports: {
    three: THREE + 'build/three.module.js',
    'three/webgpu': THREE + 'build/three.webgpu.js',
    'three/tsl': THREE + 'build/three.tsl.js',
    'three/addons/': THREE + 'examples/jsm/',
    'three/': THREE,
  },
})
const P5_FNS = ('preload setup draw windowResized mousePressed mouseReleased mouseClicked mouseMoved mouseDragged ' +
  'mouseWheel doubleClicked keyPressed keyReleased keyTyped touchStarted touchMoved touchEnded').split(' ')
// Appended to the entry module: p5 global mode needs its callbacks on window, then the runtime starts p5.
const FOOTER = '\n;' + P5_FNS.map(n => `if (typeof ${n} === 'function') window.${n} = ${n};`).join('') + 'window.__cwStarted();'
const IMPORT_RE = /(\bfrom\s*|\bimport\s*\(?\s*)(['"])([^'"\n]+)\2/g

export type LogFn = (level: string, text: string, where?: { file: string; line: number }) => void

export interface SessionOptions {
  files: Record<string, string> // already transpiled to JS
  entry: string
  urls: Record<string, string> // asset name → blob URL
  kinds: Record<string, string>
  size: [number, number]
  dpr: number
  seed: number
  duration: number
  virtual: boolean
  container: HTMLElement
  params: (schema: Record<string, unknown>, group?: string) => Record<string, unknown>
  time: () => number
  log: LogFn
}

export type Session = ReturnType<typeof startSession>

function buildModules(files: Record<string, string>, entry: string) {
  const urls: Record<string, string> = {}
  const names: Record<string, string> = {}
  const lookup = (spec: string) => {
    const b = spec.split('/').pop()!
    return [b, b + '.js', b + '.ts', b.replace(/\.js$/, '.ts')].find(n => n in files)
  }
  const build = (name: string): string => {
    if (urls[name]) return urls[name]
    let code = files[name]
    if (/\.(m?js|ts)$/.test(name)) {
      code = code.replace(IMPORT_RE, (m, pre, q, spec: string) => {
        if (/^\.\.?\//.test(spec)) { const f = lookup(spec); return f ? pre + q + build(f) + q : m }
        if (/^(three($|\/)|https?:|blob:|data:)/.test(spec)) return m
        // any other bare specifier comes from npm via esm.sh, sharing our copy of three
        return pre + q + `https://esm.sh/${spec}${spec.includes('?') ? '&' : '?'}external=three` + q
      })
    } else {
      code = 'export default ' + (/\.json$/.test(name) ? code : JSON.stringify(code))
    }
    if (name === entry) code += FOOTER
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
    urls[name] = url
    names[url] = name
    return url
  }
  return { entry: build(entry), names, revoke: () => Object.keys(names).forEach(URL.revokeObjectURL) }
}

const fmt = (a: any): string => {
  if (typeof a === 'string') return a
  if (a?.stack) return String(a.stack)
  try { return JSON.stringify(a) ?? String(a) } catch { return String(a) }
}

export function startSession(o: SessionOptions) {
  const mods = buildModules(o.files, o.entry)
  const clean = (s: string) => Object.entries(mods.names).reduce((acc, [url, name]) => acc.split(url).join(name), s)
  let failure: string | null = null

  const cw: any = {
    dpr: o.dpr, seed: o.seed, virtual: o.virtual, duration: o.duration,
    urls: o.urls, kinds: o.kinds, entry: mods.entry,
    params: o.params, time: o.time,
    log: (level: string, args: unknown[]) => o.log(level, clean(args.map(fmt).join(' '))),
    error: (err: unknown, file?: string, line?: number) => {
      const text = clean(fmt(err))
      failure ??= text
      const name = file && mods.names[file.split('#')[0]]
      o.log('error', text, name && line ? { file: name, line } : undefined)
    },
  }
  const usesP5 = Object.values(o.files).some(c => /\b(setup|draw)\s*(=|\()|\bp5\b/.test(c))
  const iframe = document.createElement('iframe') as HTMLIFrameElement & { __cw: unknown }
  iframe.__cw = cw
  iframe.style.width = o.size[0] + 'px'
  iframe.style.height = o.size[1] + 'px'
  iframe.setAttribute('allow', 'camera; microphone; autoplay')
  iframe.srcdoc = `<!doctype html><html><head><meta charset="utf-8">
<style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:transparent}canvas{display:block}</style>
<script type="importmap">${IMPORT_MAP}</script>
<script>${runtime}</script>
${usesP5 ? `<script src="${P5_URL}"></script>` : ''}
<script>__cwBoot()</script></head><body></body></html>`
  o.container.append(iframe)

  const ready = new Promise<HTMLCanvasElement>((resolve, reject) => {
    const t0 = performance.now()
    const poll = () => {
      if (!iframe.isConnected) return reject(new Error('Sketch stopped'))
      if (cw.isReady?.()) return resolve(cw.canvas())
      if (o.virtual && failure) return reject(new Error(failure))
      if (performance.now() - t0 > 30000) return reject(new Error(failure ?? 'Sketch did not create a canvas within 30s'))
      setTimeout(poll, 50)
    }
    poll()
  })
  ready.catch(() => {})

  return {
    iframe, cw, ready,
    canvas: (): HTMLCanvasElement | undefined => cw.canvas?.(),
    step: (ms: number, onFrame: (c: HTMLCanvasElement) => void): Promise<void> => cw.step(ms, onFrame),
    destroy() { iframe.remove(); mods.revoke() },
  }
}

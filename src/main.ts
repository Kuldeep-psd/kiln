import * as db from './db'
import { createEditor, isCode } from './editor'
import { startSession, type Session } from './runner'
import { evaluate, normalize, type Def, type Tracks } from './params'
import { fpsSelect, h, inspector, scrub, timeline, type Ctx } from './ui'
import { download, isStill, isVideo, render, type Format } from './export'
import { examples, templates } from './examples'
import { hydrateIcons, icon, type IconName } from './icons'

hydrateIcons()

type Project = {
  id: string
  name: string
  updated: number
  files: Record<string, string>
  main: string
  size: [number, number]
  seed: number
  duration: number
  fps: number
  values: Record<string, any>
  tracks: Tracks
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const uid = () => Math.random().toString(36).slice(2, 10)
const newSeed = () => Math.floor(Math.random() * 1e6)
const KIND: [string, RegExp][] = [
  ['image', /\.(png|jpe?g|gif|webp|avif|svg|bmp)$/i], ['video', /\.(mp4|webm|mov|m4v|ogv)$/i],
  ['audio', /\.(mp3|wav|ogg|m4a|aac|flac)$/i], ['font', /\.(ttf|otf|woff2?)$/i],
  ['model', /\.(glb|gltf|obj|stl|ply|fbx|usdz)$/i], ['hdr', /\.(hdr|exr)$/i], ['data', /\.(json|csv|tsv|txt|xml|bin)$/i],
]
const kindOf = (name: string) => KIND.find(([, re]) => re.test(name))?.[0] ?? 'other'
const isModule = (name: string) => /\.(m?js|ts)$/.test(name)

// ------------------------------------------------------------------ state
let project: Project
let assets: Record<string, Blob> = {}
let assetUrls: Record<string, string> = {}
let session: Session | null = null
let defs: Record<string, Def> = {}
const live: Record<string, any> = {}
let t = 0
let playing = true
let compiled: Record<string, string> = {}

const editor = createEditor($('editor'))

// ------------------------------------------------------------------ persistence
let saveTimer = 0
const save = () => { clearTimeout(saveTimer); project.updated = Date.now(); return db.set('project:' + project.id, project) }
const saveSoon = () => { clearTimeout(saveTimer); saveTimer = window.setTimeout(save, 400) }

function fromTemplate(tpl: { title: string; files: Record<string, string>; main: string; size: [number, number]; duration?: number; tracks?: Tracks }): Project {
  return {
    id: uid(), name: tpl.title, updated: Date.now(), files: { ...tpl.files }, main: tpl.main, size: [...tpl.size],
    seed: newSeed(), duration: tpl.duration ?? 10, fps: 60, values: {}, tracks: structuredClone(tpl.tracks ?? {}),
  }
}

let opening = 0
async function openProject(p: Project, autorun = true) {
  const token = ++opening
  project = p
  localStorage.setItem('cw-last', p.id)
  Object.values(assetUrls).forEach(URL.revokeObjectURL)
  assets = {}
  assetUrls = {}
  for (const key of await db.keys(`asset:${p.id}:`)) {
    const blob = await db.get<Blob>(key)
    if (token !== opening) return // another project was opened meanwhile
    if (blob) addAssetUrl(key.slice(`asset:${p.id}:`.length), blob)
  }
  if (token !== opening) return
  editor.load(p.files, p.main)
  t = 0
  syncToolbar()
  renderFiles()
  renderProjects()
  await save()
  if (autorun) run()
}

function addAssetUrl(name: string, blob: Blob) {
  if (assetUrls[name]) URL.revokeObjectURL(assetUrls[name].split('#')[0])
  assets[name] = blob
  // the #name suffix lets loaders that sniff file extensions (p5 loadModel, etc.) see one
  assetUrls[name] = URL.createObjectURL(blob) + '#' + encodeURIComponent(name)
}

// ------------------------------------------------------------------ running
const stage = $('stage'), frameWrap = $('frameWrap')
const errorBadge = $('errorBadge')

async function compile() {
  const out: Record<string, string> = {}
  for (const [name, src] of Object.entries(project.files)) out[name] = await editor.toJS(name, src)
  return out
}

// Text project files (json, csv, glsl…) are also reachable as assets by name.
// shortcut: these small text blob URLs are never revoked; fine for text, revisit if projects get huge data files.
function allUrls() {
  const urls = { ...assetUrls }, kinds: Record<string, string> = {}
  for (const n of Object.keys(assets)) kinds[n] = kindOf(n)
  for (const [n, src] of Object.entries(project.files)) if (!isModule(n)) {
    urls[n] = URL.createObjectURL(new Blob([src], { type: 'text/plain' })) + '#' + encodeURIComponent(n)
    kinds[n] = 'data'
  }
  return { urls, kinds }
}

function makeSession(o: { virtual: boolean; dpr: number; container: HTMLElement; defs: Record<string, Def>; values: Record<string, any>; time: () => number }) {
  const { urls, kinds } = allUrls()
  return startSession({
    files: compiled, entry: project.main, urls, kinds, size: project.size, dpr: o.dpr, seed: project.seed,
    duration: project.duration, virtual: o.virtual, container: o.container, time: o.time,
    params(schema, group = '') {
      for (const k in schema) o.defs[k] = { ...normalize(k, schema[k]), group }
      evaluate(o.defs, project.values, project.tracks, o.time(), o.values)
      if (!o.virtual) queueMicrotask(() => { inspectorUI.render(); timelineUI.render() })
      return o.values
    },
    log: o.virtual ? (level, text) => level === 'error' && log(level, '[export] ' + text) : log,
  })
}

const fitScale = () => {
  return Math.min((stage.clientWidth - 48) / project.size[0], (stage.clientHeight - 80) / project.size[1]) // room for the HUD
}
function layoutStage() {
  if (!project) return
  const s = fitScale()
  frameWrap.style.width = project.size[0] * s + 'px'
  frameWrap.style.height = project.size[1] * s + 'px'
  $('hudSize').textContent = `${project.size[0]} × ${project.size[1]}`
  $('hudZoom').textContent = Math.round(s * 100) + '%'
  if (session) session.iframe.style.transform = `scale(${s})`
}
new ResizeObserver(layoutStage).observe(stage)

async function run() {
  await save()
  try { compiled = await compile() } catch (e) { log('error', String(e)); return }
  session?.destroy()
  clearConsole()
  $('status').textContent = ''
  defs = {}
  for (const k in live) delete live[k]
  // If the tab hangs (infinite loop), this flag survives the reload and we skip autorun.
  localStorage.setItem('cw-running', '1')
  setTimeout(() => localStorage.removeItem('cw-running'), 2500)
  const s = (session = makeSession({
    virtual: false, dpr: Math.min(3, Math.max(0.5, devicePixelRatio * fitScale())),
    container: frameWrap, defs, values: live, time: () => t,
  }))
  layoutStage()
  inspectorUI.render()
  timelineUI.render()
  s.ready.then(c => {
    if (s !== session) return
    // Sketches with a hard-coded canvas size (createCanvas(800, 800)) define the artboard.
    const w = c.clientWidth, hgt = c.clientHeight
    if (w && hgt && (Math.abs(w - project.size[0]) > 1 || Math.abs(hgt - project.size[1]) > 1)) {
      project.size = [w, hgt]
      s.iframe.style.width = w + 'px'
      s.iframe.style.height = hgt + 'px'
      syncToolbar()
      layoutStage()
      saveSoon()
    }
  }, () => {})
}

// ------------------------------------------------------------------ console
const consoleEl = $('console'), errCount = $('errCount')
let errors = 0
function clearConsole() {
  consoleEl.replaceChildren()
  errors = 0
  errCount.hidden = true
  errorBadge.hidden = true
}
function log(level: string, text: string, where?: { file: string; line: number }) {
  if (consoleEl.childElementCount > 500) consoleEl.firstElementChild!.remove()
  const loc = where && h('a', { class: 'loc', onclick: () => editor.reveal(where.file, where.line) }, `${where.file}:${where.line}`)
  consoleEl.append(h('div', { class: 'log ' + level }, loc, h('span', {}, text)))
  consoleEl.scrollTop = consoleEl.scrollHeight
  if (level === 'error') {
    errCount.textContent = String(++errors)
    errCount.hidden = false
    if (errorBadge.hidden) {
      errorBadge.hidden = false
      errorBadge.textContent = (where ? `${where.file}:${where.line} — ` : '') + text.split('\n')[0]
      errorBadge.onclick = () => { showBottom('console'); if (where) editor.reveal(where.file, where.line) }
    }
  }
}

// ------------------------------------------------------------------ inspector + timeline
const ctx: Ctx = {
  defs: () => defs, live: () => live, tracks: () => project.tracks, base: () => project.values,
  duration: () => project.duration, fps: () => project.fps, t: () => t,
  seek: v => { t = v },
  playing: () => playing,
  togglePlay: () => { playing = !playing },
  setDuration: d => { project.duration = d; t = Math.min(t, d); timelineUI.render(); saveSoon() },
  setFps: f => { project.fps = f; timelineUI.render(); saveSoon() },
  changed: () => {
    evaluate(defs, project.values, project.tracks, t, live)
    inspectorUI.update()
    timelineUI.render()
    saveSoon()
  },
}
const inspectorUI = inspector($('params'), ctx)
const timelineUI = timeline($('timeline'), ctx)

let last = performance.now()
function tick(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  if (project) {
    if (playing) t = (t + dt) % project.duration
    evaluate(defs, project.values, project.tracks, t, live)
    inspectorUI.update()
    timelineUI.update()
  }
  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)

// ------------------------------------------------------------------ sidebar
function renderFiles() {
  $('fileTitle').textContent = editor.current
  $('fileList').replaceChildren(...Object.keys(project.files).sort().map(name => h('li', {
    class: name === editor.current ? 'active' : '', onclick: () => { editor.open(name); renderFiles() },
    ondblclick: () => renameFile(name),
    title: 'Double-click to rename',
  },
  icon(isModule(name) ? 'js' : 'text'),
  h('span', { class: 'name' }, name),
  name === project.main && h('span', { class: 'badge', title: 'Entry file' }, 'main'),
  name !== project.main && isModule(name) && h('button', { title: 'Make this the entry file', onclick: (e: Event) => { e.stopPropagation(); project.main = name; renderFiles(); run() } }, icon('star')),
  name !== project.main && h('button', { title: 'Delete file', onclick: (e: Event) => { e.stopPropagation(); deleteFile(name) } }, icon('x')))))

  $('assetList').replaceChildren(...Object.keys(assets).sort().map(name => {
    const kind = kindOf(name)
    return h('li', { title: 'Click to copy a code snippet', onclick: () => copySnippet(name, kind) },
      kind === 'image' ? h('img', { class: 'thumb', src: assetUrls[name], alt: '' }) : icon(kind as IconName),
      h('span', { class: 'name' }, name),
      h('span', { class: 'meta-text' }, fmtSize(assets[name].size)),
      h('button', { title: 'Delete asset', onclick: (e: Event) => { e.stopPropagation(); deleteAsset(name) } }, icon('x')))
  }))
  $('dropHint').hidden = Object.keys(assets).length > 3
}

const fmtSize = (b: number) => b < 1e6 ? Math.max(1, Math.round(b / 1e3)) + ' KB' : (b / 1e6).toFixed(1) + ' MB'

function copySnippet(name: string, kind: string) {
  const s = ({ image: `await assets.image('${name}')`, video: `assets.video('${name}')`, font: `await assets.font('${name}')`,
    model: `await assets.model('${name}')`, hdr: `await assets.environment('${name}')`, data: `await assets.text('${name}')` } as any)[kind] ?? `assets.url('${name}')`
  navigator.clipboard.writeText(s)
  toast(`Copied ${s}`)
}

function renameFile(name: string) {
  const to = prompt('Rename file', name)?.trim()
  if (!to || to === name || project.files[to] != null) return
  project.files[to] = project.files[name]
  delete project.files[name]
  if (project.main === name) project.main = to
  editor.rename(name, to)
  renderFiles()
  run()
}
function deleteFile(name: string) {
  if (!confirm(`Delete ${name}?`)) return
  delete project.files[name]
  editor.remove(name)
  if (editor.current === name) editor.open(project.main)
  renderFiles()
  run()
}
async function deleteAsset(name: string) {
  if (!confirm(`Delete asset ${name}?`)) return
  await db.del(`asset:${project.id}:${name}`)
  URL.revokeObjectURL(assetUrls[name].split('#')[0])
  delete assets[name]
  delete assetUrls[name]
  renderFiles()
}

async function addFiles(list: FileList | File[]) {
  let code = false
  for (const f of Array.from(list)) {
    if (isCode(f.name) && f.size < 2e6) {
      project.files[f.name] = await f.text()
      editor.add(f.name, project.files[f.name])
      code = true
    } else {
      await db.set(`asset:${project.id}:${f.name}`, f)
      addAssetUrl(f.name, f)
    }
  }
  renderFiles()
  toast(`Added ${list.length} file${list.length > 1 ? 's' : ''}`)
  if (code) await save()
  run()
}

$('newFile').onclick = () => {
  const name = prompt('File name (e.g. utils.js, shader.frag, data.json)')?.trim()
  if (!name || project.files[name] != null) return
  project.files[name] = isModule(name) ? `export function hello() {\n  return 'hi'\n}\n` : ''
  editor.add(name, project.files[name])
  editor.open(name)
  renderFiles()
  saveSoon()
}
$('addAsset').onclick = () => $('assetInput').click()
$<HTMLInputElement>('assetInput').onchange = e => addFiles((e.target as HTMLInputElement).files!)
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('dragging') })
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('dragging') })
addEventListener('drop', e => {
  e.preventDefault()
  document.body.classList.remove('dragging')
  if (e.dataTransfer?.files.length) addFiles(e.dataTransfer.files)
})

async function renderProjects() {
  const all = (await Promise.all((await db.keys('project:')).map(k => db.get<Project>(k)))).filter(Boolean) as Project[]
  all.sort((a, b) => b.updated - a.updated)
  $('projectList').replaceChildren(...all.map(p => h('li', { class: p.id === project.id ? 'active' : '', onclick: () => p.id !== project.id && openProject(p) },
    icon('project'),
    h('span', { class: 'name' }, p.name),
    h('span', { class: 'meta-text' }, new Date(p.updated).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })),
    h('button', { title: 'Duplicate', onclick: (e: Event) => { e.stopPropagation(); duplicate(p) } }, icon('copy')),
    h('button', { title: 'Delete project', onclick: (e: Event) => { e.stopPropagation(); deleteProject(p) } }, icon('x')))))
}
async function duplicate(p: Project) {
  const copy = { ...structuredClone(p), id: uid(), name: p.name + ' copy' }
  for (const key of await db.keys(`asset:${p.id}:`)) await db.set(key.replace(p.id, copy.id), await db.get(key))
  openProject(copy)
}
async function deleteProject(p: Project) {
  if (!confirm(`Delete project "${p.name}" and its assets? This cannot be undone.`)) return
  await db.del('project:' + p.id)
  for (const key of await db.keys(`asset:${p.id}:`)) await db.del(key)
  if (p.id === project.id) openProject(fromTemplate(templates.p5))
  else renderProjects()
}
$('newP5').onclick = () => openProject(fromTemplate(templates.p5))
$('newThree').onclick = () => openProject(fromTemplate(templates.three))

const groups = [...new Set(examples.map(e => e.group))]
$('exampleList').replaceChildren(...groups.flatMap(g => [
  h('li', { class: 'group' }, g),
  ...examples.filter(e => e.group === g).map(ex => h('li', { title: ex.description, onclick: () => { openProject(fromTemplate(ex)); showTab('files'); toast(`Opened "${ex.title}" as a new project — it's yours to edit`) } },
    h('span', { class: 'name' }, ex.title), h('span', { class: 'tag' }, ex.tag))),
]))

// ------------------------------------------------------------------ tabs, toolbar, keys
const showTab = (name: string) => {
  document.querySelectorAll<HTMLElement>('#sidebar [data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === name))
  document.querySelectorAll<HTMLElement>('#sidebar [data-panel]').forEach(p => p.classList.toggle('active', p.dataset.panel === name))
  if (name === 'projects') renderProjects()
}
document.querySelectorAll<HTMLElement>('#sidebar [data-tab]').forEach(b => (b.onclick = () => showTab(b.dataset.tab!)))
const showBottom = (name: string) => {
  document.querySelectorAll<HTMLElement>('[data-btab]').forEach(b => b.classList.toggle('active', b.dataset.btab === name))
  document.querySelectorAll<HTMLElement>('[data-bpanel]').forEach(p => p.classList.toggle('active', p.dataset.bpanel === name))
  if (name === 'timeline') timelineUI.render()
}
document.querySelectorAll<HTMLElement>('[data-btab]').forEach(b => (b.onclick = () => showBottom(b.dataset.btab!)))

const nameIn = $<HTMLInputElement>('projectName'), wIn = $<HTMLInputElement>('sizeW'), hIn = $<HTMLInputElement>('sizeH'), seedIn = $<HTMLInputElement>('seed')
function syncToolbar() {
  nameIn.value = project.name
  wIn.value = String(project.size[0])
  hIn.value = String(project.size[1])
  seedIn.value = String(project.seed)
}
nameIn.onchange = () => { project.name = nameIn.value.trim() || 'Untitled'; saveSoon() }
const setSize = () => {
  const clamp = (v: string) => Math.min(8192, Math.max(16, Math.round(+v) || 16))
  project.size = [clamp(wIn.value), clamp(hIn.value)]
  syncToolbar()
  run()
}
wIn.onchange = hIn.onchange = setSize
$('swapSize').onclick = () => { project.size = [project.size[1], project.size[0]]; syncToolbar(); run() }
// drag the W / H / Seed labels to scrub; values apply on release
scrub(wIn.previousElementSibling as HTMLElement, wIn, () => 8)
scrub(hIn.previousElementSibling as HTMLElement, hIn, () => 8)
scrub(seedIn.previousElementSibling as HTMLElement, seedIn, () => 1)
seedIn.onchange = () => { project.seed = Math.round(+seedIn.value) || 0; run() }
const reseed = () => { project.seed = newSeed(); syncToolbar(); run() }
$('reseed').onclick = reseed
$('runBtn').onclick = () => run()
const autoRun = $<HTMLInputElement>('autoRun')
autoRun.checked = localStorage.getItem('cw-live') !== '0'
autoRun.onchange = () => localStorage.setItem('cw-live', autoRun.checked ? '1' : '0')
// Panel visibility: each panel is a body class; focus hides all of them and remembers what was open.
const VIEWS = ['hide-side', 'no-editor', 'hide-bottom', 'hide-insp']
const saveView = () => localStorage.setItem('cw-view', VIEWS.filter(c => document.body.classList.contains(c)).join(' '))
const togglePanel = (cls: string) => {
  document.body.classList.toggle(cls)
  document.body.classList.toggle('focus', VIEWS.every(c => document.body.classList.contains(c)))
  saveView()
}
let beforeFocus: string[] = []
const toggleFocus = () => {
  const on = !document.body.classList.contains('focus')
  if (on) beforeFocus = VIEWS.filter(c => document.body.classList.contains(c))
  VIEWS.forEach(c => document.body.classList.toggle(c, on || beforeFocus.includes(c)))
  document.body.classList.toggle('focus', on)
  saveView()
}
for (const c of (localStorage.getItem('cw-view') ?? '').split(' ').filter(c => VIEWS.includes(c))) document.body.classList.add(c)
document.body.classList.toggle('focus', VIEWS.every(c => document.body.classList.contains(c)))
document.querySelectorAll<HTMLElement>('[data-view]').forEach(b => (b.onclick = () => togglePanel(b.dataset.view!)))
$('focusBtn').onclick = toggleFocus
const toggleEditor = () => togglePanel('no-editor')

const { KeyMod, KeyCode } = editor
editor.command(KeyMod.CtrlCmd | KeyCode.Enter, () => run())
editor.command(KeyMod.CtrlCmd | KeyCode.KeyS, () => run())
editor.command(KeyMod.CtrlCmd | KeyCode.KeyE, toggleEditor)
editor.command(KeyMod.CtrlCmd | KeyCode.KeyJ, () => togglePanel('hide-bottom'))
editor.command(KeyMod.CtrlCmd | KeyCode.KeyI, () => togglePanel('hide-insp'))
editor.command(KeyMod.CtrlCmd | KeyCode.Digit1, () => togglePanel('hide-side'))
editor.command(KeyMod.CtrlCmd | KeyCode.Backslash, toggleFocus)
addEventListener('keydown', e => {
  const typing = (e.target as Element).closest?.('input,textarea,select,.monaco-editor')
  const mod = e.metaKey || e.ctrlKey
  if (mod && (e.key === 'Enter' || e.key === 's')) { e.preventDefault(); run() }
  else if (mod && e.key === 'e') { e.preventDefault(); toggleEditor() }
  else if (mod && e.key === '1') { e.preventDefault(); togglePanel('hide-side') }
  else if (mod && e.key === 'j') { e.preventDefault(); togglePanel('hide-bottom') }
  else if (mod && e.key === 'i') { e.preventDefault(); togglePanel('hide-insp') }
  else if (mod && e.key === '\\') { e.preventDefault(); toggleFocus() }
  else if (mod && e.key === 'r' && !e.shiftKey) { e.preventDefault(); reseed() }
  else if (e.key === ' ' && !typing) { e.preventDefault(); playing = !playing }
  else if (e.key === 'Escape' && !typing && document.body.classList.contains('focus') && !dialog.open) toggleFocus()
})

// A normal reload/close is a clean exit; only a hung tab (killed, no events) keeps the flag.
addEventListener('pagehide', () => localStorage.removeItem('cw-running'))

let liveTimer = 0
editor.onChange((name, src) => {
  if (!project || project.files[name] === src) return
  project.files[name] = src
  saveSoon()
  status('edited')
  clearTimeout(liveTimer)
  if (autoRun.checked) liveTimer = window.setTimeout(() => { if (!editor.hasSyntaxErrors()) run() }, 700)
})
const status = (s: string) => { $('status').textContent = s; $('fileTitle').textContent = editor.current }

// Drag the splitter between code and canvas.
$('splitter').onpointerdown = e => {
  e.preventDefault()
  const move = (ev: PointerEvent) => document.body.style.setProperty('--editor-w', Math.max(240, ev.clientX - $('sidebar').offsetWidth) + 'px')
  const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); document.body.classList.remove('resizing') }
  document.body.classList.add('resizing')
  addEventListener('pointermove', move)
  addEventListener('pointerup', up)
}

let toastTimer = 0
function toast(text: string) {
  let el = document.querySelector<HTMLElement>('.toast')
  if (!el) document.body.append((el = h('div', { class: 'toast' })))
  el.textContent = text
  el.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => el!.classList.remove('show'), 2200)
}

// ------------------------------------------------------------------ export dialog
const dialog = $<HTMLDialogElement>('exportDialog')
$('exportBtn').onclick = openExport
const FORMATS: [Format, string, string, IconName][] = [
  ['png', 'PNG', 'Lossless', 'image'], ['jpeg', 'JPEG', 'Small', 'image'], ['webp', 'WebP', 'Modern', 'image'],
  ['mp4', 'MP4', 'H.264', 'video'], ['webm', 'WebM', 'VP9', 'video'], ['webm-alpha', 'WebM', 'Alpha', 'video'], ['png-seq', 'PNG seq', 'Zip', 'timeline'],
]
let lastFormat: Format = 'png'

function openExport() {
  const [lw, lh] = project.size
  const even = (n: number) => Math.max(2, Math.round(n / 2) * 2)
  let format = lastFormat
  const widthIn = h('input', { type: 'number', min: 16, max: 16384, value: lw * 2 })
  const dims = h('span', { class: 'dims' })
  const atIn = h('input', { type: 'number', min: 0, step: 0.01, value: +t.toFixed(2) })
  const startIn = h('input', { type: 'number', min: 0, step: 0.01, value: 0 })
  const endIn = h('input', { type: 'number', min: 0, step: 0.01, value: project.duration })
  let exportFps = project.fps
  const fpsIn = fpsSelect(exportFps, f => (exportFps = f))
  const qualitySel = h('select', {}, h('option', { value: 'very-high' }, 'Very high'), h('option', { value: 'high' }, 'High'),
    h('option', { value: '40' }, '40 Mbps'), h('option', { value: '100' }, '100 Mbps'))
  const bar = h('progress', { max: 1, value: 0 })
  const msg = h('p', {}, 'Ready')
  const go = h('button', { class: 'btn primary' }, 'Render')
  const close = h('button', { class: 'btn', onclick: () => dialog.close() }, 'Close')
  const size = () => {
    const w = Math.round(+widthIn.value), hh = (w * lh) / lw
    return isVideo(format) ? [even(w), even(hh)] : [w, Math.round(hh)]
  }
  const fmtBtns = FORMATS.map(([f, label, sub, ic]) => h('button', { class: 'fmt', onclick: () => { format = f; refresh() } }, icon(ic), label, h('small', {}, sub)))
  const stillOpts = h('div', {}, h('div', { class: 'opts' }, h('label', {}, 'Frame at', atIn, 's')),
    h('p', { class: 'note' }, 'Frames before this time are simulated first, so trails and simulations match the preview.'))
  const videoOpts = h('div', { class: 'opts' }, h('label', {}, 'From', startIn), h('label', {}, 'to', endIn, 's'), h('label', {}, 'FPS', fpsIn),
    h('label', { class: 'q' }, 'Quality', qualitySel))
  const refresh = () => {
    fmtBtns.forEach((b, i) => b.classList.toggle('active', FORMATS[i][0] === format))
    const [w, hh] = size()
    dims.innerHTML = `${w} × ${hh}<em>${(w / lw).toFixed(2)}× of ${lw} × ${lh}</em>`
    stillOpts.hidden = !isStill(format)
    videoOpts.hidden = isStill(format)
    qualitySel.parentElement!.hidden = !isVideo(format)
  }
  widthIn.oninput = refresh
  const presets = [['1×', lw], ['2×', lw * 2], ['4×', lw * 4], ['1080', 1080 * Math.max(1, lw / lh)], ['4K', 3840], ['8K', 7680]] as const
  dialog.replaceChildren(
    h('div', { class: 'dlg-head' },
      h('div', {}, h('h2', {}, 'Export'), h('p', {}, 'Re-rendered offline at full resolution on a virtual clock — same seed and keyframes as the preview.')),
      h('button', { class: 'icon-btn', title: 'Close', onclick: () => dialog.close() }, icon('x'))),
    h('div', { class: 'dlg-body' },
      h('div', { class: 'field' }, h('div', { class: 'field-label' }, 'Format'), h('div', { class: 'formats' }, fmtBtns)),
      h('div', { class: 'field' }, h('div', { class: 'field-label' }, 'Resolution'),
        h('div', { class: 'res' }, h('label', { class: 'opts' }, 'Width', widthIn), dims),
        h('div', { class: 'chips' }, presets.map(([label, w]) => h('button', { class: 'chip', onclick: () => { widthIn.value = String(Math.round(w)); refresh() } }, label)))),
      h('div', { class: 'field' }, h('div', { class: 'field-label' }, 'Timing'), stillOpts, videoOpts)),
    h('div', { class: 'dlg-foot' }, h('div', { class: 'status' }, msg, bar), close, go),
  )
  let abort: AbortController | null = null
  go.onclick = async () => {
    if (abort) { abort.abort(); return }
    lastFormat = format
    abort = new AbortController()
    go.textContent = 'Cancel'
    msg.className = ''
    const [w, hh] = size()
    const fps = isStill(format) ? project.fps : exportFps
    const started = performance.now()
    const container = h('div', { class: 'offscreen' })
    document.body.append(container)
    try {
      compiled = await compile()
      const xdefs: Record<string, Def> = {}
      const blob = await render({
        format, width: w, height: hh, fps, logicalWidth: lw,
        start: isStill(format) ? +atIn.value : +startIn.value,
        end: isStill(format) ? +atIn.value : +endIn.value,
        quality: /^\d+$/.test(qualitySel.value) ? +qualitySel.value : (qualitySel.value as any),
        session: (dpr, values, time) => makeSession({ virtual: true, dpr, container, defs: xdefs, values, time }),
        evaluate: (tt, out) => evaluate(xdefs, project.values, project.tracks, tt, out),
        progress: (d, n) => { bar.value = d / n; msg.textContent = `Frame ${d} / ${n}` },
        signal: abort.signal,
      })
      const ext = format === 'png-seq' ? 'zip' : format === 'webm-alpha' ? 'webm' : format === 'jpeg' ? 'jpg' : format
      const file = `${project.name.replace(/[^\w-]+/g, '-')}-${w}x${hh}-s${project.seed}.${ext}`
      download(blob, file)
      msg.textContent = `Saved ${file} · ${fmtSize(blob.size)} · ${((performance.now() - started) / 1000).toFixed(1)}s`
      msg.className = 'done'
    } catch (e: any) {
      msg.textContent = e?.name === 'AbortError' ? 'Cancelled' : String(e?.message ?? e)
      msg.className = e?.name === 'AbortError' ? '' : 'fail'
      bar.value = 0
    } finally {
      container.remove()
      abort = null
      go.textContent = 'Render'
    }
  }
  dialog.onclose = () => abort?.abort()
  refresh()
  dialog.showModal()
}

// ------------------------------------------------------------------ boot
;(async () => {
  const crashed = localStorage.getItem('cw-running')
  const lastId = localStorage.getItem('cw-last')
  const p = (lastId && (await db.get<Project>('project:' + lastId))) || fromTemplate(examples[0])
  if (crashed) localStorage.removeItem('cw-running')
  await openProject(p, !crashed)
  if (crashed) log('warn', 'The last run did not finish starting (infinite loop?). Auto-run is paused — fix the code and press Run.')
})()

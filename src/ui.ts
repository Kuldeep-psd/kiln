// Inspector (parameter controls) and Timeline (keyframes) panels.
import { type Def, type Key, type Tracks } from './params'
import { icon } from './icons'

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, any> = {}, ...kids: any[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) if (v != null) k in el ? ((el as any)[k] = v) : el.setAttribute(k, v)
  el.append(...kids.flat().filter(k => k != null && k !== false))
  return el
}

// Figma-style scrubbing: drag a label horizontally to change its number input (Shift = fine, Alt = coarse).
export function scrub(handle: HTMLElement, input: HTMLInputElement, step: () => number) {
  handle.classList.add('scrub')
  handle.addEventListener('pointerdown', e => {
    if (e.button !== 0) return
    const x0 = e.clientX, v0 = +input.value
    let moved = false
    handle.setPointerCapture(e.pointerId)
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - x0
      if (!moved && Math.abs(dx) < 3) return
      moved = true
      document.body.classList.add('scrubbing')
      const k = ev.shiftKey ? 0.1 : ev.altKey ? 10 : 1
      let v = v0 + Math.round(dx / 2) * step() * k
      if (input.min !== '') v = Math.max(+input.min, v)
      if (input.max !== '') v = Math.min(+input.max, v)
      input.value = String(+v.toFixed(6))
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }
    const up = () => {
      handle.removeEventListener('pointermove', move)
      document.body.classList.remove('scrubbing')
      if (moved) input.dispatchEvent(new Event('change', { bubbles: true }))
    }
    handle.addEventListener('pointermove', move)
    handle.addEventListener('pointerup', up, { once: true })
  })
}

export const FPS_OPTIONS = [12, 24, 25, 30, 48, 50, 60, 120]
export const fpsSelect = (value: number, onchange: (fps: number) => void) =>
  h('select', { class: 'fps', title: 'Frames per second', onchange: (e: Event) => onchange(+(e.target as HTMLSelectElement).value) },
    [...new Set([...FPS_OPTIONS, value])].sort((a, b) => a - b).map(f => h('option', { value: f, selected: f === value }, f + ' fps')))

export interface Ctx {
  defs(): Record<string, Def>
  live(): Record<string, any> // current evaluated values
  tracks(): Tracks
  base(): Record<string, any>
  duration(): number
  fps(): number
  t(): number
  seek(t: number): void
  playing(): boolean
  togglePlay(): void
  setDuration(d: number): void
  setFps(f: number): void
  changed(): void // persist + re-evaluate
}

const keyAt = (keys: Key[] | undefined, t: number, fps: number) => keys?.findIndex(k => Math.abs(k.t - t) < 0.5 / fps) ?? -1

function setValue(ctx: Ctx, def: Def, v: any) {
  const keys = ctx.tracks()[def.key]
  if (keys) {
    // Auto-key: once a param is animated, edits write a keyframe at the playhead.
    const i = keyAt(keys, ctx.t(), ctx.fps())
    if (i >= 0) keys[i].v = v
    else { keys.push({ t: ctx.t(), v, ease: 'smooth' }); keys.sort((a, b) => a.t - b.t) }
  } else ctx.base()[def.key] = v
  ctx.changed()
}

function toggleKey(ctx: Ctx, def: Def) {
  const tracks = ctx.tracks()
  const keys = (tracks[def.key] ??= [])
  const i = keyAt(keys, ctx.t(), ctx.fps())
  if (i >= 0) keys.splice(i, 1)
  else { keys.push({ t: ctx.t(), v: ctx.live()[def.key], ease: 'smooth' }); keys.sort((a, b) => a.t - b.t) }
  if (!keys.length) {
    delete tracks[def.key]
    ctx.base()[def.key] = ctx.live()[def.key] // keep the value you were looking at
  }
  ctx.changed()
}

// ---------------------------------------------------------------- inspector
export function inspector(el: HTMLElement, ctx: Ctx) {
  const countEl = document.getElementById('paramCount')!
  const collapsed = new Set<string>((() => { try { return JSON.parse(localStorage.getItem('cw-collapsed') ?? '[]') } catch { return [] } })())
  let rows: { def: Def; inputs: HTMLInputElement[]; key: HTMLButtonElement; row: HTMLElement }[] = []

  function control(def: Def, v: any): HTMLInputElement[] {
    const on = (e: Event) => {
      const i = e.target as HTMLInputElement
      if (def.type === 'color' && !/^#[0-9a-f]{6}$/i.test(i.value)) return
      setValue(ctx, def, def.type === 'number' ? Number(i.value) : def.type === 'boolean' ? i.checked : i.value)
    }
    switch (def.type) {
      case 'boolean': return [h('input', { type: 'checkbox', class: 'switch', checked: v, oninput: on })]
      case 'color': return [h('input', { type: 'color', value: v, oninput: on }), h('input', { type: 'text', value: v, spellcheck: false, oninput: on })]
      case 'text': return [h('input', { type: 'text', value: v, onchange: on })]
      case 'select': return [h('select', { oninput: on }, def.options!.map(o => h('option', { value: o, selected: o === v }, o))) as any]
      case 'number': {
        const step = def.step ?? (def.max != null && def.min != null ? (def.max - def.min) / 1000 : 'any')
        const num = h('input', { type: 'number', value: v, step, oninput: on })
        if (def.min == null || def.max == null) return [num]
        return [h('input', { type: 'range', min: def.min, max: def.max, step, value: v, oninput: on }), num]
      }
    }
  }

  return {
    render() {
      const defs = Object.values(ctx.defs())
      if (!defs.length) {
        rows = []
        el.replaceChildren(h('p', { class: 'empty' }, 'Call ', h('code', {}, 'params({...})'), ' in your sketch to expose sliders, colours and toggles here.'))
        countEl.textContent = ''
        return
      }
      const live = ctx.live()
      countEl.textContent = String(defs.length)
      rows = defs.map(def => {
        const inputs = control(def, live[def.key])
        const key = h('button', { class: 'key', title: 'Keyframe at playhead (animate this parameter)', onclick: () => toggleKey(ctx, def) }, icon('key'))
        const reset = () => { delete ctx.tracks()[def.key]; delete ctx.base()[def.key]; ctx.changed() }
        const label = h('label', { title: `${def.key} — ${def.type === 'number' ? 'drag to scrub, ' : ''}double-click to reset`, ondblclick: reset }, def.label)
        const num = inputs.find(i => i.type === 'number')
        if (num) scrub(label, num, () => def.step ?? (def.max != null && def.min != null ? (def.max - def.min) / 200 : Math.max(0.001, Math.abs(+num.value) / 100)))
        const row = h('div', { class: 'param' }, label, h('div', { class: 'ctl ' + def.type }, inputs), key)
        return { def, inputs, key, row }
      })
      // params('Group', {...}) → collapsible sections; ungrouped params stay flat on top.
      const groups = [...new Set(defs.map(d => d.group ?? ''))]
      el.replaceChildren(...groups.flatMap(g => {
        const groupRows = rows.filter(r => (r.def.group ?? '') === g).map(r => r.row)
        if (!g) return groupRows
        const body = h('div', { class: 'group-body' }, groupRows)
        const sec = h('section', { class: 'group' + (collapsed.has(g) ? ' collapsed' : '') },
          h('button', { class: 'group-head', onclick: () => {
            collapsed.has(g) ? collapsed.delete(g) : collapsed.add(g)
            sec.classList.toggle('collapsed', collapsed.has(g))
            localStorage.setItem('cw-collapsed', JSON.stringify([...collapsed]))
          } }, icon('chevron'), h('span', {}, g), h('span', { class: 'count' }, groupRows.length)),
          body)
        return [sec]
      }))
      this.update()
    },
    // Reflect current (possibly animated) values without rebuilding.
    update() {
      const live = ctx.live(), tracks = ctx.tracks()
      for (const { def, inputs, key } of rows) {
        const v = live[def.key]
        for (const i of inputs) {
          if (i === document.activeElement && i.type !== 'range') continue
          if (i.type === 'checkbox') i.checked = !!v
          else if (i.type === 'number' || i.type === 'range') {
            if (Number(i.value) !== v) i.value = String(i.type === 'number' && !Number.isInteger(+v) ? +(+v).toPrecision(4) : v)
            if (i.type === 'range') i.style.setProperty('--p', ((+i.value - +i.min) / (+i.max - +i.min || 1)) * 100 + '%')
          }
          else if (i.value !== v) i.value = v
        }
        key.className = 'key' + (tracks[def.key] ? ' animated' : '') + (keyAt(tracks[def.key], ctx.t(), ctx.fps()) >= 0 ? ' on' : '')
      }
    },
  }
}

// ---------------------------------------------------------------- timeline
export function timeline(el: HTMLElement, ctx: Ctx) {
  let sel: { key: string; i: number } | null = null
  const playBtn = h('button', { class: 'icon-btn play', title: 'Play / pause (Space)', onclick: () => ctx.togglePlay() })
  let shownPlaying: boolean | null = null
  const timeLabel = h('span', { class: 'time' })
  const setDur = (v: number) => ctx.setDuration(Math.max(0.1, Math.round(v * 10) / 10))
  const durIn = h('input', { type: 'number', min: 0.1, step: 0.1, title: 'Seconds — type any length', oninput: () => setDur(+durIn.value) })
  const durRange = h('input', { type: 'range', min: 1, max: 60, step: 0.5, title: 'Duration', oninput: () => setDur(+durRange.value) })
  const durLabel = h('span', { title: 'Drag to scrub (Shift fine, Alt coarse)' }, 'Duration')
  scrub(durLabel, durIn, () => 0.1)
  const fpsSlot = h('span', {})
  const easeSel = h('select', { title: 'Easing to next keyframe', onchange: () => { if (sel) { ctx.tracks()[sel.key][sel.i].ease = easeSel.value as any; ctx.changed() } } },
    ['smooth', 'linear', 'hold'].map(e => h('option', { value: e }, e)))
  const delBtn = h('button', { class: 'btn', title: 'Delete keyframe (⌫)', onclick: () => deleteSel() }, 'Delete')
  const keyTools = h('span', { class: 'keytools', hidden: true }, 'Keyframe', easeSel, delBtn)
  const lanes = h('div', { class: 'lanes' })
  const playhead = h('div', { class: 'playhead' })
  const head = h('div', { class: 'transport' },
    h('button', { class: 'icon-btn', title: 'Go to start', onclick: () => ctx.seek(0) }, icon('start')), playBtn, timeLabel,
    h('span', { class: 'vsep' }), h('div', { class: 'dur' }, durLabel, durRange, durIn, h('span', { class: 'unit' }, 's')), fpsSlot, keyTools)
  const ruler = h('div', { class: 'ruler' })
  const body = h('div', { class: 'tl-body' }, h('div', { class: 'tl-grid' }, h('div', { class: 'corner' }), ruler), lanes, playhead)
  el.append(head, body)

  const timeFromX = (x: number) => {
    const r = ruler.getBoundingClientRect()
    const t = Math.min(1, Math.max(0, (x - r.left) / r.width)) * ctx.duration()
    return Math.round(t * ctx.fps()) / ctx.fps() // snap to frames
  }
  const drag = (e: PointerEvent, fn: (t: number) => void, end?: () => void) => {
    e.preventDefault()
    const move = (ev: PointerEvent) => fn(timeFromX(ev.clientX))
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); end?.() }
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
    move(e)
  }
  const scrubTime = (e: PointerEvent) => { if (ctx.playing()) ctx.togglePlay(); drag(e, t => ctx.seek(t)) }
  ruler.onpointerdown = scrubTime

  function deleteSel() {
    if (!sel) return
    const tracks = ctx.tracks(), keys = tracks[sel.key]
    keys.splice(sel.i, 1)
    if (!keys.length) delete tracks[sel.key]
    sel = null
    ctx.changed()
  }
  addEventListener('keydown', e => {
    if (sel && (e.key === 'Delete' || e.key === 'Backspace') && !(e.target as HTMLElement).closest('input,textarea,select,.monaco-editor')) deleteSel()
  })

  return {
    render() {
      const d = ctx.duration(), tracks = ctx.tracks(), defs = ctx.defs()
      if (document.activeElement !== durIn) durIn.value = String(d)
      durRange.value = String(d)
      durRange.style.setProperty('--p', ((Math.min(60, d) - 1) / 59) * 100 + '%')
      fpsSlot.replaceChildren(fpsSelect(ctx.fps(), f => ctx.setFps(f)))
      if (sel && !tracks[sel.key]?.[sel.i]) sel = null
      keyTools.hidden = !sel
      if (sel) easeSel.value = tracks[sel.key][sel.i].ease
      const step = d > 60 ? 10 : d > 20 ? 5 : d > 8 ? 1 : 0.5
      const ticks = []
      for (let s = 0; s <= d + 1e-9; s += step) ticks.push(h('span', { style: `left:${(s / d) * 100}%` }, +s.toFixed(1) + 's'))
      ruler.replaceChildren(...ticks)
      ruler.style.setProperty('--minor', (step / 5 / d) * 100 + '%')
      const animated = Object.keys(tracks).filter(k => defs[k])
      lanes.replaceChildren(...animated.map(k => {
        const lane = h('div', { class: 'lane', title: 'Double-click to add a keyframe' })
        lane.onpointerdown = e => { if (e.target === lane) scrubTime(e) }
        lane.ondblclick = e => {
          const t = timeFromX(e.clientX)
          tracks[k].push({ t, v: ctx.live()[k], ease: 'smooth' })
          tracks[k].sort((a, b) => a.t - b.t)
          ctx.changed()
        }
        tracks[k].forEach((key, i) => {
          const dot = h('div', { class: 'kf' + (sel?.key === k && sel.i === i ? ' sel' : ''), style: `left:${(key.t / d) * 100}%`, title: `${key.t.toFixed(2)}s → ${key.v}` })
          dot.onpointerdown = e => {
            e.stopPropagation()
            sel = { key: k, i }
            ctx.seek(key.t)
            drag(e, t => { key.t = t; dot.style.left = (t / d) * 100 + '%'; ctx.seek(t) }, () => {
              tracks[k].sort((a, b) => a.t - b.t)
              sel = { key: k, i: tracks[k].indexOf(key) }
              ctx.changed()
            })
            this.render()
          }
          lane.append(dot)
        })
        return h('div', { class: 'row' }, h('div', { class: 'name' }, defs[k].label), lane)
      }))
      if (!animated.length) lanes.append(h('p', { class: 'hint' }, icon('key'), 'Click the diamond next to a parameter to animate it — edits at another playhead time add keyframes.'))
      this.update()
    },
    update() {
      const t = ctx.t(), d = ctx.duration()
      if (shownPlaying !== ctx.playing()) { shownPlaying = ctx.playing(); playBtn.replaceChildren(icon(shownPlaying ? 'pause' : 'play')) }
      timeLabel.innerHTML = `${t.toFixed(2)}<em> / ${d.toFixed(2)}s · f${Math.round(t * ctx.fps())}</em>`
      const r = ruler.getBoundingClientRect(), b = body.getBoundingClientRect()
      playhead.style.left = r.left - b.left + (t / d) * r.width + 'px'
    },
  }
}

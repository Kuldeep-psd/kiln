// Parameter definitions (from `params({...})` in a sketch) and keyframe sampling.

export type Def = {
  key: string
  type: 'number' | 'boolean' | 'color' | 'text' | 'select'
  value: any
  min?: number
  max?: number
  step?: number
  options?: string[]
  label: string
  group?: string // from params('Group', {...}); '' = ungrouped
}
export type Ease = 'linear' | 'smooth' | 'hold'
export type Key = { t: number; v: any; ease: Ease }
export type Tracks = Record<string, Key[]>

const isHex = (v: unknown) => typeof v === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)

export function normalize(key: string, spec: any): Def {
  const label = spec?.label ?? key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase())
  if (Array.isArray(spec)) {
    if (typeof spec[0] === 'number') return { key, label, type: 'number', value: spec[0], min: spec[1], max: spec[2], step: spec[3] }
    return { key, label, type: 'select', value: spec[0], options: spec.map(String) }
  }
  if (spec && typeof spec === 'object') {
    const d = normalize(key, spec.options ? spec.options : spec.value)
    return { ...d, ...spec, label, type: spec.options ? 'select' : d.type }
  }
  if (typeof spec === 'boolean') return { key, label, type: 'boolean', value: spec }
  if (typeof spec === 'number') return { key, label, type: 'number', value: spec }
  if (isHex(spec)) return { key, label, type: 'color', value: spec }
  return { key, label, type: 'text', value: String(spec ?? '') }
}

const rgb = (hex: string) => {
  const h = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, c => c + c) : hex
  return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
}
const toHex = (c: number[]) => '#' + c.map(x => Math.round(x).toString(16).padStart(2, '0')).join('')

export function sample(keys: Key[], t: number, type: Def['type']) {
  if (t <= keys[0].t) return keys[0].v
  const last = keys[keys.length - 1]
  if (t >= last.t) return last.v
  const i = keys.findIndex((k, j) => keys[j + 1] && t < keys[j + 1].t)
  const a = keys[i], b = keys[i + 1]
  if (a.ease === 'hold' || (type !== 'number' && type !== 'color')) return a.v
  let u = (t - a.t) / (b.t - a.t)
  if (a.ease === 'smooth') u = u * u * (3 - 2 * u)
  if (type === 'number') return a.v + (b.v - a.v) * u
  const ca = rgb(a.v), cb = rgb(b.v)
  return toHex(ca.map((x, k) => x + (cb[k] - x) * u))
}

/** Write the animated/base value of every param at time t into `out`. */
export function evaluate(defs: Record<string, Def>, base: Record<string, any>, tracks: Tracks, t: number, out: Record<string, any>) {
  for (const k in defs) {
    const keys = tracks[k]
    out[k] = keys?.length ? sample(keys, t, defs[k].type) : (base[k] ?? defs[k].value)
  }
  return out
}

// self-check
const _k: Key[] = [{ t: 0, v: 0, ease: 'linear' }, { t: 1, v: 10, ease: 'smooth' }, { t: 2, v: 20, ease: 'linear' }]
console.assert(sample(_k, 0.5, 'number') === 5 && sample(_k, 1.5, 'number') === 15 && sample(_k, 3, 'number') === 20, 'sample()')
console.assert(sample([{ t: 0, v: '#000000', ease: 'linear' }, { t: 1, v: '#ffffff', ease: 'linear' }], 0.5, 'color') === '#808080', 'sample() color')

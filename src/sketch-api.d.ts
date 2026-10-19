// Globals available to every sketch in the Workbench.

type ParamSpec =
  | number                                  // number box
  | [number, number, number, number?]       // [value, min, max, step] → slider
  | boolean                                 // checkbox
  | string                                  // '#rrggbb' → colour picker, otherwise text
  | string[]                                // options → dropdown (first is default)
  | { value: any; min?: number; max?: number; step?: number; options?: string[]; label?: string }

type ParamValue<S> =
  S extends boolean ? boolean :
  S extends number | [number, ...any[]] ? number :
  S extends string | string[] ? string :
  S extends { value: infer V } ? V : any

/**
 * Expose values in the Inspector and make them animatable on the Timeline.
 * Returns a live object — read it every frame (`P.speed`), don't copy values out once.
 * @example const P = params({ count: [2000, 100, 10000, 1], speed: [1, 0, 5], color: '#ff5c39', trails: true })
 */
declare function params<T extends Record<string, ParamSpec>>(schema: T): { readonly [K in keyof T]: ParamValue<T[K]> }
/** Same, shown as a collapsible group in the Inspector. Keys share one namespace across groups. */
declare function params<T extends Record<string, ParamSpec>>(group: string, schema: T): { readonly [K in keyof T]: ParamValue<T[K]> }

/** Timeline time in seconds. Deterministic during export — prefer it over millis() for animation. */
declare function time(): number
/** Timeline duration in seconds. */
declare const duration: number
/** The project seed. Math.random / p5 random / noise are already seeded with it. */
declare const seed: number

/** Project assets (drop files into the Assets panel). Plain relative paths also work: loadImage('photo.jpg'). */
declare const assets: {
  /** Blob URL for any asset — pass to loadImage, TextureLoader, fetch, etc. */
  url(name: string): string
  has(name: string): boolean
  /** Asset names, optionally filtered by kind. */
  list(kind?: 'image' | 'video' | 'audio' | 'font' | 'model' | 'hdr' | 'data' | 'other'): string[]
  first(kind?: 'image' | 'video' | 'audio' | 'font' | 'model' | 'hdr' | 'data' | 'other'): string | undefined
  image(name: string): Promise<HTMLImageElement>
  /** Muted, looping video element. During export it is frame-accurately seeked to the timeline. */
  video(name: string, opts?: { loop?: boolean; muted?: boolean }): HTMLVideoElement
  audio(name: string): HTMLAudioElement
  text(name: string): Promise<string>
  json(name: string): Promise<any>
  buffer(name: string): Promise<ArrayBuffer>
  /** Registers a font file and returns its CSS family name (use with textFont / ctx.font). */
  font(name: string): Promise<string>
  /** three.js sRGB texture. */
  texture(name: string): Promise<import('three').Texture>
  /** GLB/GLTF via three's GLTFLoader. */
  model(name: string): Promise<import('three/addons/loaders/GLTFLoader.js').GLTF>
  /** .hdr / .exr / image as an equirectangular environment map. */
  environment(name: string): Promise<import('three').Texture>
}

// Offline export: re-runs the sketch in a hidden iframe on a virtual clock at the target resolution,
// steps it frame by frame and encodes. Never screenshots the preview.
import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality, WebMOutputFormat, getFirstEncodableVideoCodec, type VideoCodec } from 'mediabunny'
import { downloadZip } from 'client-zip'
import type { Session } from './runner'

export type Format = 'png' | 'jpeg' | 'webp' | 'mp4' | 'webm' | 'webm-alpha' | 'png-seq'
export const isVideo = (f: Format) => f === 'mp4' || f === 'webm' || f === 'webm-alpha'
export const isStill = (f: Format) => f === 'png' || f === 'jpeg' || f === 'webp'

export interface ExportJob {
  format: Format
  width: number
  height: number
  start: number // seconds; frames before start are simulated but not captured
  end: number
  fps: number
  quality: 'high' | 'very-high' | number // number = Mbps
  // Creates a virtual-clock session; `values` gets evaluated params, `time` is read by the sketch.
  session: (dpr: number, values: Record<string, any>, time: () => number) => Session
  evaluate: (t: number, out: Record<string, any>) => void
  logicalWidth: number
  progress: (done: number, total: number) => void
  signal: AbortSignal
}

export async function render(job: ExportJob): Promise<Blob> {
  const { width: W, height: H, fps } = job
  const values: Record<string, any> = {}
  let t = 0
  job.evaluate(0, values)
  const session = job.session(W / job.logicalWidth, values, () => t)
  const frame = Object.assign(document.createElement('canvas'), { width: W, height: H })
  const ctx = frame.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  const draw = (c: HTMLCanvasElement) => { ctx.clearRect(0, 0, W, H); ctx.drawImage(c, 0, 0, W, H) }

  let output: Output | undefined
  try {
    await session.ready
    const first = Math.round(job.start * fps), last = isStill(job.format) ? first : Math.max(first, Math.round(job.end * fps) - 1)
    let addFrame: (i: number) => Promise<void>
    let finish: () => Promise<Blob>

    if (isStill(job.format)) {
      addFrame = async () => {}
      finish = () => new Promise((res, rej) => frame.toBlob(b => (b ? res(b) : rej(new Error('Encoding failed — image too large?'))), 'image/' + job.format, 0.95))
    } else if (job.format === 'png-seq') {
      const files: { name: string; input: Blob }[] = []
      addFrame = async i => {
        const blob = await new Promise<Blob>(res => frame.toBlob(b => res(b!), 'image/png'))
        files.push({ name: `frame_${String(i - first).padStart(5, '0')}.png`, input: blob })
      }
      finish = () => downloadZip(files).blob()
    } else {
      const webm = job.format !== 'mp4'
      const alpha = job.format === 'webm-alpha'
      const codecs: VideoCodec[] = alpha ? ['vp9', 'vp8'] : webm ? ['vp9', 'av1', 'vp8'] : ['avc', 'hevc', 'av1', 'vp9']
      const quality = typeof job.quality === 'number' ? new Quality(job.quality * 1e6) : new Quality(job.quality)
      const codec = await getFirstEncodableVideoCodec(codecs, { width: W, height: H, quality, frameRate: fps })
      if (!codec) throw new Error(`This browser can't encode ${job.format.toUpperCase()} at ${W}×${H}. Try another format, a smaller size, or Chrome/Edge.`)
      output = new Output({ format: webm ? new WebMOutputFormat() : new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() })
      const source = new CanvasSource(frame, { codec, quality, alpha: alpha ? 'keep' : 'discard', keyFrameInterval: 1 })
      output.addVideoTrack(source, { frameRate: fps })
      await output.start()
      addFrame = i => source.add((i - first) / fps, 1 / fps)
      finish = async () => {
        await output!.finalize()
        return new Blob([(output!.target as BufferTarget).buffer!], { type: webm ? 'video/webm' : 'video/mp4' })
      }
    }

    for (let i = 0; i <= last; i++) {
      if (job.signal.aborted) throw new DOMException('Export cancelled', 'AbortError')
      t = i / fps
      job.evaluate(t, values)
      await session.step(t * 1000, draw)
      if (i >= first) await addFrame(i)
      job.progress(i + 1, last + 1)
      if (i % 4 === 3) await new Promise(r => setTimeout(r)) // keep the UI responsive
    }
    return await finish()
  } catch (e) {
    await output?.cancel().catch(() => {})
    throw e
  } finally {
    session.destroy()
  }
}

export function download(blob: Blob, name: string) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
}

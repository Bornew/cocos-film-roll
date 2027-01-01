import { fadeInExport } from './musicFade'
import type { RollId } from './RollPicker'
import { createScene, filmFilter, type FrameView } from './filmScene'

type Frame = { view?: FrameView; rightView?: FrameView; date: string; still?: string; motion?: string; grade?: string; naturalColor?: boolean }
type Media = HTMLVideoElement | HTMLImageElement

function loadFrame(frame: Frame, signal: AbortSignal): Promise<Media> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted()
    const timer = window.setTimeout(() => fail(new Error('Media load timed out')), 30000)
    const cancel = () => fail(signal.reason)
    const cleanup = () => {
      clearTimeout(timer)
      signal.removeEventListener('abort', cancel)
    }
    function fail(error: unknown) {
      cleanup()
      reject(error)
    }
    signal.addEventListener('abort', cancel)
    decodeFrame(frame).then(media => { cleanup(); resolve(media) }, fail)
  })
}

async function decodeFrame(frame: Frame): Promise<Media> {
  if (frame.motion) {
    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    video.preload = 'auto'
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve()
      video.onerror = () => reject(new Error('Video unavailable'))
      video.src = frame.motion!
    })
    return video
  }
  const photo = new Image()
  photo.src = frame.still!
  await photo.decode()
  return photo
}

// Reuse a single grain tile so a still photo stays still throughout the export.
const grainTiles = new WeakMap<CanvasRenderingContext2D, CanvasPattern>()
function printTexture(ctx: CanvasRenderingContext2D) {
  let grain = grainTiles.get(ctx)
  if (!grain) {
    const tile = document.createElement('canvas')
    tile.width = tile.height = 160
    const surface = tile.getContext('2d')!
    const pixels = surface.createImageData(160, 160)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const tone = Math.random() * 255
      pixels.data.set([tone, tone, tone, 255], i)
    }
    surface.putImageData(pixels, 0, 0)
    grain = ctx.createPattern(tile, 'repeat')!
    grainTiles.set(ctx, grain)
  }
  ctx.save()
  ctx.translate(552, 368)
  ctx.scale(1.5, 1)
  const edge = ctx.createRadialGradient(0, 0, 255, 0, 0, 546)
  edge.addColorStop(0, '#32180300')
  edge.addColorStop(1, '#32180331')
  ctx.fillStyle = edge
  ctx.fillRect(-368, -368, 736, 736)
  ctx.restore()
  ctx.save()
  ctx.globalCompositeOperation = 'soft-light'
  ctx.globalAlpha = .12
  ctx.fillStyle = grain
  ctx.fillRect(0, 0, 1104, 736)
  ctx.restore()
}

function draw(ctx: CanvasRenderingContext2D, media: Media | null, item: Frame | undefined, lines: string[], seconds: number) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, 1104, 736)
  ctx.clip()
  if (media) {
    const w = media instanceof HTMLVideoElement ? media.videoWidth : media.naturalWidth
    const h = media instanceof HTMLVideoElement ? media.videoHeight : media.naturalHeight
    const drawView = (view?: FrameView, rightOnly = false) => {
      const { zoom = 1, x = .5, y = .5, flipX } = view ?? {}
      const scale = Math.max(1104 / w, 736 / h) * zoom
      ctx.save()
      ctx.filter = filmFilter(item)
      if (rightOnly) {
        ctx.beginPath()
        ctx.rect(552, 0, 552, 736)
        ctx.clip()
      }
      ctx.translate((1104 - w * scale) * x, (736 - h * scale) * y)
      if (flipX) {
        ctx.translate(w * scale, 0)
        ctx.scale(-1, 1)
      }
      ctx.drawImage(media, 0, 0, w * scale, h * scale)
      ctx.restore()
    }
    drawView(item?.view)
    if (item?.rightView) drawView(item.rightView, true)
    if (!item?.naturalColor) printTexture(ctx)
    const shade = ctx.createLinearGradient(0, 550, 0, 736)
    shade.addColorStop(0, 'transparent')
    shade.addColorStop(1, '#1f170f99')
    ctx.fillStyle = shade
    ctx.fillRect(0, 550, 1104, 186)
    ctx.fillStyle = '#ffca37'
    ctx.font = '46px monospace'
    ctx.textAlign = 'right'
    ctx.fillText((item?.date ?? '').slice(2).replaceAll('-', ' '), 1074, 698)
  } else {
    const leak = ctx.createLinearGradient(0, 0, 350, 35)
    leak.addColorStop(0, '#a54926')
    leak.addColorStop(.25, '#53291c')
    leak.addColorStop(1, '#201a17')
    ctx.fillStyle = leak
    ctx.fillRect(0, 0, 1104, 736)
    ctx.fillStyle = '#f5e5ca'
    ctx.textAlign = 'center'
    ctx.font = '53px monospace'
    // Match the extra space before lines two and four on the film strip.
    const baseline = (i: number) => 78 * i + (i >= 1 ? 32 : 0) + (i >= 3 ? 32 : 0)
    const firstBaseline = 380 - baseline(lines.length - 1) / 2
    lines.forEach((line, i) => {
      const t = Math.min(1, Math.max(0, (seconds - .25 - i * .6 / Math.max(1, lines.length - 1)) / 2.5))
      ctx.globalAlpha = t * t * (3 - 2 * t)
      ctx.filter = t === 1 ? 'none' : 'blur(' + 10 * (1 - t) ** 2 + 'px)'
      ctx.fillText(line, 552, firstBaseline + baseline(i), 1030)
    })
  }
  ctx.restore()
}

async function recordRoll(mimeType: string, roll: RollId, horizontal: boolean, frames: Frame[], lines: string[], music: string, signal: AbortSignal, progress: (p: number) => void) {
  const canvas = document.createElement('canvas')
  const audio = new AudioContext()
  const ready = audio.resume()
  const scene = await createScene(canvas, horizontal, roll).catch(error => {
    void audio.close()
    throw error
  })
  const output = audio.createMediaStreamDestination()
  const stream = canvas.captureStream(24)
  stream.addTrack(output.stream.getAudioTracks()[0])
  let recorder: MediaRecorder | undefined
  let current: Media | null = null
  try {
    const [buffer, first] = await Promise.all([
      fetch(music, { signal }).then(r => r.arrayBuffer()).then(data => audio.decodeAudioData(data)),
      loadFrame(frames[0], signal), ready
    ])
    signal.throwIfAborted()
    const score = audio.createBufferSource()
    score.buffer = buffer
    score.loop = true
    const volume = audio.createGain()
    score.connect(volume).connect(output)
    const chunks: Blob[] = []
    let writer: MediaRecorder
    try {
      writer = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4500000 })
      writer.start(1000)
    } catch {
      throw new EncodingFailure()
    }
    recorder = writer
    const stopped = new Promise<void>(resolve => { writer.onstop = () => resolve() })
    writer.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }
    const musicStart = audio.currentTime
    fadeInExport(volume.gain, musicStart)
    score.start(musicStart)
    // Preload just one exposure ahead so long rolls do not retain all decoded photos.
    let next: Promise<Media | null> = Promise.resolve(first)
    for (let i = 0; i <= frames.length; i++) {
      current = await next
      signal.throwIfAborted()
      if (i < frames.length && !current) throw new Error('Media unavailable')
      next = frames[i + 1] ? loadFrame(frames[i + 1], signal).catch(() => null) : Promise.resolve(null)
      const video = current instanceof HTMLVideoElement ? current : null
      const frame = scene.addFrame()
      const item = frames[i]
      draw(frame, current, item, lines, 0)
      const pullTime = scene.pullTime(i)
      const pulling = audio.currentTime
      while (true) {
        signal.throwIfAborted()
        if (writer.state !== 'recording') throw new EncodingFailure()
        const elapsed = Math.min(pullTime, audio.currentTime - pulling)
        scene.paint(i, elapsed)
        progress((i + .4 * elapsed / pullTime) / (frames.length + 1))
        if (elapsed >= pullTime) break
        await new Promise(resolve => setTimeout(resolve, 33))
      }
      if (video) {
        const pause = () => video.pause()
        signal.addEventListener('abort', pause)
        try { await video.play() } finally { signal.removeEventListener('abort', pause) }
      }
      const duration = video ? video.duration : current ? 3 : 5
      const start = audio.currentTime
      if (!current) {
        volume.gain.setValueAtTime(1, start + 3)
        volume.gain.linearRampToValueAtTime(0, start + 5)
      }
      let lastTime = -1
      let lastAdvance = performance.now()
      while (true) {
        signal.throwIfAborted()
        if (writer.state !== 'recording') throw new EncodingFailure()
        if (video?.error) throw new Error('Recording interrupted')
        const seconds = video ? video.currentTime : audio.currentTime - start
        if (seconds > lastTime) {
          lastTime = seconds
          lastAdvance = performance.now()
        } else if (performance.now() - lastAdvance > 15000) {
          throw new Error('Playback stalled')
        }
        if (video || !current) draw(frame, current, item, lines, seconds)
        scene.paint(i, pullTime, !current ? seconds : 0)
        progress((i + .4 + .6 * Math.min(seconds / duration, 1)) / (frames.length + 1))
        if (video ? video.ended : seconds >= duration) break
        await new Promise(resolve => setTimeout(resolve, video ? 40 : 66))
      }
    }
    writer.stop()
    await stopped
    if (!chunks.length) throw new EncodingFailure()
    return new Blob(chunks, { type: mimeType.split(';')[0] })
  } finally {
    if (current instanceof HTMLVideoElement) current.pause()
    if (recorder?.state === 'recording') recorder.stop()
    stream.getTracks().forEach(track => track.stop())
    void audio.close()
  }
}

class EncodingFailure extends Error {}

export async function exportRoll(roll: RollId, horizontal: boolean, frames: Frame[], lines: string[], music: string, signal: AbortSignal, progress: (p: number) => void) {
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream || !window.AudioContext) {
    throw new Error('Unsupported browser')
  }
  // Some browsers advertise MP4 even when the device cannot start its encoder.
  for (const type of ['video/mp4', 'video/webm;codecs=vp8,opus']) {
    if (!MediaRecorder.isTypeSupported(type)) continue
    try {
      return await recordRoll(type, roll, horizontal, frames, lines, music, signal, progress)
    } catch (error) {
      signal.throwIfAborted()
      if (!(error instanceof EncodingFailure)) throw error
    }
  }
  throw new EncodingFailure()
}

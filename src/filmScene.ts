import { filmBase, filmLeader, filmEdge } from './filmEdge'
import type { RollId } from './RollPicker'
import grades from './filmGrades.json'
import { cartridge } from './cartridge'

export type FrameView = { zoom: number; x: number; y: number; flipX?: boolean }

// Align the scaled overflow in display coordinates, even when mirrored.
export function frameStyle(view?: FrameView) {
  if (!view) return {}
  const { zoom, x, y, flipX } = view
  return {
    transformOrigin: '0 0',
    transform: `translate(${((1 - zoom) * x + (flipX ? zoom : 0)) * 100}%, ${(1 - zoom) * y * 100}%) scale(${flipX ? -zoom : zoom}, ${zoom})`,
  }
}

export const msPerFrame = 2400
const defaultFilter = 'contrast(.975) brightness(1.01) saturate(.98) sepia(.055)'
const filters: Readonly<Record<string, string>> = grades

export function filmFilter(frame?: { naturalColor?: boolean; grade?: string }) {
  return filters[frame?.grade ?? ''] ?? (frame?.naturalColor ? 'none' : defaultFilter)
}

const intro = 1.45
const advance = msPerFrame / 1000

function surface(width: number, height: number, alpha = false) {
  const canvas = document.createElement('canvas')
  canvas.width = width * 2
  canvas.height = height * 2
  const ctx = canvas.getContext('2d', { alpha })!
  ctx.scale(2, 2)
  return ctx
}

function backdrop(width: number, height: number, owner: string) {
  const ctx = surface(width, height)
  const grain = ctx.createImageData(width * 2, height * 2)
  for (let i = 0; i < grain.data.length; i += 4) {
    const tone = 28 + Math.random() * 20
    grain.data.set([tone + 2, tone, tone - 2, 255], i)
  }
  ctx.putImageData(grain, 0, 0)
  ctx.fillStyle = '#efb83d'
  ctx.font = '600 21px Oswald'
  const title = '2026 FILM ROLL'
  const right = ctx.measureText(title).width
  ctx.font = '27px Lobster'
  const left = ctx.measureText(owner).width
  const x = (width - left - right - 7) / 2
  ctx.fillText(owner, x, 40)
  ctx.font = '600 21px Oswald'
  ctx.fillText(title, x + left + 7, 40)
  return ctx.canvas
}

export async function createScene(canvas: HTMLCanvasElement, horizontal: boolean, roll: RollId) {
  const box = new Image()
  box.src = cartridge.sheet
  const owner = roll === 'fuzzy' ? 'Fuzzy’s' : 'Coco’s'
  const outline = new Path2D(cartridge.outline)
  await Promise.all([box.decode(), document.fonts.load('27px Lobster'), document.fonts.load('600 21px Oswald')])
  const width = horizontal ? 768 : 432
  const height = horizontal ? 432 : 768
  canvas.width = width * 2
  canvas.height = height * 2
  const ctx = canvas.getContext('2d', { alpha: false })!
  ctx.scale(2, 2)
  const background = backdrop(width, height, owner)
  const strip = horizontal ? 252 : 270
  const pitch = horizontal ? (strip - 34) * 1.5 + 8 : (strip - 36) * 2 / 3 + 8
  const frameWidth = horizontal ? pitch : strip
  const frameHeight = horizontal ? strip : pitch
  const photos: HTMLCanvasElement[] = []

  const { tile, width: rail } = filmEdge(horizontal, pitch)

  function addFrame() {
    const frame = surface(frameWidth, frameHeight, true)
    frame.fillStyle = filmBase
    if (horizontal) frame.fillRect(0, rail, pitch, strip - 2 * rail)
    else frame.fillRect(rail, 0, strip - 2 * rail, pitch)
    frame.save()
    for (let side = 0; side < 2; side++) {
      if (side) {
        frame.translate(horizontal ? 0 : strip, horizontal ? strip : 0)
        frame.scale(horizontal ? 1 : -1, horizontal ? -1 : 1)
      }
      if (horizontal) frame.drawImage(tile, 0, 0, pitch, rail)
      else frame.drawImage(tile, 0, 0, rail, pitch)
    }
    frame.restore()
    photos.unshift(frame.canvas)
    // Only retain the portion of film that can still be visible.
    photos.length = Math.min(photos.length, 4)
    frame.translate(horizontal ? 4 : 18, horizontal ? 17 : 4)
    frame.scale((frameWidth - (horizontal ? 8 : 36)) / 1104, (frameHeight - (horizontal ? 34 : 8)) / 736)
    return frame
  }

  function paint(index: number, seconds: number, creditTime = 0) {
    const elapsed = seconds - (index === 0 ? intro : 0)
    const t = Math.min(1, Math.max(0, elapsed / advance))
    const travel = 1 - (1 - Math.min(1, Math.max(0, elapsed / .4))) ** 3
    const camera = strip * 904 / 700
    const depth = camera * 492 / 904
    const track = horizontal ? height / 2 + 25 - camera * .03 : width / 2
    const rest = horizontal ? (width + depth) / 2 : (height + depth) / 2 + 6 - height * .05
    const slot = rest + (depth + (horizontal ? 18 : 79) - rest) * travel
    const nudge = elapsed < 0 ? 15 * Math.sin(Math.PI * Math.min(1, Math.max(0, (seconds - .38) / .76))) ** 2 : 0
    // Smooth the ends of the pull while keeping the middle nearly linear.
    const pull = (t + t * t * (3 - 2 * t)) / 2
    ctx.drawImage(background, 0, 0, width, height)
    if (creditTime > 0) {
      ctx.save()
      ctx.globalAlpha = Math.min(1, creditTime * 2)
      ctx.fillStyle = '#e3bd91'
      ctx.textAlign = 'center'
      ctx.font = '10px monospace'
      if (roll === 'fuzzy') {
        ctx.fillText('Cool Cat (DiCE EDiT) · Queen', width / 2, 55)
      } else {
        ctx.fillText('When I Realized It Was Love · DANIEL', width / 2, 55)
      }
      ctx.restore()
    }
    ctx.fillStyle = '#ffdda21a'
    ctx.fillRect(width * .13 + Math.sin(seconds * 2) * 1.5, 0, .5, height)
    ctx.save()
    ctx.translate(horizontal ? slot : track, horizontal ? track : slot)
    if (horizontal) ctx.rotate(-Math.PI / 2)
    ctx.save()
    ctx.beginPath()
    ctx.rect(-strip / 2, 0, strip, Math.max(width, height))
    ctx.clip()
    photos.forEach((photo, i) => {
      const offset = (i + pull - 1) * pitch + nudge
      ctx.save()
      ctx.translate(-strip / 2, offset)
      if (horizontal) {
        ctx.translate(strip, 0)
        ctx.rotate(Math.PI / 2)
      }
      ctx.drawImage(photo, 0, 0, frameWidth, frameHeight)
      ctx.restore()
    })
    ctx.translate(0, (index + pull) * pitch + nudge)
    ctx.fillStyle = filmLeader
    ctx.beginPath()
    ctx.roundRect(-strip / 2, 0, strip, 32, [0, 0, 6, 6])
    ctx.fill()
    ctx.font = '13px monospace'
    ctx.textAlign = 'center'
    ctx.fillStyle = '#f6bb58'
    const label = horizontal ? '2026 Memories' : owner + " 2026 Memories"
    ctx.fillText(label, 0, 20)
    const rule = (strip - ctx.measureText(label).width) / 2 - 12
    for (const y of [12, 15, 18]) {
      ctx.fillRect(-strip / 2, y, rule, 1)
      ctx.fillRect(strip / 2 - rule, y, rule, 1)
    }
    ctx.restore()
    ctx.beginPath()
    ctx.rect(-camera, -depth, camera * 2, depth + 1)
    ctx.rect(-camera, 1, camera - strip / 2 + rail, 40)
    ctx.rect(strip / 2 - rail, 1, camera - strip / 2 + rail, 40)
    ctx.clip()
    const contact = ctx.createLinearGradient(0, 1, 0, 18)
    contact.addColorStop(0, '#040302bf')
    contact.addColorStop(.18, '#04030259')
    contact.addColorStop(.48, '#0403021f')
    contact.addColorStop(1, 'transparent')
    ctx.fillStyle = contact
    ctx.fillRect(-strip / 2, 1, strip, 17)
    ctx.translate(-camera * .53, 1 - depth)
    ctx.scale(camera / cartridge.width, depth / cartridge.height)
    ctx.translate(-cartridge.x, -cartridge.y)
    ctx.shadowColor = '#0008'
    ctx.shadowBlur = 16
    ctx.fillStyle = '#15110d'
    ctx.fill(outline)
    ctx.shadowColor = 'transparent'
    ctx.clip(outline)
    ctx.drawImage(box, 0, -cartridge.offset[roll])
    ctx.restore()
  }

  return { addFrame, paint, pullTime: (index: number) => advance + (index === 0 ? intro : 0) }
}

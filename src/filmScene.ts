import canisterUrl from './assets/coco-2026.png?inline'

export const msPerFrame = 2400
const intro = 1.45
const advance = msPerFrame / 1000

function surface(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width * 2
  canvas.height = height * 2
  const ctx = canvas.getContext('2d', { alpha: false })!
  ctx.scale(2, 2)
  return ctx
}

function backdrop(width: number, height: number) {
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
  const left = ctx.measureText('Coco’s').width
  const x = (width - left - right - 7) / 2
  ctx.fillText('Coco’s', x, 40)
  ctx.font = '600 21px Oswald'
  ctx.fillText(title, x + left + 7, 40)
  return ctx.canvas
}

export async function createScene(canvas: HTMLCanvasElement, horizontal: boolean) {
  const box = new Image()
  box.src = canisterUrl
  await Promise.all([box.decode(), document.fonts.load('27px Lobster'), document.fonts.load('600 21px Oswald')])
  const width = horizontal ? 768 : 432
  const height = horizontal ? 432 : 768
  canvas.width = width * 2
  canvas.height = height * 2
  const ctx = canvas.getContext('2d', { alpha: false })!
  ctx.scale(2, 2)
  const background = backdrop(width, height)
  const strip = horizontal ? 264 : 282
  const pitch = horizontal ? (strip - 34) * 1.5 + 8 : (strip - 36) * 2 / 3 + 8
  const frameWidth = horizontal ? pitch : strip
  const frameHeight = horizontal ? strip : pitch
  const photos: HTMLCanvasElement[] = []

  function addFrame() {
    const frame = surface(frameWidth, frameHeight)
    frame.fillStyle = '#303031'
    frame.fillRect(0, 0, frameWidth, frameHeight)
    frame.fillStyle = '#f8f4e9'
    const holes = horizontal ? 16 : 7
    for (let i = 0; i < holes; i++) {
      for (const side of [5, strip - 12]) {
        const along = (i + .5) * pitch / holes - 5
        frame.beginPath()
        if (horizontal) frame.roundRect(along, side, 10, 7, 1.5)
        else frame.roundRect(side, along, 7, 10, 1.5)
        frame.fill()
      }
    }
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
    const camera = strip * 486 / 376
    const depth = camera * 296 / 486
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
      ctx.fillText('Lady Marie · Blue Dot Sessions · Free Music Archive', width / 2, 55)
      ctx.fillText('Edited · creativecommons.org/licenses/by-nc/4.0/', width / 2, 68)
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
    ctx.fillStyle = '#0d0d0c'
    ctx.beginPath()
    ctx.roundRect(-strip / 2, 0, strip, 32, [0, 0, 6, 6])
    ctx.fill()
    ctx.font = '13px monospace'
    ctx.textAlign = 'center'
    ctx.fillStyle = '#f6bb58'
    const label = horizontal ? '2026 Memories' : 'Coco’s 2026 Memories'
    ctx.fillText(label, 0, 20)
    const rule = (strip - ctx.measureText(label).width) / 2 - 12
    for (const y of [12, 15, 18]) {
      ctx.fillRect(-strip / 2, y, rule, 1)
      ctx.fillRect(strip / 2 - rule, y, rule, 1)
    }
    ctx.restore()
    ctx.shadowColor = '#0008'
    ctx.shadowBlur = 16
    ctx.drawImage(box, -camera * .53, 1 - depth, camera, depth)
    ctx.restore()
  }

  return { addFrame, paint, pullTime: (index: number) => advance + (index === 0 ? intro : 0) }
}

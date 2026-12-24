// One perforation pitch, shared by the live strip and the video renderer.
export const holesPerFrame = (horizontal: boolean) => horizontal ? 8 : 4

export const filmBase = '#020202ce'

export function filmEdge(horizontal: boolean, pitch: number) {
  const width = horizontal ? 17 : 18
  // The long axis follows the direction of film travel. Change the space between holes,
  // not the cutout dimensions, when the frame pitch changes.
  const count = holesPerFrame(horizontal)
  const length = Math.max(1, Math.round(pitch * 4) / 4)
  const step = length / count
  const across = 6.5
  const along = Math.min(20, step * .54)
  const tile = document.createElement('canvas')
  tile.width = (horizontal ? length : width) * 4
  tile.height = (horizontal ? width : length) * 4
  const ctx = tile.getContext('2d')!
  if (horizontal) ctx.setTransform(0, 4, 4, 0, 0, 0)
  else ctx.scale(4, 4)

  // Smoked acetate, with a thin polished cut edge and a darker image gate.
  const base = ctx.createLinearGradient(0, 0, width, 0)
  base.addColorStop(0, '#b5aa9873')
  base.addColorStop(.045, '#080707ea')
  base.addColorStop(.22, '#030302d6')
  base.addColorStop(.55, filmBase)
  base.addColorStop(.87, '#050404df')
  base.addColorStop(1, '#020202ee')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, width, length)

  // A single soft reflection across the acetate, cut through with the holes.
  const sheen = ctx.createLinearGradient(0, 0, width, length)
  sheen.addColorStop(0, '#ffeacc00')
  sheen.addColorStop(.23, '#ffeacc02')
  sheen.addColorStop(.37, '#fff2dd0b')
  sheen.addColorStop(.52, '#ffeacc00')
  sheen.addColorStop(.86, '#ffeacc04')
  sheen.addColorStop(1, '#ffeacc00')
  ctx.fillStyle = sheen
  ctx.fillRect(0, 0, width, length)

  ctx.beginPath()
  for (let i = 0; i < count; i++) {
    const start = (i + .5) * step - along / 2
    ctx.roundRect((width - across) / 2, start, across, along, 1.25)
  }
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fillStyle = 'black'
  ctx.fill()
  ctx.globalCompositeOperation = 'source-over'
  ctx.strokeStyle = '#ead4b545'
  ctx.lineWidth = .55
  ctx.stroke()
  return { tile, width, backgroundImage: `url(${tile.toDataURL()})` }
}

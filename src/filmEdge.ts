// One perforation pitch, shared by the live strip and the video renderer.
export const holesPerFrame = (horizontal: boolean) => horizontal ? 8 : 4

export const filmBase = '#211009db'

export function filmEdge(horizontal: boolean, pitch: number) {
  const width = horizontal ? 17 : 18
  // Punch across the rail, rotating the cutout with the strip.
  const count = holesPerFrame(horizontal)
  const length = Math.max(1, Math.round(pitch * 4) / 4)
  const step = length / count
  const across = 11.5
  const along = Math.min(8.25, step * .46)
  const tile = document.createElement('canvas')
  tile.width = (horizontal ? length : width) * 4
  tile.height = (horizontal ? width : length) * 4
  const ctx = tile.getContext('2d')!
  if (horizontal) ctx.setTransform(0, 4, 4, 0, 0, 0)
  else ctx.scale(4, 4)

  // Smoked acetate, with a thin polished cut edge and a darker image gate.
  const base = ctx.createLinearGradient(0, 0, width, 0)
  base.addColorStop(0, '#c8956875')
  base.addColorStop(.045, '#190c07ed')
  base.addColorStop(.22, '#291309d7')
  base.addColorStop(.55, filmBase)
  base.addColorStop(.87, '#1d0d07e0')
  base.addColorStop(1, '#160a06ed')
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
    ctx.roundRect((width - across) / 2, start, across, along, 1.65)
  }
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fillStyle = 'black'
  ctx.fill()
  ctx.globalCompositeOperation = 'source-over'
  ctx.strokeStyle = '#ecc39a42'
  ctx.lineWidth = .55
  ctx.stroke()
  return { tile, width, backgroundImage: `url(${tile.toDataURL()})` }
}

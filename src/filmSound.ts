// Short, damped impacts for the pawl engaging and the frame locking into place.
function clickBuffer(ctx: AudioContext, lock: boolean) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .1), ctx.sampleRate)
  const samples = buffer.getChannelData(0)
  function strike(delay: number, pitch: number, level: number) {
    for (let i = Math.round(delay * ctx.sampleRate); i < samples.length; i++) {
      const t = i / ctx.sampleRate - delay
      const phase = 2 * Math.PI * pitch * t
      const attack = (Math.random() * 2 - 1) * Math.exp(-t * 550)
      const body = Math.sin(phase) * Math.exp(-t * 96)
      const metal = Math.sin(phase * 3.72) * Math.exp(-t * 185)
      samples[i] += level * (attack + .6 * body + .38 * metal)
    }
  }
  strike(0, lock ? 930 : 680, lock ? .105 : .24)
  strike(lock ? .014 : .035, lock ? 420 : 1380, lock ? .08 : .15)
  return buffer
}

export function createFilmSound() {
  const ctx = new AudioContext()
  const engage = clickBuffer(ctx, false)
  const lock = clickBuffer(ctx, true)
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const samples = noise.getChannelData(0)
  // A slightly uneven scrape as the perforations slide over the gate.
  for (let i = 0; i < samples.length; i++) {
    const phase = i / samples.length * 2 * Math.PI
    const texture = .78 + .22 * Math.cos(phase * 8) + .09 * Math.sin(phase * 19)
    samples[i] = (Math.random() * 2 - 1) * texture
  }

  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = .85
  const level = ctx.createGain()
  level.gain.value = 0
  filter.connect(level).connect(ctx.destination)
  let friction: AudioBufferSourceNode | undefined
  let pendingMove = 0
  let pendingLock = 0
  let lastMove = 0

  function click(buffer: AudioBuffer) {
    if (ctx.state !== 'running') return
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(ctx.destination)
    source.start()
  }

  function stop() {
    pendingMove = 0
    window.clearTimeout(pendingLock)
    if (!friction) return
    const now = ctx.currentTime
    level.gain.cancelScheduledValues(now)
    level.gain.setTargetAtTime(0, now, .009)
    friction.stop(now + .05)
    friction = undefined
  }

  return {
    begin() {
      stop()
      lastMove = performance.now()
      if (ctx.state !== 'running') {
        // Replay the first movement if the audio device was still waking up.
        void ctx.resume().then(() => {
          if (pendingMove) this.move(pendingMove)
        }).catch(() => {})
      }
    },
    move(delta: number) {
      if (!delta) return
      if (ctx.state !== 'running') {
        pendingMove = delta
        return
      }
      pendingMove = 0
      const time = performance.now()
      const speed = Math.min(1, Math.abs(delta) * 1000 / Math.max(8, time - lastMove) / 4)
      lastMove = time
      const now = ctx.currentTime
      if (!friction) {
        click(engage)
        friction = ctx.createBufferSource()
        friction.buffer = noise
        friction.loop = true
        friction.connect(filter)
        friction.start()
      }
      friction.playbackRate.setTargetAtTime(.6 + speed * 1.8, now, .04)
      filter.frequency.setTargetAtTime(1150 + speed * 1200, now, .04)
      // Let the sound die away even when the finger stays down without moving.
      level.gain.cancelScheduledValues(now)
      level.gain.setTargetAtTime(.055 + speed * .058, now, .018)
      level.gain.setTargetAtTime(0, now + .045, .023)
    },
    settle(delay: number) {
      const moved = Boolean(friction)
      stop()
      if (moved) pendingLock = window.setTimeout(() => click(lock), delay)
    },
    stop,
    dispose() {
      stop()
      void ctx.close()
    },
  }
}

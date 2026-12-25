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
  strike(0, lock ? 930 : 680, lock ? .17 : .29)
  strike(lock ? .014 : .035, lock ? 420 : 1380, lock ? .13 : .18)
  return buffer
}

export function createFilmSound() {
  const ctx = new AudioContext()
  // Decode the existing rewind recording on first interaction, so the
  // return stroke can use the same unlocked output as the pull mechanism.
  let rewindBuffer: AudioBuffer | undefined
  let winding: AudioBufferSourceNode | undefined
  void fetch(import.meta.env.BASE_URL + 'assets/rewind-accelerating.wav')
    .then(response => response.arrayBuffer())
    .then(bytes => ctx.decodeAudioData(bytes))
    .then(buffer => { rewindBuffer = buffer })
    .catch(() => { /* Native audio remains available if decoding fails. */ })
  const engage = clickBuffer(ctx, false)
  const lock = clickBuffer(ctx, true)
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1

  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = .85
  const level = ctx.createGain()
  level.gain.value = 0
  filter.connect(level).connect(ctx.destination)
  const silence = ctx.createBuffer(1, 1, ctx.sampleRate)
  let primed = false
  let friction: AudioBufferSourceNode | undefined
  let pendingMove: { delta: number; holes: number } | undefined
  let pendingLock = 0
  let lastMove = 0
  let velocity = 0

  function click(buffer: AudioBuffer) {
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(ctx.destination)
    source.start()
  }

  function stop() {
    winding?.stop()
    winding = undefined
    pendingMove = undefined
    window.clearTimeout(pendingLock)
    if (!friction) return
    const now = ctx.currentTime
    level.gain.cancelScheduledValues(now)
    level.gain.setTargetAtTime(0, now, .009)
    friction.stop(now + .05)
    friction = undefined
  }

  return {
    rewind() {
      if (!rewindBuffer || ctx.state !== 'running') return false
      const source = ctx.createBufferSource()
      source.buffer = rewindBuffer
      const gain = ctx.createGain()
      gain.gain.value = 1.8
      source.connect(gain).connect(ctx.destination)
      source.onended = () => {
        if (winding === source) winding = undefined
        gain.disconnect()
      }
      source.start()
      winding = source
      return true
    },
    begin() {
      stop()
      velocity = 0
      lastMove = performance.now()
      this.unlock()
      // Queue the mechanical click at press time, even while the context wakes up.
      click(engage)
    },
    unlock() {
      // Start a source inside the gesture, before the 300 ms hold delay.
      if (!primed || ctx.state !== 'running') {
        click(silence)
        primed = true
      }
      if (ctx.state !== 'running') {
        // Replay the first movement if the audio device was still waking up.
        void ctx.resume().then(() => {
          if (pendingMove) this.move(pendingMove.delta, pendingMove.holes)
        }).catch(() => {})
      }
    },
    move(delta: number, holes: number) {
      if (!delta) return
      if (ctx.state !== 'running') {
        pendingMove = { delta, holes }
        return
      }
      pendingMove = undefined
      const time = performance.now()
      // Smooth irregular pointer events over 20 ms, without counting time spent at rest.
      const dt = Math.max(1, Math.min(time - lastMove, 32))
      if (time - lastMove > 80) velocity = 0
      velocity += (Math.abs(delta) * 1000 / dt - velocity) * (1 - Math.exp(-dt / 20))
      const speed = velocity / (velocity + 1.8)
      lastMove = time
      const now = ctx.currentTime
      if (!friction) {
        friction = ctx.createBufferSource()
        friction.buffer = noise
        friction.loop = true
        friction.connect(filter)
        friction.start()
      }
      // Anchor the texture to sprocket position in both directions. At high
      // speeds individual holes blend into a continuous, slightly brighter scrape.
      const ripple = 1 + .24 * (1 - speed) * Math.cos(holes * 2 * Math.PI)
      filter.frequency.setTargetAtTime(900 + speed * 1450, now, .012)
      level.gain.cancelScheduledValues(now)
      // Keep the slow automatic feed audible under music. Bridge sparse
      // pointer updates while stop() still cuts the sound on release.
      const runningLevel = (.105 + .09 * speed) * .5
      level.gain.setTargetAtTime(runningLevel * ripple, now, .007)
      level.gain.setTargetAtTime(0, now + .075, .025)
    },
    tap() {
      if (ctx.state === 'running') click(engage)
      else void ctx.resume().then(() => {
        if (ctx.state === 'running' && performance.now() - lastMove < 500) click(engage)
      }).catch(() => {})
    },
    settle(delay: number) {
      const moved = Boolean(friction || pendingMove)
      stop()
      if (moved) pendingLock = window.setTimeout(() => {
        if (ctx.state === 'running') click(lock)
      }, delay)
    },
    stop,
    dispose() {
      stop()
      void ctx.close()
    },
  }
}

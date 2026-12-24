// Both the live soundtrack and the export ease in once, across the opening pull.
export const fadeSeconds = 1.6
export function introLevel(seconds: number) {
  const t = Math.min(1, Math.max(0, seconds / fadeSeconds))
  return .04 + .96 * t * t * (3 - 2 * t)
}

export function fadeInExport(gain: AudioParam, start: number) {
  const curve = Float32Array.from({ length: 65 }, (_, i) => introLevel(i * fadeSeconds / 64))
  gain.setValueCurveAtTime(curve, start, fadeSeconds)
}

// Some mobile browsers leave media-element volume under hardware control.
let mixer: AudioContext | undefined
const channels = new WeakMap<HTMLAudioElement, GainNode>()
export function resumeMixer() {
  if (mixer && mixer.state !== 'running') void mixer.resume().catch(() => {})
}

export function fadeInTrack(track: HTMLAudioElement) {
  let channel = channels.get(track)
  if (!channel) {
    try { track.volume = introLevel(0) } catch { /* Read-only volume */ }
    if (track.volume === 1) {
      try {
        mixer ??= new AudioContext()
        const gain = mixer.createGain()
        gain.connect(mixer.destination)
        mixer.createMediaElementSource(track).connect(gain)
        channels.set(track, gain)
        channel = gain
      } catch { return () => {} }
    }
  }

  let frame = 0
  let finished = false
  function update() {
    const level = introLevel(track.currentTime)
    if (channel) channel.gain.value = level
    else track.volume = level
    finished = level >= 1
    if (!finished && !track.paused) frame = requestAnimationFrame(update)
  }
  function start() {
    cancelAnimationFrame(frame)
    if (!finished) update()
  }
  if (channel) channel.gain.value = introLevel(0)
  track.addEventListener('playing', start)
  return () => {
    cancelAnimationFrame(frame)
    track.removeEventListener('playing', start)
  }
}

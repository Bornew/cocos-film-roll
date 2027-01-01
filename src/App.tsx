import { fadeInTrack, resumeMixer } from './musicFade'
import { filmBase, filmLeader, filmEdge, holesPerFrame } from './filmEdge'
import { createFilmSound } from './filmSound'
import { filmFilter, msPerFrame, frameStyle, type FrameView } from './filmScene'
import { exportRoll } from './exportRoll'
import './film-stock.css'
import './titles.css'
import './vinyl.css'
import imported from './film.json'
import fuzzyFrames from './fuzzy.json'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react'
import { Cartridge, RollPicker, type RollId } from './RollPicker'

const assetPathPrefix = `${import.meta.env.BASE_URL}assets`
const soundtrackUrl = `${assetPathPrefix}/when-i-realized-it-was-love.mp3`
type FilmFrame = { view?: FrameView; rightView?: FrameView; date: string; month: string; day: string; kind: 'Photo' | 'Video'; still?: string; motion?: string; grade?: string; naturalColor?: boolean; placeholder?: boolean }
const sample = !imported.length && new URLSearchParams(location.search).get('sample') === '1'
const withMediaUrls = (frames: FilmFrame[]) => frames.map(item => ({
  ...item,
  still: item.still && import.meta.env.BASE_URL + item.still,
  motion: item.motion && import.meta.env.BASE_URL + item.motion,
}))
const annualFilm: FilmFrame[] = imported.length ? withMediaUrls(imported as FilmFrame[]) : [
  { date: '2026-01-04', month: 'JAN', day: '04', kind: 'Photo', still: sample ? `${assetPathPrefix}/a4d79b300b85372a.png` : undefined },
  { date: '2026-02-14', month: 'FEB', day: '14', kind: 'Video' },
  { date: '2026-03-22', month: 'MAR', day: '22', kind: 'Photo' },
  { date: '2026-04-11', month: 'APR', day: '11', kind: 'Photo' },
  { date: '2026-05-09', month: 'MAY', day: '09', kind: 'Video' },
  { date: '2026-06-21', month: 'JUN', day: '21', kind: 'Photo' },
]
type Gesture = {
  pointer: number | null
  origin: number
  initial: number
  value: number
  start: number
  canister: boolean
  dragging: boolean
}
const holdDelay = 300
const endingPreview = new URLSearchParams(location.search).get('ending')
const rolls = {
  coco: {
    film: annualFilm,
    closingLines: [
      '2026',
      'We choose to let joy shape us,',
      'and to shape our world with joy.',
      'It’s a habit,',
      'as natural as breathing.',
      'But it started as a choice.',
    ],
    music: { url: soundtrackUrl, name: 'When I Realized It Was Love', artist: 'DANIEL' },
  },
  fuzzy: {
    film: withMediaUrls(fuzzyFrames as FilmFrame[]),
    closingLines: ['2026', 'My world is small.', 'My bowls are full.', 'I got a little rounder', 'and a whole lot braver!'],
    music: { url: import.meta.env.BASE_URL + 'roll/fuzzy/cool-cat-highlight.mp3', name: 'Cool Cat', artist: 'Queen · DiCE EDiT' },
  },
}

function DownloadRoll({ horizontal, roll, onExport }: {
  horizontal: boolean; roll: RollId; onExport: (busy: boolean) => void
}) {
  const { film, closingLines, music } = rolls[roll]
  const task = useRef<AbortController | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  useEffect(() => () => task.current?.abort(), [])
  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => setMessage(''), 3600)
    return () => window.clearTimeout(timer)
  }, [message])

  async function download() {
    if (task.current) {
      task.current.abort()
      return
    }
    const frames = film.filter(frame => !frame.placeholder && (frame.still || frame.motion))
    if (!frames.length) {
      setMessage('Add photos or videos to export your roll.')
      return
    }
    const controller = new AbortController()
    task.current = controller
    onExport(true)
    setProgress(0)
    setMessage('Making your film. Keep this tab open.')
    const stop = () => { if (document.hidden) controller.abort() }
    document.addEventListener('visibilitychange', stop)
    try {
      const video = await exportRoll(roll, horizontal, frames, closingLines, music.url,
        controller.signal, p => setProgress(Math.floor(p * 100)))
      controller.signal.throwIfAborted()
      const link = document.createElement('a')
      link.href = URL.createObjectURL(video)
      link.download = (roll === 'coco' ? 'Cocos-2026-Film-Roll.' : 'Fuzzys-2026-Film-Roll.') + (video.type === 'video/mp4' ? 'mp4' : 'webm')
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(link.href), 60000)
      setMessage('')
    } catch (error) {
      if (!controller.signal.aborted) console.error(error)
      setMessage(controller.signal.aborted ? 'Export canceled.' : 'Export failed. Check your media or try another browser.')
    } finally {
      document.removeEventListener('visibilitychange', stop)
      task.current = null
      onExport(false)
      setProgress(null)
    }
  }

  const label = progress === null ? 'Download film roll' : `Cancel export (${progress}%)`
  return <div className="relative z-40 justify-self-end">
    <button type="button" onClick={download} title={label} aria-label={label}
      className="grid size-11 cursor-pointer place-items-center rounded-full text-rust transition hover:text-gold active:scale-90">
      <svg aria-hidden="true" width={progress === null ? 32 : 24} height={progress === null ? 32 : 24} viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        {progress === null ? <g>
          <path d="M12 5v10m-4-4 4 4 4-4" strokeWidth="1.5" />
          <path fill="currentColor" fillRule="evenodd" stroke="none"
            d="M5 17h14v3H5z M6.5 18H8v1H6.5z M9.5 18H11v1H9.5z M13 18h1.5v1H13z M16 18h1.5v1H16z" />
        </g> : <>
          <circle cx="12" cy="12" r="10" opacity=".25" />
          <circle cx="12" cy="12" r="10" pathLength="100" strokeDasharray={`${progress} 100`} transform="rotate(-90 12 12)" />
          <rect x="9" y="9" width="6" height="6" fill="currentColor" stroke="none" rx=".75" />
        </>}
      </svg>
    </button>
    {message && <span role="status" className="absolute top-full right-0 w-56 rounded bg-ink px-3 py-2 text-xs text-paper normal-case tracking-normal">{message}</span>}
  </div>
}

function Soundtrack({ roll }: { roll: RollId }) {
  const { music } = rolls[roll]
  const audio = useRef<HTMLAudioElement>(null)
  const userPaused = useRef(false)
  const [expanded, setExpanded] = useState(false)
  const player = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!expanded) return
    const root = player.current!
    let idleTimer: number
    function resetIdleTimer() {
      window.clearTimeout(idleTimer)
      idleTimer = window.setTimeout(() => {
        if (root.contains(document.activeElement)) trigger.current?.focus({ preventScroll: true })
        setExpanded(false)
      }, 3000)
    }
    resetIdleTimer()
    root.addEventListener('pointerdown', resetIdleTimer)
    root.addEventListener('click', resetIdleTimer)
    root.addEventListener('keydown', resetIdleTimer)
    function dismiss(event: Event) {
      if (!player.current?.contains(event.target as Node)) setExpanded(false)
    }
    function escape(event: globalThis.KeyboardEvent) {
      if (event.key !== 'Escape') return
      setExpanded(false)
      trigger.current?.focus({ preventScroll: true })
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      window.clearTimeout(idleTimer)
      root.removeEventListener('pointerdown', resetIdleTimer)
      root.removeEventListener('click', resetIdleTimer)
      root.removeEventListener('keydown', resetIdleTimer)
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [expanded])
  const [playing, setPlaying] = useState(false)
  const [unavailable, setUnavailable] = useState(false)

  function startMusic() {
    const track = audio.current
    if (!track || userPaused.current) return
    resumeMixer()
    if (!track.paused && track.currentTime > 0) return
    if (track.error) track.load()
    void track.play().catch(error => {
      // Browser autoplay restrictions can be retried on the next gesture.
      if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') setUnavailable(true)
    })
  }

  useEffect(() => {
    function onKey(event: globalThis.KeyboardEvent) {
      if (!event.repeat && (event.key === ' ' || event.key === 'Enter')) startMusic()
    }

    const track = audio.current!
    const stopFade = fadeInTrack(track, roll === 'coco')
    startMusic()
    // A pending play() can report paused=false before audio actually starts.
    // Retry synchronously inside the gesture that grants playback permission.
    const gestures = ['pointerdown', 'touchstart', 'pointerup', 'touchend', 'click']
    function activate(event: Event) {
      if (!player.current?.contains(event.target as Node)) startMusic()
    }
    for (const name of gestures) document.addEventListener(name, activate, true)
    document.addEventListener('keydown', onKey)
    return () => {
      for (const name of gestures) document.removeEventListener(name, activate, true)
      stopFade()
      track.pause()
      document.removeEventListener('keydown', onKey)
    }
  }, [roll])

  function toggle() {
    userPaused.current = playing
    if (playing) audio.current?.pause()
    else startMusic()
  }

  const label = (playing ? 'Pause ' : 'Play ') + music.name
  return <div className="soundtrack" ref={player} data-open={expanded}>
    <audio ref={audio} src={music.url} autoPlay={!userPaused.current} loop preload="auto"
      onPlaying={() => { setUnavailable(false); setPlaying(true) }}
      onPause={() => setPlaying(false)} onWaiting={() => setPlaying(false)}
      onError={() => { setPlaying(false); setUnavailable(true) }} />
    <button type="button" className="vinyl-key" ref={trigger} data-playing={playing}
      onClick={() => { if (!expanded) startMusic(); setExpanded(open => !open) }} aria-expanded={expanded} aria-controls="music-panel"
      title="Soundtrack" aria-label="Soundtrack">
      <span className="vinyl" aria-hidden="true">
        <img className="vinyl-label" src={`${assetPathPrefix}/soft-focus.svg`} alt="" draggable={false} />
      </span>
    </button>
    <div id="music-panel" className="music-panel" role="group" aria-label="Music controls" aria-hidden={!expanded}>
      <div>
        <p className="track-title">{music.name}</p>
        <p className="track-credit" role="status">{unavailable ? 'Tap play to retry' :
          <a href={`${import.meta.env.BASE_URL}music.html`} target="_blank" rel="noopener" title="Music credits" tabIndex={expanded ? 0 : -1}>{music.artist}</a>}</p>
      </div>
      <button type="button" className="track-toggle" disabled={!expanded} onClick={toggle} aria-label={label} title={label}>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
          <path d={playing ? 'M5 4h5v16H5zm9 0h5v16h-5z' : 'M6 3v18l15-9z'} />
        </svg>
      </button>
    </div>
  </div>
}

function PosterMarks() {
  return <svg aria-hidden="true" viewBox="0 0 720 360" fill="none"
    className="pointer-events-none absolute inset-0 size-full overflow-visible text-rust">
    <g stroke="currentColor" opacity=".24">
      <ellipse cx="360" cy="180" rx="326" ry="144" transform="rotate(-10 360 180)" />
      <ellipse cx="360" cy="180" rx="299" ry="113" transform="rotate(-10 360 180)" strokeDasharray="3 6" />
      <path d="M41 77H19V55m660 228h22v22M709 73h-22m11-11v22M4 285h22m-11-11v22" />
    </g>
    <g fill="currentColor">
      <path d="m609 53 4 9 9 4-9 4-4 9-4-9-9-4 9-4zm-489 198 2 5 5 2-5 2-2 5-2-5-5-2 5-2z" opacity=".62" />
      <circle cx="102" cy="235" r="2" opacity=".5" /><circle cx="636" cy="54" r="2" opacity=".5" />
    </g>
  </svg>
}



function Perforations({ horizontal }: { horizontal: boolean }) {
  const width = 'var(--rail-width)'
  const backgroundImage = 'var(--rail-image)'
  const rail = { backgroundSize: '100% 100%', ...(horizontal ? { height: width } : { width }) }
  return <span aria-hidden="true" className={`pointer-events-none absolute inset-0 flex ${horizontal ? 'flex-col' : ''}`}>
    <span style={{ ...rail, backgroundImage }} />
    <span className="flex-1" style={{ backgroundColor: filmBase }} />
    <span style={{ ...rail, backgroundImage, transform: horizontal ? 'scaleY(-1)' : 'scaleX(-1)' }} />
  </span>
}

function Frame({ item, horizontal, visible, nearby }: {
  item: FilmFrame; horizontal: boolean; visible: boolean; nearby: boolean
}) {
  const { still, motion } = item
  const video = useRef<HTMLVideoElement>(null)
  const [failedStill, setFailedStill] = useState<string>()
  const [playing, setPlaying] = useState(false)
  const canShowStill = Boolean(still && failedStill !== still)
  const canShowMotion = Boolean(nearby && motion)

  useLayoutEffect(() => {
    if (!video.current) return
    const player = video.current
    const frame = player.parentElement!
    const aperture = player.closest<HTMLElement>('[data-film-opening]')!
    let disposed = false
    let inView = false
    let retry = 0
    let attempts = 0
    let reloads = 0
    player.defaultMuted = true
    player.muted = true
    player.playsInline = true
    player.setAttribute('webkit-playsinline', 'true')
    player.setAttribute('x5-playsinline', 'true')
    let lastTime = -1
    let stalledChecks = 0
    let started = false
    function markPlaying() {
      started = true
      attempts = 0
      window.clearTimeout(retry)
      retry = 0
    }
    function interrupted() {
      started = false
      scheduleRetry()
    }

    // During a fast swipe the release event can precede IntersectionObserver.
    // Check the moving frame against the actual opening while still in the gesture.
    function overlaps() {
      const rect = frame.getBoundingClientRect()
      const gate = aperture.getBoundingClientRect()
      const w = Math.min(rect.right, gate.right, innerWidth) - Math.max(rect.left, gate.left, 0)
      const h = Math.min(rect.bottom, gate.bottom, innerHeight) - Math.max(rect.top, gate.top, 0)
      return w > 0 && h > 0 && w * h >= rect.width * rect.height * .15
    }

    function scheduleRetry() {
      if (disposed || retry || !inView || document.hidden || attempts >= 4) return
      retry = window.setTimeout(() => {
        retry = 0
        syncPlayback()
      }, 180 * 2 ** attempts++)
    }

    function syncPlayback() {
      if (disposed) return
      inView = !document.hidden && overlaps()
      player.autoplay = inView
      if (!inView) {
        window.clearTimeout(retry)
        retry = attempts = reloads = stalledChecks = 0
        lastTime = -1
        started = false
        player.pause()
        return
      }
      if (player.error) {
        if (reloads >= 2) return
        reloads++
        player.load()
      }
      if (player.paused || !started) {
        player.muted = true
        void player.play()?.catch(scheduleRetry)
      }
    }

    const activate = () => {
      attempts = reloads = 0
      syncPlayback()
    }
    // Some embedded browsers miss intersections during transforms, or resolve
    // play() while the decoder stays on the poster. Check actual media progress.
    const monitor = window.setInterval(() => {
      if (document.hidden) return
      const inside = overlaps()
      if (!inView || !inside) {
        if (inView !== inside) syncPlayback()
        return
      }
      if (player.currentTime !== lastTime && !player.paused) {
        lastTime = player.currentTime
        stalledChecks = 0
        if (!started && lastTime > 0) markPlaying()
        return
      }
      stalledChecks++
      if (player.paused || player.error) {
        if (!retry && attempts < 4) syncPlayback()
        return
      }
      if (stalledChecks === 2 && player.readyState >= 2) {
        player.pause()
        syncPlayback()
      }
      // Avoid restarting slow downloads while they are still buffering.
      if (stalledChecks >= 6 && reloads < 2 && player.networkState !== player.NETWORK_LOADING) {
        reloads++
        stalledChecks = 0
        player.load()
        syncPlayback()
      }
    }, 650)
    const observer = new IntersectionObserver(syncPlayback, { threshold: [0, .15, .5] })
    observer.observe(frame)
    const events = ['touchstart', 'touchend', 'pointerup', 'click', 'visibilitychange', 'pageshow', 'online', 'focus']
    for (const name of events) window.addEventListener(name, activate, true)
    player.addEventListener('loadeddata', syncPlayback)
    player.addEventListener('canplay', syncPlayback)
    player.addEventListener('playing', markPlaying)
    player.addEventListener('pause', interrupted)
    player.addEventListener('waiting', interrupted)
    player.addEventListener('stalled', interrupted)
    document.addEventListener('WeixinJSBridgeReady', activate)
    player.addEventListener('error', scheduleRetry)
    aperture.addEventListener('transitionend', syncPlayback)
    syncPlayback()
    return () => {
      disposed = true
      window.clearTimeout(retry)
      window.clearInterval(monitor)
      observer.disconnect()
      for (const name of events) window.removeEventListener(name, activate, true)
      player.removeEventListener('loadeddata', syncPlayback)
      player.removeEventListener('canplay', syncPlayback)
      player.removeEventListener('playing', markPlaying)
      player.removeEventListener('pause', interrupted)
      player.removeEventListener('waiting', interrupted)
      player.removeEventListener('stalled', interrupted)
      document.removeEventListener('WeixinJSBridgeReady', activate)
      player.removeEventListener('error', scheduleRetry)
      aperture.removeEventListener('transitionend', syncPlayback)
      player.autoplay = false
      player.pause()
      setPlaying(false)
    }
  }, [motion, canShowMotion])

  const mediaStyle = { filter: filmFilter(item), ...frameStyle(item.view) }
  const photo = item.kind === 'Photo'
  const icon = horizontal ? (photo ? '40bede88d3ad6202.svg' : 'f38914ad0b2b71d3.svg') : (photo ? 'dc3e654807857c1a.svg' : '53181925c0c9a9c1.svg')
  return <figure aria-hidden={!visible} className={`relative m-0 shrink-0 ${horizontal ? 'h-full w-(--pitch) px-1 py-[17px]' : 'h-(--pitch) w-full px-[18px] py-1'}`}>
    <Perforations horizontal={horizontal} />
    <div className={`relative isolate grid size-full place-items-center overflow-hidden ${canShowStill || canShowMotion ? 'bg-[#211e1b]' : 'bg-[#ded5c4]'}`}>
      {canShowStill && <img key={still} src={still} alt={item.placeholder ? 'Video placeholder' : item.date ? `${item.month} ${item.day} memory` : 'Memory'} style={mediaStyle} className="absolute inset-0 size-full object-cover" draggable={false} onError={() => setFailedStill(still)} />}
      {canShowStill && item.rightView && (
        <div className="absolute inset-0" style={{ clipPath: 'inset(0 0 0 50%)' }}>
          <img src={still} alt="" style={{ filter: mediaStyle.filter, ...frameStyle(item.rightView) }} className="size-full object-cover" draggable={false} />
        </div>
      )}
      {canShowMotion && <video key={motion} ref={video} src={motion} muted loop playsInline preload={visible ? "auto" : "metadata"}
        aria-label={photo && still ? 'Live Photo motion' : 'Memory video'}
        style={mediaStyle} className={`absolute inset-0 size-full object-cover ${canShowStill && !playing ? '-z-10' : ''}`}
        onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onError={() => setPlaying(false)} />}
      {!item.naturalColor && (canShowStill || canShowMotion) && <div aria-hidden="true" className="emulsion" />}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,#1f170f99_0,transparent_22%)]" />
      {!canShowStill && !canShowMotion && <span className={`relative flex max-w-[95%] items-center gap-1.5 rounded-sm border border-dashed border-[#8a7c66] bg-[#ded5c4] px-2.5 text-center font-mono leading-tight uppercase text-[#534838] ${horizontal ? 'flex-col gap-1 text-center -translate-y-2.5 py-1 text-[9px]' : '-translate-y-2 py-1.5 text-xs'}`}>
        <img src={`${assetPathPrefix}/${icon}`} alt="" className="shrink-0" />{failedStill ? 'Media unavailable' : `${item.kind} placeholder`}
      </span>}
      {item.date && <time dateTime={item.date} aria-label={`${item.month} ${item.day}, ${item.date.slice(0, 4)}`}
        className={`absolute right-2 bottom-[5px] whitespace-nowrap font-mono tracking-[.5px] text-[#ffca37] [text-shadow:0_0_3px_#ff61048f,0_1px_1.4px_#331200cc] ${horizontal ? 'text-[13px] leading-[18px]' : 'text-xs leading-4'}`}>
        {item.date.slice(2).replaceAll('-', ' ')}
      </time>}
    </div>
  </figure>
}

const titleFace = new URLSearchParams(location.search).get('type') || 'poster'
const typeOptions = [
  ['poster', 'Lobster + Oswald'],
  ['cinema', 'DM Serif Display'],
  ['typewriter', 'Special Elite'],
  ['original', 'Fraunces + Barlow Condensed'],
]

function RollTitle({ face, horizontal = false, fuzzy = false }: { fuzzy?: boolean; face: string; horizontal?: boolean }) {
  return <span data-face={face} className={`roll-title block whitespace-nowrap font-display font-semibold leading-none tracking-[.025em] text-gold uppercase ${horizontal ? 'text-lg' : 'text-xl sm:text-2xl'}`}>
    <span className="font-editorial text-[.88em] tracking-normal normal-case italic">{fuzzy ? 'Fuzzy’s' : 'Coco’s'}</span> 2026 Film Roll
  </span>
}

function Projection() {
  return <div className="projection" aria-hidden="true">
    <div className="silver-grain" />
    <div className="film-dust" />
    <i /><i />
  </div>
}

function rollFromLocation(): RollId {
  const path = location.pathname.replace(/\/+$/, '')
  if (path === '/coco' || path === '/fuzzy') return path === '/coco' ? 'coco' : 'fuzzy'
  const requested = new URLSearchParams(location.search).get('roll')
  if (requested === 'coco' || requested === 'fuzzy') return requested
  return document.querySelector('meta[name="default-roll"]')?.getAttribute('content') === 'fuzzy' ? 'fuzzy' : 'coco'
}

export default function App() {
  // On browser navigation discard the previous roll's position and pending timers.
  const [navigation, setNavigation] = useState(0)
  useEffect(() => {
    const restore = () => setNavigation(value => value + 1)
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])
  if (titleFace !== 'compare') return <FilmRoll key={navigation} />
  return <main className="film-stage type-samples">
    <Projection />
    <h1>2026 · Title studies</h1>
    {typeOptions.map(([face, label], index) =>
      <a key={face} href={`?type=${face}`}>
        <small>0{index + 1}　{label}</small>
        <RollTitle face={face} />
      </a>)}
  </main>
}

const landscapeQuery = '(orientation: landscape) and (any-pointer: coarse), (orientation: landscape) and (max-height: 540px)'

const rewindEase = 'cubic-bezier(.333,.06,.667,.393)'
const snapEase = 'cubic-bezier(.30,.35,.22,1.38)'
const rewindMs = 1120
const rewindStopMs = 180

function FilmRoll() {
  const [roll, setRoll] = useState<RollId>(rollFromLocation)
  useLayoutEffect(() => {
    document.title = (roll === 'coco' ? 'Coco' : 'Fuzzy') + '’s 2026 Film Roll'
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', document.title)
  }, [roll])
  const [exporting, setExporting] = useState(false)
  const [switching, setSwitching] = useState(false)
  const swapTimer = useRef(0)
  const { film, closingLines } = rolls[roll]
  const fuzzy = roll === 'fuzzy'
  const lastFrame = film.length + 1
  const clampFrame = (value: number) => Math.max(0, Math.min(lastFrame, value))

  const [horizontal, setHorizontal] = useState(() => window.matchMedia(landscapeQuery).matches)
  const stage = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const element = stage.current!
    // A change of axis is a layout change, not a film advance.
    element.dataset.rotating = 'true'
    element.style.setProperty('--stage-width', element.clientWidth + 'px')
    element.style.setProperty('--stage-height', element.clientHeight + 'px')
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => { delete element.dataset.rotating })
    })
    return () => cancelAnimationFrame(frame)
  }, [horizontal])
  useEffect(() => {
    const element = stage.current!
    const observer = new ResizeObserver(([entry]) => {
      element.style.setProperty('--stage-width', entry.contentRect.width + 'px')
      element.style.setProperty('--stage-height', entry.contentRect.height + 'px')
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const [pitch, setPitch] = useState(176)
  const edgeTile = useMemo(() => filmEdge(horizontal, pitch), [horizontal, pitch])
  // Measure progress in frames so rotating the phone preserves the selected memory.
  const [position, setPosition] = useState(
    endingPreview === 'mono' || endingPreview === 'serif' ? lastFrame : 0
  )
  const [held, setHeld] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [rewindPhase, setRewindPhase] = useState<'idle' | 'winding' | 'returned'>('idle')
  const rewinding = rewindPhase === 'winding'
  const returned = rewindPhase === 'returned'
  const gesture = useRef<Gesture | null>(null)
  const animation = useRef(0)
  const rewind = useRef(0)
  const filmSound = useRef<ReturnType<typeof createFilmSound> | null>(null)
  const rewindSound = useRef<HTMLAudioElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const opening = useRef<HTMLDivElement>(null)
  const active = position > 0 || rewinding || dragging
  const shown = Math.ceil(position)

  useEffect(() => {
    const frame = strip.current?.querySelector('figure')
    if (!frame) return
    const observer = new ResizeObserver(([entry]) => {
      const box = entry.borderBoxSize[0]
      setPitch(horizontal ? box.inlineSize : box.blockSize)
    })
    observer.observe(frame)
    return () => observer.disconnect()
  }, [horizontal])

  function settle(target: number) {
    cancelAnimationFrame(animation.current)
    window.clearTimeout(rewind.current)
    gesture.current = null
    setHeld(false)
    setDragging(false)
    const next = clampFrame(Math.round(target))
    setPosition(next)
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const winding = next === 0 && !reduced
    if (next === 0) filmSound.current?.stop()
    else filmSound.current?.settle(reduced || next === target ? 0 : 160)
    setRewindPhase(winding ? 'winding' : 'idle')
    if (winding) rewind.current = window.setTimeout(() => setRewindPhase('returned'), rewindMs + rewindStopMs)
  }

  function rewindRoll() {
    if (gesture.current?.dragging || rewinding) return
    settle(0)
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      box.current?.animate([
        { transform: 'translateY(0) scale(1)' },
        { transform: 'translateY(3px) scale(.975)', offset: .28 },
        { transform: 'translateY(0) scale(1)' },
      ], { duration: 260, easing: 'ease-out' })
    }
    if (filmSound.current?.rewind()) return
    const sound = rewindSound.current
    if (sound) {
      sound.currentTime = 0
      if (sound.error) sound.load()
      void sound.play().catch(() => filmSound.current?.rewind())
    }
  }

  function changeRoll(next: RollId) {
    if (switching || exporting || rewinding || gesture.current || next === roll) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    try {
      filmSound.current ??= createFilmSound()
      filmSound.current.unlock()
    } catch { /* Silent switching still works. */ }
    setSwitching(true)
    if (position > 0) rewindRoll()
    const wait = position > 0 && !reduced ? rewindMs + rewindStopMs : 0
    swapTimer.current = window.setTimeout(() => {
      const exit = reduced ? 0 : 260
      if (exit) stage.current?.animate([
        { opacity: 1, translate: '0' }, { opacity: 0, translate: '-25vw' },
      ], { duration: exit, easing: 'ease-in', fill: 'forwards' })
      swapTimer.current = window.setTimeout(() => {
        setRewindPhase('idle')
        history.pushState(null, '', '/' + next)
        setRoll(next)
      }, exit)
    }, wait)
  }

  useLayoutEffect(() => {
    const el = stage.current!
    if (!switching) return
    el.getAnimations().forEach(animation => animation.cancel())
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 440
    if (duration) el.animate([
      { opacity: 0, translate: '25vw' }, { opacity: 1, translate: '0' },
    ], { duration, easing: 'cubic-bezier(.2,.8,.22,1)' })
    swapTimer.current = window.setTimeout(() => {
      filmSound.current?.tap()
      setSwitching(false)
    }, duration)
  }, [roll])

  function end(allowTap = false) {
    const current = gesture.current
    if (!current) return
    const tap = allowTap && !current.dragging && performance.now() < current.start
    if (tap && current.initial > 0 && (current.canister || (current.pointer === null && current.initial >= lastFrame))) rewindRoll()
    else if (tap && current.pointer === null) settle(current.initial + 1)
    else if (current.value === 0 && current.initial === 0 && !current.dragging) {
      cancelAnimationFrame(animation.current)
      gesture.current = null
      setHeld(false)
    } else settle(current.value)
  }

  useEffect(() => {
    const query = window.matchMedia(landscapeQuery)
    const stop = () => {
      end()
      filmSound.current?.stop()
    }
    const sync = () => {
      stop()
      setHorizontal(query.matches)
    }
    sync()
    query.addEventListener('change', sync)
    window.addEventListener('blur', stop)
    return () => {
      query.removeEventListener('change', sync)
      window.removeEventListener('blur', stop)
      window.clearTimeout(swapTimer.current)
      filmSound.current?.dispose()
      filmSound.current = null
      cancelAnimationFrame(animation.current)
      window.clearTimeout(rewind.current)
    }
  }, [])

  function begin(pointer: number | null, origin: number) {
    if (gesture.current) return
    try {
      filmSound.current ??= createFilmSound()
      filmSound.current.begin()
    } catch {
      // Keep the roll usable when the browser blocks Web Audio.
    }
    const aperture = opening.current!.getBoundingClientRect()
    const bounds = strip.current!.getBoundingClientRect()
    const edge = horizontal ? aperture.left : aperture.top
    const extent = (horizontal ? bounds.right : bounds.bottom) - edge
    const initial = active ? clampFrame((extent - 32) / pitch) : 0
    const current: Gesture = {
      pointer, origin, initial, value: initial, canister: pointer !== null && origin < edge,
      start: performance.now() + holdDelay, dragging: false,
    }
    gesture.current = current
    window.clearTimeout(rewind.current)
    rewindSound.current?.pause()
    setRewindPhase('idle')
    setHeld(true)
    setPosition(initial)
    const tick = (now: number) => {
      if (gesture.current !== current || current.dragging) return
      const elapsed = now - current.start
      if (elapsed >= 0) {
        // Continuous transport while pressed. Only settle() rounds to a frame.
        advance(current, initial + elapsed / msPerFrame)
      }
      if (current.value < lastFrame) animation.current = requestAnimationFrame(tick)
    }
    animation.current = requestAnimationFrame(tick)
  }

  function advance(current: Gesture, target: number) {
    const value = clampFrame(target)
    filmSound.current?.move(value - current.value, value * holesPerFrame(horizontal))
    current.value = value
    setPosition(value)
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    const current = gesture.current
    if (!current || current.pointer !== event.pointerId) return
    const axis = horizontal ? event.clientX : event.clientY
    const delta = axis - current.origin
    if (!current.dragging && Math.abs(delta) < 6) return
    if (!current.dragging) setDragging(true)
    current.dragging = true
    cancelAnimationFrame(animation.current)
    advance(current, current.value + delta / pitch)
    current.origin = axis
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault()
      if (!event.repeat) begin(null, 0)
      return
    }
    const keys: Record<string, number> = {
      Escape: 0, Home: 0, End: lastFrame, ArrowRight: position + 1,
      ArrowDown: position + 1, ArrowLeft: position - 1, ArrowUp: position - 1,
    }
    if (Object.hasOwn(keys, event.key)) {
      event.preventDefault()
      if (keys[event.key] === 0 && position > 0) rewindRoll()
      else settle(keys[event.key])
    }
  }

  const exposed = position >= film.length + .88
  const atEnd = position === lastFrame && !rewinding
  const endNote = useRef<HTMLParagraphElement>(null)
  const [cueReady, setCueReady] = useState(false)
  useEffect(() => {
    setCueReady(false)
    if (!exposed) return
    let canceled = false
    let timer: number | undefined
    // With reduced motion the text is already visible and there are no animations.
    const lines = endNote.current!.getAnimations({ subtree: true })
    Promise.allSettled(lines.map(line => line.finished)).then(() => {
      if (!canceled) timer = window.setTimeout(() => setCueReady(true), 800)
    })
    return () => {
      canceled = true
      window.clearTimeout(timer)
    }
  }, [exposed])

  const pausedFrame = !held && !dragging && !rewinding && position > 0 && position < lastFrame ? position : 0
  const [pauseCue, setPauseCue] = useState<'hidden' | 'hold' | 'rewind'>('hidden')
  useEffect(() => {
    setPauseCue('hidden')
    if (!pausedFrame) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const fade = reduced ? 0 : 600
    const snapMs = reduced ? 0 : 400
    const idleMs = 1500
    let timer = window.setTimeout(() => show('hold'), snapMs + idleMs)
    function show(cue: 'hold' | 'rewind') {
      const dwellMs = cue === 'rewind' ? 1600 : 5000
      setPauseCue(cue)
      timer = window.setTimeout(() => {
        setPauseCue('hidden')
        timer = window.setTimeout(() => show(cue === 'hold' ? 'rewind' : 'hold'), fade)
      }, dwellMs + fade)
    }
    return () => window.clearTimeout(timer)
  }, [pausedFrame])

  const showHold = pausedFrame > 0 && pauseCue === 'hold'
  const showReset = pausedFrame > 0 ? pauseCue === 'rewind' : atEnd && cueReady
  const hints = (
    <div className={`pointer-events-none absolute z-40 grid h-11 place-items-center whitespace-nowrap font-mono ${horizontal ? 'film-strip-hints' : '-top-[9px] left-1/2 w-max -translate-x-1/2'}`}>
      {pausedFrame > 0 && <span aria-hidden={!showHold}
        className={`col-start-1 row-start-1 roll-hint transition-opacity duration-[600ms] ease-in-out ${showHold ? 'opacity-100' : 'opacity-0'}`}>
        Pull or press and hold to reveal more
      </span>}
      <button type="button" disabled={!showReset} onClick={rewindRoll}
        className={`col-start-1 row-start-1 flex h-11 items-center justify-center gap-1.5 roll-hint transition-opacity enabled:pointer-events-auto enabled:cursor-pointer disabled:opacity-0 ${pausedFrame ? 'duration-[600ms] ease-in-out' : 'duration-500 disabled:duration-150'}`}>
        <svg aria-hidden="true" className={horizontal ? '' : 'rotate-90'} width={pausedFrame ? 14 : 20} height={pausedFrame ? 11 : 15} viewBox="0 0 24 18" fill="currentColor">
          <path d="M11.5 2.6a.75.75 0 0 0-1.16-.63L.95 8.37a.76.76 0 0 0 0 1.26l9.39 6.4a.75.75 0 0 0 1.16-.63z"/>
          <path d="M23 2.6a.75.75 0 0 0-1.16-.63l-9.39 6.4a.76.76 0 0 0 0 1.26l9.39 6.4A.75.75 0 0 0 23 15.4z"/>
        </svg>
        {pausedFrame ? 'Or tap the canister to rewind' : 'Tap the canister to rewind'}
      </button>
    </div>
  )
  const status = rewinding ? 'Rewinding' : held ? 'Release to pause'
    : position === lastFrame ? closingLines.join(' ') : position ? `Frame ${position} of ${film.length}` : ''

  return (
    <main data-roll={roll} className={`film-stage mx-auto flex min-h-dvh w-full max-w-[1600px] flex-col overflow-x-clip ${horizontal ? 'film-stage-wide [--gutter:24px]' : '[--gutter:16px] sm:[--gutter:40px] lg:[--gutter:64px]'}`}>
      <Projection />
      <header data-transport={held || rewinding}
        style={{
          '--record-angle': `${position * 120}deg`,
          '--record-travel': held ? 'none' : rewinding ? `rotate ${rewindMs}ms ${rewindEase}` : `rotate 400ms ${snapEase}`,
        } as CSSProperties}
        className={`grid items-center font-mono text-xs uppercase tracking-[.13em] text-muted ${horizontal ? 'roll-header-wide' : 'grid-cols-[1fr_auto_1fr] min-h-[58px] sm:min-h-16'}`}>
        <Soundtrack roll={roll} />
        <div className="roll-heading">
          <RollPicker roll={roll} busy={switching || rewinding || exporting || held || dragging} choose={changeRoll}>
            <RollTitle fuzzy={fuzzy} face={titleFace} horizontal={horizontal} />
          </RollPicker>
        </div>
        <div inert={switching} className="roll-actions justify-self-end">
          <DownloadRoll key={roll} horizontal={horizontal} roll={roll} onExport={setExporting} />
        </div>
      </header>

      <section inert={switching} ref={stage} onContextMenu={event => event.preventDefault()}
        onDragStart={event => event.preventDefault()} aria-labelledby="page-title" className={`relative isolate flex-1 ${horizontal ? 'min-h-[218px]' : 'min-h-[calc(var(--hero-camera)*.61+132px)]'}`}
        style={{
          '--rail-image': edgeTile.backgroundImage,
          '--rail-width': edgeTile.width + 'px',
          '--roll-scale': horizontal ? 1.08 : 1.02,
          '--hero-camera': 'calc(min(84vw, 72dvh, 516px) * var(--roll-scale))',
          '--landing-center': 'max(calc(var(--device-depth) / 2 + 12px), calc(50% - 26px - min(5dvh, 44px)))',
          '--landing-slot': 'calc(var(--landing-center) + var(--device-depth) / 2)',
          // The 904×492 cutout has a 700px-wide exit along its lower edge.
          '--base-camera': horizontal || active ? 'calc(var(--frame-width) * 904 / 700)' : 'var(--hero-camera)',
          '--camera': 'calc((var(--base-camera) + var(--extra-width, 0px)) * .95)',
          '--device-depth': 'calc(var(--camera) * 492 / 904)',
          '--slot': horizontal ? (active ? 'var(--device-depth)' : 'calc(50% + var(--device-depth) / 2)') : (active ? 'calc(36px + var(--device-depth))' : 'var(--landing-slot)'),
          '--track': horizontal ? 'calc(50% - var(--camera) * .03)' : 'calc(50% + var(--extra-width, 0px) * .53)',
          // Reserve room along the pull axis for the canister, one frame and the leader.
          '--frame-width': horizontal
            ? 'min(calc(310px * var(--roll-scale)), calc((var(--stage-height, 60dvh) - 20px) * 700 / 904), calc((var(--stage-width, 90vw) + 11px) / (492 / 700 + 3 / 2)))'
            : 'min(calc(min(334px, 66.24vw) * var(--roll-scale)), calc((var(--stage-height, 60dvh) - 52px) / (492 / 700 + 2 / 3)))',
          '--strip': 'calc(var(--camera) * 700 / 904)',
          // Remove the sprocket margins before applying the same landscape 3:2 crop on either axis.
          '--pitch': horizontal
            ? 'calc((var(--strip) - 34px) * 3 / 2 + 8px)'
            : 'calc((var(--strip) - 36px) * 2 / 3 + 8px)',
          '--cue-delay': returned ? 'calc(var(--travel-time) + 800ms)' : undefined,
          '--travel-time': returned ? '720ms' : '400ms',
          '--travel-ease': returned ? 'cubic-bezier(.42,0,.22,1)' : 'cubic-bezier(.22,.8,.25,1)',
          '--pull': `calc(32px + var(--pitch) * ${position})`,
          '--film-x': horizontal ? 'calc(-100% + var(--pull))' : '0px',
          '--film-y': horizontal ? '0px' : 'calc(-100% + var(--pull))',
          '--demo-x': horizontal ? '16px' : '0px',
          '--demo-y': horizontal ? '0px' : '16px',
        } as CSSProperties}>
        {!horizontal && <div aria-hidden="true" className={`pointer-events-none absolute inset-x-0 top-(--landing-center) -translate-y-1/2 transition-opacity duration-300 ${active ? 'opacity-0' : 'opacity-70'}`}>
          <div className="relative mx-auto aspect-[2/1] w-[min(100%,830px)]"><PosterMarks /></div>
        </div>}

        <audio ref={rewindSound} src={`${assetPathPrefix}/rewind-accelerating.wav`} preload="auto" />
        {hints}

        <div ref={box} className={`pointer-events-none absolute z-20 transition-[top,left,width,height] duration-[var(--travel-time)] ease-[var(--travel-ease)] ${horizontal ? 'top-[calc(var(--track)+var(--camera)*.03)] left-[calc(var(--slot)-var(--device-depth)+1px)] h-(--camera) w-(--device-depth) -translate-y-1/2' : 'top-[calc(var(--slot)-var(--device-depth)+1px)] left-[calc(var(--track)-var(--camera)*.03)] h-(--device-depth) w-(--camera) -translate-x-1/2'}`}>
          <div className={`absolute top-1/2 left-1/2 cartridge-shadow drop-shadow-[0_12px_15px_#0005] -translate-1/2 ${horizontal ? 'w-(--camera) -rotate-90' : 'w-full'}`}>
            <Cartridge roll={roll} />
            <span aria-hidden="true" className="gate-shadow" />
          </div>
        </div>

        <div data-film-opening ref={opening} className={`absolute overflow-hidden transition-[top,left] duration-[var(--travel-time)] ease-[var(--travel-ease)] ${horizontal ? 'inset-y-0 right-[calc(-1*var(--film-bleed))] left-(--slot)' : 'inset-x-0 top-(--slot) -bottom-(--bottom-inset)'}`}>
          <div ref={strip}
            className={`absolute flex shadow-[0_3px_8px_#0005] ${!active && !held ? 'motion-safe:animate-pull-demo' : ''} ${held || returned ? 'transition-[width,left] duration-[var(--travel-time)] ease-[var(--travel-ease)]' : 'transition-[width,transform,left] ease-[cubic-bezier(.22,.8,.25,1)]'} ${horizontal ? 'top-(--track) left-0 h-(--strip) -translate-y-1/2 rounded-r-lg' : 'top-0 left-(--track) w-(--strip) -translate-x-1/2 flex-col rounded-b-lg'}`}
            style={{ transform: 'translate(var(--film-x), var(--film-y))',
              animationDelay: returned ? 'var(--cue-delay)' : undefined,
              transitionDuration: rewinding ? `400ms,${rewindMs}ms` : 'var(--travel-time)',
              transitionTimingFunction: rewinding ? `ease-out, ${rewindEase}`
                : held || returned ? undefined : `cubic-bezier(.22,.8,.25,1), ${snapEase}` }}>
            <figure aria-hidden={position <= film.length} className={`relative m-0 shrink-0 ${horizontal ? 'h-full w-(--pitch) px-1 py-[17px]' : 'h-(--pitch) w-full px-[18px] py-1'}`}>
              <Perforations horizontal={horizontal} />
              <div className="film-end" data-exposed={exposed}>
                <p ref={endNote} className="end-note" lang="en">
                  {closingLines.map((line, i) => (
                    <span key={line} style={{ animationDelay: `${250 + i * 600 / (closingLines.length - 1)}ms` }}>{line} </span>
                  ))}
                </p>
              </div>
            </figure>
            {[...film].reverse().map((item, i) => <Frame key={JSON.stringify(item)} item={item} horizontal={horizontal} visible={i >= film.length - shown} nearby={i >= film.length - shown - 2 && i < film.length - shown + 5} />)}
            <div aria-hidden="true" style={{ backgroundColor: filmLeader }} className={`film-leader relative flex shrink-0 items-center justify-center rounded-[inherit] ${horizontal ? 'h-full w-8 [writing-mode:vertical-rl]' : 'h-8 w-full'}`}>
              <span className="leader-print">{horizontal ? '2026 Memories' : fuzzy ? 'Fuzzy’s 2026 Memories' : 'Coco’s 2026 Memories'}</span>
            </div>
          </div>
        </div>

        <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
          <button type="button" aria-label={horizontal ? 'Pull right or press and hold to reveal frames' : 'Pull down or press and hold to reveal frames'} aria-describedby="pull-instructions"
            className={`pointer-events-auto absolute cursor-grab touch-none select-none rounded-md outline-rust transition-[left,top] duration-[var(--travel-time)] ease-[var(--travel-ease)] active:cursor-grabbing ${horizontal ? 'top-(--track) left-[calc(var(--slot)-var(--device-depth))] h-[max(var(--strip),var(--camera))] w-[min(calc(100%_-_var(--slot)_+_var(--device-depth)),calc(var(--device-depth)_+_max(56px,var(--pull))))] -translate-y-1/2' : 'top-[calc(var(--slot)-var(--device-depth))] left-[calc(var(--track)-var(--camera)*.03)] h-[calc(var(--device-depth)_+_max(56px,var(--pull)))] w-(--camera) -translate-x-1/2'} focus-visible:outline-offset-[-3px]`}
            onPointerDown={(event) => {
              if (event.button !== 0 || gesture.current) return
              event.currentTarget.setPointerCapture(event.pointerId)
              begin(event.pointerId, horizontal ? event.clientX : event.clientY)
            }}
            onPointerMove={move}
            onTouchStart={() => filmSound.current?.unlock()}
            onTouchEnd={() => filmSound.current?.unlock()}
            onPointerUp={(event) => {
              if (gesture.current?.pointer !== event.pointerId) return
              // Some mobile browsers only grant audio activation on release.
              filmSound.current?.unlock()
              end(true)
            }}
            onPointerCancel={(event) => { if (gesture.current?.pointer === event.pointerId) end() }}
            onLostPointerCapture={(event) => { if (gesture.current?.pointer === event.pointerId) end() }}
            onKeyDown={onKeyDown}
            onKeyUp={(event) => {
              if (event.key === ' ' || event.key === 'Enter') {
                event.preventDefault()
                end(true)
              }
            }}
            onBlur={() => { if (gesture.current?.pointer === null) end() }}
            onClick={(event) => { if (event.detail === 0 && !gesture.current) position === lastFrame ? rewindRoll() : settle(position + 1) }}
          />
        </div>

        <div id="pull-instructions" style={{ animationDelay: returned ? 'var(--cue-delay)' : undefined }}
          className={`pointer-events-none absolute z-30 flex items-center gap-1.5 text-rust ${horizontal ? 'top-(--track) right-0 left-[calc(var(--slot)+56px)] -translate-y-1/2' : 'top-[calc(var(--slot)+59px)] left-1/2 w-max max-w-full -translate-x-1/2'} ${active ? 'sr-only' : returned ? 'animate-hint-return' : ''}`}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${horizontal ? '-rotate-90' : ''}`}><path d="M8 2v11m-4-4 4 4 4-4" /></svg>
          <p className="roll-hint font-mono leading-5 text-balance">Pull {horizontal ? 'right' : 'down'} or press and hold to reveal<span className="sr-only">. Release to pause, pull back to rewind, or tap the canister to rewind the entire roll. Use arrows to step and Escape to rewind.</span></p>
        </div>
      </section>

      <p className="sr-only" role="status">{status}</p>
    </main>
  )
}

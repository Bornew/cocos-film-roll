import { LabelFinish } from './LabelFinish'
import { cartridge } from './cartridge'
import { useId, useRef } from 'react'
import './roll-picker.css'

export type RollId = 'coco' | 'fuzzy'

export function Cartridge({ roll }: { roll: RollId }) {
  const clip = useId()
  const { sheet, x, y, width, height, outline, offset } = cartridge
  return <svg className="cartridge" data-roll={roll} aria-hidden="true"
    viewBox={`${x} ${y} ${width} ${height}`}>
    <defs><clipPath id={clip}><path d={outline} /></clipPath></defs>
    <g clipPath={`url(#${clip})`}>
      <image href={sheet} width="1024" height="1536" y={-offset[roll]} />
      <LabelFinish roll={roll} />
    </g>
  </svg>
}

export function RollPicker({ roll, busy, choose, children }: {
  children: React.ReactNode
  roll: RollId; busy: boolean; choose: (roll: RollId) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)

  return <>
    <h1 id="page-title">
      <button type="button" aria-label={`${roll === 'fuzzy' ? 'Fuzzy’s' : 'Coco’s'} 2026 Film Roll — Switch film roll`} title="Switch film roll"
        aria-haspopup="dialog" aria-controls="film-case" aria-disabled={busy}
        onClick={() => {
          if (busy) return
          dialog.current?.showModal()
          dialog.current?.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus()
        }}
        className="case-trigger flex cursor-pointer items-center rounded text-gold transition-colors">
        {children}
        <span className="grid size-11 shrink-0 place-items-center transition-transform">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 8h17l-4-4M21 16H4l4 4"/>
          </svg>
        </span>
      </button>
    </h1>
    <dialog ref={dialog} id="film-case" aria-label="Switch film roll"
      onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
      <div className="case-body">
        <button type="button" className="case-close" aria-label="Close film case" onClick={() => dialog.current?.close()}>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <path d="m5 5 10 10M5 15 15 5" />
          </svg>
        </button>
        <div className="case-cover" aria-hidden="true"><div className="case-foam" /></div>
        <div className="case-joint" aria-hidden="true"><i /><i /></div>
        <div className="case-tray">
          <div className="case-slots">
            {(['coco', 'fuzzy'] as const).map(id =>
              <button key={id} type="button" aria-pressed={roll === id}
                aria-label={id === 'coco' ? 'Coco’s 2026' : 'Fuzzy’s 2026'}
                onClick={() => {
                  dialog.current?.close()
                  if (roll !== id) choose(id)
                }}>
                <Cartridge roll={id} />
              </button>)}
          </div>
        </div>
      </div>
    </dialog>
  </>
}

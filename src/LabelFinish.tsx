import { useId } from 'react'

// One repeatable print texture in sheet coordinates. Batch marks into paths so
// pulling the film never rerolls the grain or creates thousands of SVG nodes.
function patina(seed: number) {
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const paths = ['', '', '', '']
  for (let i = 0; i < 7200; i++) {
    const kind = i < 6100 ? (i % 2) : i < 7000 ? 2 : 3
    let x = Math.floor(rand() * 728)
    let y = Math.floor(rand() * 490)
    if (kind === 3 || (kind === 2 && rand() < .4)) {
      const d = Math.floor(rand() ** 3 * 38)
      if (rand() < .55) x = rand() < .5 ? d : 727 - d
      else y = rand() < .5 ? d : 489 - d
    }
    const length = 1 + Math.floor(rand() ** 3 * (kind < 2 ? 2 : kind === 2 ? 5 : 14))
    paths[kind] += 'M' + (168 + x) + ' ' + (198 + y) + 'l' + length + ' ' + Math.round((rand() - .5) * length)
  }
  return paths
}
const texture = { coco: patina(72), fuzzy: patina(36) }

export function LabelFinish({roll}: {roll: 'coco' | 'fuzzy'}) {
  const id = useId()
  const [ink, paper, flecks, scuffs] = texture[roll]
  return <>
    <defs>
      <clipPath id={id+'-print'}>
        <path d="M175 198H879Q907 380 880 688H175Q160 450 175 198Z"/>
      </clipPath>
      <linearGradient id={id+'-light'} x2="0" y2="1">
        <stop stopColor="#3e1b09" stopOpacity=".24"/>
        <stop offset=".07" stopColor="#fff3d2" stopOpacity=".14"/>
        <stop offset=".3" stopColor="#5d2907" stopOpacity=".08"/>
        <stop offset=".45" stopColor="#ffe1ac" stopOpacity=".12"/>
        <stop offset=".68" stopColor="#f8bc65" stopOpacity=".04"/>
        <stop offset=".8" stopColor="#1b1918" stopOpacity=".11"/>
        <stop offset="1" stopColor="#050505" stopOpacity=".26"/>
      </linearGradient>
      <linearGradient id={id+'-seam'}>
        <stop stopColor="#100d0b" stopOpacity=".48"/>
        <stop offset=".04" stopColor="#582f10" stopOpacity=".1"/>
        <stop offset=".14" stopColor="#916535" stopOpacity="0"/>
        <stop offset=".86" stopColor="#916535" stopOpacity="0"/>
        <stop offset=".97" stopColor="#582f10" stopOpacity=".12"/>
        <stop offset="1" stopColor="#100d0b" stopOpacity=".48"/>
      </linearGradient>
    </defs>
    <g clipPath={`url(#${id}-print)`} fill="none" strokeLinecap="round" pointerEvents="none">
      <path d={ink} stroke="#472309" strokeOpacity=".21" strokeWidth="1.6" style={{mixBlendMode:'multiply'}}/>
      <path d={paper} stroke="#ffedc0" strokeOpacity=".20" strokeWidth="1.4"/>
      <path d={flecks} stroke="#edb65c" strokeOpacity=".39" strokeWidth="1.6"/>
      <path d={scuffs} stroke="#ffe7bb" strokeOpacity=".38" strokeWidth="1.1"/>
      <rect x="167" y="198" width="730" height="490" fill={`url(#${id}-light)`}/>
      <rect x="167" y="198" width="730" height="490" fill={`url(#${id}-seam)`}/>
    </g>
  </>
}

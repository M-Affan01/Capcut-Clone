import { memo } from 'react'

/** Mirrored bar waveform; `repeat` tiles it when music loops along the timeline. */
function Waveform({ peaks, repeat = 1, className = '' }) {
  if (!peaks?.length) return <div className={className} />
  const n = peaks.length
  const w = n * repeat
  let d = ''
  for (let r = 0; r < repeat; r++) {
    for (let i = 0; i < n; i++) {
      const h = Math.max(0.04, peaks[i]) * 48
      d += `M${r * n + i + 0.5} ${50 - h}V${50 + h}`
    }
  }
  return (
    <svg className={className} viewBox={`0 0 ${w} 100`} preserveAspectRatio="none" aria-hidden>
      <path d={d} stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export default memo(Waveform)

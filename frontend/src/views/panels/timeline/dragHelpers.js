export const LANE_H = 30 // text lane height
export const AUDIO_LANE_H = 40
export const SNAP_PX = 8

/** Pointer drag helper: calls onMove(dxPixels) until release. */
export function trackDrag(e, onMove, onEnd) {
  e.preventDefault()
  e.stopPropagation()
  const x0 = e.clientX
  const move = (ev) => onMove(ev.clientX - x0)
  const up = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    onEnd?.()
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
}

/** Records one undo checkpoint on the first move of a drag. */
export function onceCheckpoint(dispatch) {
  let done = false
  return () => {
    if (!done) {
      dispatch({ type: 'checkpoint' })
      done = true
    }
  }
}

export function snapTo(v, points, threshold) {
  let best = v
  let dist = threshold
  for (const p of points) {
    const d = Math.abs(p - v)
    if (d < dist) {
      dist = d
      best = p
    }
  }
  return best
}

/** Moves a [start, start+len] range so either edge snaps. */
export function snapRange(start, len, points, threshold) {
  const s = snapTo(start, points, threshold)
  if (s !== start) return s
  const e = snapTo(start + len, points, threshold)
  return e !== start + len ? e - len : start
}

export function tickStep(pps) {
  for (const s of [0.5, 1, 2, 5, 10, 15, 30, 60]) if (s * pps >= 64) return s
  return 120
}

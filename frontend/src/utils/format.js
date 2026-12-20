export const extOf = (name) => name.slice(name.lastIndexOf('.')).toLowerCase()

export const clamp = (v, min, max) => Math.min(Math.max(v, min), max)

export const round2 = (v) => Math.round(v * 100) / 100

/** 75.4 -> "01:15", or "01:15:12" with frames (30 fps). */
export function formatTime(t, frames = false) {
  if (!Number.isFinite(t)) t = 0
  const m = Math.floor(t / 60)
  const s = Math.floor(t % 60)
  const base = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return frames ? `${base}:${String(Math.floor((t % 1) * 30)).padStart(2, '0')}` : base
}

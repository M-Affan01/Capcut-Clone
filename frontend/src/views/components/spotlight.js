/** Sets --x/--y on the hovered .spot card for the cursor spotlight effect. */
export function spotlight(e) {
  const el = e.target.closest?.('.spot')
  if (!el) return
  const r = el.getBoundingClientRect()
  el.style.setProperty('--x', `${e.clientX - r.left}px`)
  el.style.setProperty('--y', `${e.clientY - r.top}px`)
}

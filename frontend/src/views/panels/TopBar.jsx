import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronDown, CloudCheck, Download, FilePlus2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useBackendStatus } from '../../controllers/useBackendStatus'
import { RATIOS } from '../../utils/constants'

function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden className="logo">
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8b7bff" />
          <stop offset="1" stopColor="#e070ff" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#lg)" />
      <path d="M12 10.5v11l9-5.5-9-5.5z" fill="#fff" />
    </svg>
  )
}

function RatioMenu({ ratio, onRatio }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const current = RATIOS.find((r) => r.id === ratio)

  useEffect(() => {
    if (!open) return
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false)
    const esc = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', close)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', esc)
    }
  }, [open])

  return (
    <div className="menu-wrap" ref={ref}>
      <button className="ratio-btn" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}>
        <span className="ratio-shape" style={{ aspectRatio: current.value, height: current.value >= 1 ? 10 / current.value + 4 : 14 }} />
        <b>{current.label}</b>
        <span className="muted">{current.hint}</span>
        <ChevronDown size={14} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            className="menu"
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
          >
            {RATIOS.map((r) => (
              <button
                key={r.id}
                role="menuitemradio"
                aria-checked={r.id === ratio}
                className="menu-item"
                onClick={() => {
                  onRatio(r.id)
                  setOpen(false)
                }}
              >
                <span className="ratio-shape" style={{ aspectRatio: r.value, height: r.value >= 1 ? 10 / r.value + 4 : 14 }} />
                <b>{r.label}</b>
                <span className="muted">{r.hint}</span>
                {r.id === ratio && <Check size={14} className="menu-check" />}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default function TopBar({ name, onRename, ratio, onRatio, onExport, exportHint, savedAt, onNew }) {
  const online = useBackendStatus()

  return (
    <header className="topbar">
      <div className="brand">
        <Logo />
        <span className="brand-name">
          ClipCraft <b>AI</b>
        </span>
        <span className="divider" />
        <input className="project-name" value={name} onChange={(e) => onRename(e.target.value)} aria-label="Project name" spellCheck={false} />
        {savedAt && (
          <span className="saved" title={`Autosaved at ${savedAt.toLocaleTimeString()}`}>
            <CloudCheck size={14} /> Saved
          </span>
        )}
      </div>

      <RatioMenu ratio={ratio} onRatio={onRatio} />

      <div className="topbar-right">
        <span className={`status ${online === null ? '' : online ? 'ok' : 'bad'}`}>
          <i />
          {online === null ? 'Connecting' : online ? 'Engine online' : 'Engine offline'}
        </span>
        <button className="icon-btn" onClick={onNew} title="New project" aria-label="New project">
          <FilePlus2 size={16} />
        </button>
        <button className={`btn-primary shimmer beam ${exportHint ? 'is-blocked' : ''}`} onClick={onExport} title={exportHint ?? 'Render the timeline to MP4'}>
          <Download size={15} />
          Export
        </button>
      </div>
    </header>
  )
}

import { motion } from 'motion/react'
import { CircleCheck, CircleX, Download, ExternalLink, LoaderCircle, RotateCcw, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useExportController } from '../../controllers/useExportController'
import { useToast } from '../../controllers/useToast'
import { COMPRESSION, FILTERS, FRAME_RATES, RESOLUTIONS } from '../../utils/constants'
import { formatTime } from '../../utils/format'
import { Segmented } from '../components/Fields'

const STEPS = ['Rendering clips', 'Joining timeline', 'Adding text & audio', 'Finishing up']

export default function ExportModal({ editor, projectName, onClose }) {
  const { doc, layout, mediaById } = editor
  const exporter = useExportController(doc, mediaById)
  const [settings, setSettings] = useState({ resolution: 1080, fps: 30, compression: 'medium' })
  const toast = useToast()
  const dialog = useRef(null)
  const returnFocus = useRef(document.activeElement)
  const set = (patch) => setSettings((s) => ({ ...s, ...patch }))

  useEffect(() => {
    dialog.current?.focus()
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const back = returnFocus.current
    return () => {
      window.removeEventListener('keydown', onKey)
      back?.focus?.()
    }
  }, [onClose])

  const download = () => exporter.download(projectName).catch((e) => toast(e.message, 'error'))
  // Rough progress: ffmpeg gives no live progress over HTTP, so step through phases by elapsed time.
  const step = Math.min(STEPS.length - 1, Math.floor(exporter.elapsed / Math.max(2, layout.total * 0.6)))

  return (
    <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-title"
        className="modal"
        initial={{ opacity: 0, scale: 0.97, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-head">
          <div>
            <h3 id="export-title">Export video</h3>
            <p className="muted small">{projectName}.mp4</p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </header>

        {exporter.status === 'done' ? (
          <motion.div className="export-done" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
            <video src={exporter.result.src} controls autoPlay muted className="export-video" />
            <p className="done-line">
              <CircleCheck size={15} /> {exporter.result.width}×{exporter.result.height} · rendered in {exporter.elapsed.toFixed(1)}s
            </p>
            <div className="btn-row">
              <button className="btn-primary grow" onClick={download}>
                <Download size={15} /> Download MP4
              </button>
              <a className="btn-secondary" href={exporter.result.src} target="_blank" rel="noreferrer">
                <ExternalLink size={14} /> Open
              </a>
              <button className="btn-secondary" onClick={exporter.reset} title="Change settings and export again">
                <RotateCcw size={14} />
              </button>
            </div>
          </motion.div>
        ) : (
          <>
            <dl className="facts">
              <div><dt>Duration</dt><dd className="mono">{formatTime(layout.total, true)}</dd></div>
              <div><dt>Canvas</dt><dd>{doc.canvas.ratio} · {doc.canvas.fit}</dd></div>
              <div><dt>Clips</dt><dd>{doc.clips.length}</dd></div>
              <div><dt>Text / audio</dt><dd>{doc.texts.length} / {doc.audios.length}</dd></div>
              <div><dt>Filter</dt><dd>{FILTERS.find((f) => f.id === doc.filter)?.label}</dd></div>
            </dl>

            <div className="field">
              <span className="field-label">Resolution</span>
              <Segmented id="res" label="Resolution" value={settings.resolution} onChange={(resolution) => set({ resolution })} options={RESOLUTIONS} />
            </div>
            <div className="field-grid">
              <div className="field">
                <span className="field-label">Frame rate</span>
                <Segmented id="fps" label="Frame rate" value={settings.fps} onChange={(fps) => set({ fps })} options={FRAME_RATES.map((f) => ({ value: f, label: `${f}` }))} />
              </div>
              <div className="field">
                <span className="field-label">Quality</span>
                <select className="select" value={settings.compression} onChange={(e) => set({ compression: e.target.value })}>
                  {COMPRESSION.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {exporter.status === 'exporting' && (
              <div className="export-progress" role="status">
                <div className="progress-track">
                  <span className="progress-indeterminate" />
                </div>
                <p className="muted small">
                  <LoaderCircle size={13} className="spin" /> {STEPS[step]}… {exporter.elapsed.toFixed(0)}s
                </p>
              </div>
            )}

            {exporter.status === 'error' && (
              <p className="error-box">
                <CircleX size={15} /> {exporter.error}
              </p>
            )}

            <button className="btn-primary wide shimmer" disabled={exporter.status === 'exporting'} onClick={() => exporter.start(settings)}>
              {exporter.status === 'error' ? <RotateCcw size={15} /> : <Download size={15} />}
              {exporter.status === 'exporting' ? 'Exporting…' : exporter.status === 'error' ? 'Try again' : 'Export'}
            </button>
          </>
        )}
      </motion.div>
    </motion.div>
  )
}

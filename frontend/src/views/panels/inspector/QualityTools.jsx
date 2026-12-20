import { motion } from 'motion/react'
import { CircleCheck, CircleX, Gauge, LoaderCircle, ShieldCheck, TriangleAlert } from 'lucide-react'
import { useQualityController } from '../../../controllers/useQualityController'
import { Section } from '../../components/Fields'

const STATUS_ICON = { pass: CircleCheck, warning: TriangleAlert, issue: CircleX }

function Stat({ label, value, unit }) {
  return (
    <div className="stat">
      <span className="muted small">{label}</span>
      <b className="mono">
        {value}
        {unit && <small>{unit}</small>}
      </b>
    </div>
  )
}

/** Analyzer + export health check for the selected video's source file. */
export default function QualityTools({ media, ratio }) {
  // The backend health check knows only these three platform ratios
  const q = useQualityController(media?.filename, ['16:9', '9:16', '1:1'].includes(ratio) ? ratio : '')
  const ready = media?.status === 'ready'

  return (
    <Section title="AI quality check">
      <div className="btn-row">
        <button className="btn-secondary" disabled={!ready || q.busy} onClick={q.analyze}>
          {q.busy === 'analyze' ? <LoaderCircle size={14} className="spin" /> : <Gauge size={14} />}
          Analyze
        </button>
        <button className="btn-secondary" disabled={!ready || q.busy} onClick={q.checkHealth}>
          {q.busy === 'health' ? <LoaderCircle size={14} className="spin" /> : <ShieldCheck size={14} />}
          Health check
        </button>
      </div>
      {!ready && <p className="muted small">Available once the upload finishes.</p>}
      {q.error && <p className="error-text">{q.error}</p>}

      {q.analysis && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
          <div className="stat-grid">
            <Stat label="Resolution" value={`${q.analysis.width}×${q.analysis.height}`} />
            <Stat label="Frame rate" value={q.analysis.fps} unit="fps" />
            <Stat label="Brightness" value={q.analysis.brightness} unit="/255" />
            <Stat label="Audio" value={q.analysis.has_audio ? 'Yes' : 'None'} />
          </div>
          <ul className="tips">
            {q.analysis.suggestions.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </motion.div>
      )}

      {q.health && (
        <motion.div className="health" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
          <p className={`pill pill-${q.health.overall}`}>Overall: {q.health.overall === 'pass' ? 'Ready to post' : q.health.overall}</p>
          <ul>
            {q.health.checks.map((c) => {
              const Icon = STATUS_ICON[c.status]
              return (
                <li key={c.name} className={`check check-${c.status}`}>
                  <Icon size={15} />
                  <div>
                    <b>{c.name}</b>
                    <span>{c.message}</span>
                  </div>
                </li>
              )
            })}
          </ul>
        </motion.div>
      )}
    </Section>
  )
}

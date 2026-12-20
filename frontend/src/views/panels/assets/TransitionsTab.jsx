import { TRANSITIONS } from '../../../utils/constants'
import { spotlight } from '../../components/spotlight'

export function TransitionArt({ type }) {
  return (
    <span className={`transition-art t-${type}`} aria-hidden>
      <span className="ta-a" />
      <span className="ta-mid" />
      <span className="ta-b" />
    </span>
  )
}

export default function TransitionsTab({ editor }) {
  const { doc, selected } = editor
  const target = selected?.type === 'transition' ? doc.clips.find((c) => c.id === selected.id) : null
  const cuts = doc.clips.length - 1

  const apply = (type) => {
    const transition = { type, duration: target?.transition.duration ?? 0.6 }
    if (target) editor.setTransition(target.id, transition)
    else editor.setTransition(null, transition, true)
  }

  return (
    <>
      <div className="panel-head">
        <h3>Transitions</h3>
        <span className="muted small">{target ? 'Selected cut' : cuts > 0 ? `All ${cuts} cuts` : 'Add 2+ clips'}</span>
      </div>
      <p className="muted small note">
        Click the ◆ between two clips on the timeline to pick one cut. With no cut selected, a transition goes on every cut.
      </p>
      <div className="transition-grid" onPointerMove={spotlight}>
        {TRANSITIONS.map((t) => (
          <button
            key={t.id}
            disabled={cuts < 1}
            className={`transition-card spot ${target?.transition.type === t.id ? 'active' : ''}`}
            onClick={() => apply(t.id)}
            title={t.hint}
          >
            <TransitionArt type={t.id} />
            <span>{t.label}</span>
          </button>
        ))}
      </div>
    </>
  )
}

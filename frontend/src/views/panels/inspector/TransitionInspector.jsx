import { TRANSITIONS } from '../../../utils/constants'
import { Section, Slider } from '../../components/Fields'
import { TransitionArt } from '../assets/TransitionsTab'

export default function TransitionInspector({ clip, editor }) {
  const t = clip.transition
  const set = (patch, silent = false) =>
    editor.dispatch({ type: 'setTransition', id: clip.id, transition: { ...t, ...patch }, silent })

  return (
    <>
      <Section title="Transition">
        <div className="transition-grid compact">
          {TRANSITIONS.map((x) => (
            <button key={x.id} className={`transition-card ${t.type === x.id ? 'active' : ''}`} onClick={() => set({ type: x.id })} title={x.hint}>
              <TransitionArt type={x.id} />
              <span>{x.label}</span>
            </button>
          ))}
        </div>
      </Section>
      {t.type !== 'none' && (
        <Section title="Duration">
          <Slider
            label="Length"
            value={t.duration}
            min={0.2}
            max={2}
            step={0.05}
            format={(v) => `${v.toFixed(2)}s`}
            onStart={() => editor.dispatch({ type: 'checkpoint' })}
            onChange={(duration) => set({ duration }, true)}
          />
          <button className="btn-secondary" onClick={() => editor.setTransition(null, t, true)}>
            Apply to all cuts
          </button>
        </Section>
      )}
    </>
  )
}

import { AlignVerticalJustifyCenter, AlignVerticalJustifyEnd, AlignVerticalJustifyStart } from 'lucide-react'
import { useState } from 'react'
import { MIN_LEN } from '../../../models/editorModel'
import { FONTS } from '../../../utils/constants'
import { round2 } from '../../../utils/format'
import { ColorField, Section, SecondsField, Slider, Tabs, Toggle } from '../../components/Fields'

const POSITIONS = [
  { y: 0.12, label: 'Top', icon: AlignVerticalJustifyStart },
  { y: 0.5, label: 'Middle', icon: AlignVerticalJustifyCenter },
  { y: 0.85, label: 'Bottom', icon: AlignVerticalJustifyEnd },
]

export default function TextInspector({ text, editor }) {
  const [tab, setTab] = useState('style')
  const checkpoint = () => editor.dispatch({ type: 'checkpoint' })
  const update = (patch, silent = false) => editor.dispatch({ type: 'updateText', id: text.id, patch, silent })
  const live = (patch) => update(patch, true)

  return (
    <>
      <Section title="Text">
        <textarea
          className="text-input"
          rows={3}
          value={text.text}
          placeholder="Type your text"
          onFocus={checkpoint}
          onChange={(e) => live({ text: e.target.value })}
        />
      </Section>
      <Tabs
        id="text"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'style', label: 'Style' },
          { id: 'layout', label: 'Position' },
          { id: 'timing', label: 'Timing' },
        ]}
      />

      {tab === 'style' && (
        <>
          <Section title="Font">
            <div className="font-grid">
              {FONTS.map((f) => (
                <button
                  key={f.id}
                  className={`font-chip ${text.font === f.id ? 'active' : ''}`}
                  style={{ fontFamily: f.family, fontWeight: f.weight }}
                  onClick={() => update({ font: f.id })}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <Slider label="Size" value={text.size} min={2} max={20} step={0.1} format={(v) => v.toFixed(1)} onStart={checkpoint} onChange={(size) => live({ size })} />
          </Section>
          <Section title="Colour">
            <ColorField label="Text" value={text.color} onStart={checkpoint} onChange={(color) => live({ color })} />
          </Section>
          <Section title="Outline">
            <Slider label="Thickness" value={text.stroke} min={0} max={25} step={1} format={(v) => (v ? v : 'Off')} onStart={checkpoint} onChange={(stroke) => live({ stroke })} />
            {text.stroke > 0 && <ColorField label="Outline colour" value={text.strokeColor} onStart={checkpoint} onChange={(strokeColor) => live({ strokeColor })} />}
          </Section>
          <Section title="Background & shadow">
            <Toggle label="Background box" checked={text.box} onChange={(box) => update({ box })} />
            {text.box && (
              <>
                <ColorField label="Box colour" value={text.boxColor} onStart={checkpoint} onChange={(boxColor) => live({ boxColor })} />
                <Slider label="Box opacity" value={text.boxOpacity} min={0.1} max={1} format={(v) => `${Math.round(v * 100)}%`} onStart={checkpoint} onChange={(boxOpacity) => live({ boxOpacity })} />
              </>
            )}
            <Toggle label="Drop shadow" checked={text.shadow} onChange={(shadow) => update({ shadow })} />
          </Section>
        </>
      )}

      {tab === 'layout' && (
        <Section title="Position" aside={<span className="muted small">or drag on preview</span>}>
          <div className="btn-row">
            {POSITIONS.map(({ y, label, icon: Icon }) => (
              <button key={label} className={`btn-secondary ${Math.abs(text.y - y) < 0.01 && text.x === 0.5 ? 'on' : ''}`} onClick={() => update({ x: 0.5, y })}>
                <Icon size={14} /> {label}
              </button>
            ))}
          </div>
          <Slider label="Horizontal" value={text.x} min={0} max={1} format={(v) => `${Math.round(v * 100)}%`} onStart={checkpoint} onChange={(x) => live({ x })} />
          <Slider label="Vertical" value={text.y} min={0} max={1} format={(v) => `${Math.round(v * 100)}%`} onStart={checkpoint} onChange={(y) => live({ y })} />
        </Section>
      )}

      {tab === 'timing' && (
        <>
          <Section title="On screen">
            <div className="field-grid">
              <SecondsField label="Start" value={text.start} max={text.end - MIN_LEN} onCommit={(v) => update({ start: round2(v) })} />
              <SecondsField label="End" value={text.end} min={text.start + MIN_LEN} onCommit={(v) => update({ end: round2(v) })} />
            </div>
          </Section>
          <Section title="Animation">
            <Slider label="Fade in" value={text.fadeIn} min={0} max={Math.min(2, (text.end - text.start) / 2)} step={0.05} format={(v) => `${v.toFixed(1)}s`} onStart={checkpoint} onChange={(fadeIn) => live({ fadeIn })} />
            <Slider label="Fade out" value={text.fadeOut} min={0} max={Math.min(2, (text.end - text.start) / 2)} step={0.05} format={(v) => `${v.toFixed(1)}s`} onStart={checkpoint} onChange={(fadeOut) => live({ fadeOut })} />
          </Section>
        </>
      )}
    </>
  )
}

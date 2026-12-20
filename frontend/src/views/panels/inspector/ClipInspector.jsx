import { FlipHorizontal2, FlipVertical2, RotateCcw, RotateCw } from 'lucide-react'
import { useState } from 'react'
import { MIN_LEN, clipDuration } from '../../../models/editorModel'
import { MOTIONS, SPEEDS } from '../../../utils/constants'
import { formatTime, round2 } from '../../../utils/format'
import { Chips, Section, SecondsField, Segmented, Slider, Tabs, Toggle } from '../../components/Fields'
import QualityTools from './QualityTools'

const pct = (v) => `${Math.round(v * 100)}%`

export default function ClipInspector({ clip, editor }) {
  const m = editor.mediaById[clip.mediaId]
  const isVideo = clip.kind === 'video'
  const [tab, setTab] = useState('edit')
  const checkpoint = () => editor.dispatch({ type: 'checkpoint' })
  const update = (patch, silent = false) => editor.dispatch({ type: 'updateClip', id: clip.id, patch, silent })
  const live = (patch) => update(patch, true) // during slider drags

  const tabs = [
    { id: 'edit', label: 'Edit' },
    ...(isVideo ? [{ id: 'speed', label: 'Speed' }, { id: 'audio', label: 'Audio' }] : []),
    { id: 'adjust', label: 'Adjust' },
    { id: 'animate', label: 'Animate' },
    ...(isVideo ? [{ id: 'ai', label: 'AI' }] : []),
  ]

  return (
    <>
      <div className="insp-hero">
        {m?.thumbs?.[0] ? <img src={m.thumbs[0]} alt="" /> : <span className="insp-hero-ph" />}
        <div className="ellipsis">
          <p className="ellipsis">{m?.label}</p>
          <p className="muted small mono">
            {formatTime(clipDuration(clip), true)} on timeline{clip.speed !== 1 && isVideo ? ` · ${clip.speed}×` : ''}
          </p>
        </div>
      </div>
      <Tabs id="clip" tabs={tabs} value={tabs.some((t) => t.id === tab) ? tab : 'edit'} onChange={setTab} />

      {tab === 'edit' && (
        <>
          <Section title={isVideo ? 'Trim (source time)' : 'Duration'}>
            {isVideo ? (
              <div className="field-grid">
                <SecondsField label="In" value={clip.start} max={clip.end - MIN_LEN} onCommit={(v) => update({ start: round2(v) })} />
                <SecondsField label="Out" value={clip.end} min={clip.start + MIN_LEN} max={m?.duration ?? clip.end} onCommit={(v) => update({ end: round2(v) })} />
              </div>
            ) : (
              <SecondsField label="Show photo for" value={clip.end} min={0.5} max={60} onCommit={(v) => update({ start: 0, end: round2(v) })} />
            )}
          </Section>
          <Section title="Transform">
            <div className="btn-row">
              <button className="btn-secondary" onClick={() => update({ rotate: (clip.rotate + 270) % 360 })} title="Rotate left">
                <RotateCcw size={14} />
              </button>
              <button className="btn-secondary" onClick={() => update({ rotate: (clip.rotate + 90) % 360 })} title="Rotate right">
                <RotateCw size={14} /> {clip.rotate}°
              </button>
              <button className={`btn-secondary ${clip.flipH ? 'on' : ''}`} onClick={() => update({ flipH: !clip.flipH })} title="Flip horizontal">
                <FlipHorizontal2 size={14} />
              </button>
              <button className={`btn-secondary ${clip.flipV ? 'on' : ''}`} onClick={() => update({ flipV: !clip.flipV })} title="Flip vertical">
                <FlipVertical2 size={14} />
              </button>
            </div>
            <Slider label="Zoom" value={clip.zoom} min={1} max={3} format={pct} onStart={checkpoint} onChange={(zoom) => live({ zoom })} />
          </Section>
        </>
      )}

      {tab === 'speed' && (
        <Section title="Speed" aside={<b className="mono small">{clip.speed}×</b>}>
          <Chips options={SPEEDS} value={clip.speed} format={(s) => `${s}×`} onChange={(speed) => update({ speed })} />
          <Slider label="Custom" value={clip.speed} min={0.25} max={4} step={0.05} format={(v) => `${v.toFixed(2)}×`} onStart={checkpoint} onChange={(speed) => live({ speed })} />
          <p className="muted small">
            Plays for {formatTime(clipDuration(clip), true)} (source {formatTime(clip.end - clip.start, true)}). Pitch is kept.
          </p>
        </Section>
      )}

      {tab === 'audio' && (
        <Section title="Clip audio">
          <Toggle label="Mute clip" checked={clip.muted} onChange={(muted) => update({ muted })} />
          <Slider label="Volume" value={clip.volume} min={0} max={2} format={pct} disabled={clip.muted} onStart={checkpoint} onChange={(volume) => live({ volume })} />
          <p className="muted small">Fades in Animate apply to the sound too.</p>
        </Section>
      )}

      {tab === 'adjust' && (
        <Section
          title="Colour"
          aside={
            <button className="link-btn" onClick={() => update({ brightness: 0, contrast: 1, saturation: 1 })}>
              Reset
            </button>
          }
        >
          <Slider label="Brightness" value={clip.brightness} min={-0.5} max={0.5} format={(v) => (v > 0 ? '+' : '') + Math.round(v * 200)} onStart={checkpoint} onChange={(brightness) => live({ brightness })} />
          <Slider label="Contrast" value={clip.contrast} min={0.5} max={2} format={pct} onStart={checkpoint} onChange={(contrast) => live({ contrast })} />
          <Slider label="Saturation" value={clip.saturation} min={0} max={2.5} format={pct} onStart={checkpoint} onChange={(saturation) => live({ saturation })} />
          <button className="btn-secondary" onClick={() => editor.dispatch({ type: 'updateAllClips', patch: { brightness: clip.brightness, contrast: clip.contrast, saturation: clip.saturation } })}>
            Apply to all clips
          </button>
        </Section>
      )}

      {tab === 'animate' && (
        <>
          <Section title="Motion (Ken Burns)">
            <Segmented id="motion" label="Motion" value={clip.motion} onChange={(motion) => update({ motion })} options={MOTIONS.map((x) => ({ value: x.id, label: x.label }))} />
          </Section>
          <Section title="Fade">
            <Slider label="Fade in" value={clip.fadeIn} min={0} max={Math.min(3, clipDuration(clip) / 2)} step={0.05} format={(v) => `${v.toFixed(1)}s`} onStart={checkpoint} onChange={(fadeIn) => live({ fadeIn })} />
            <Slider label="Fade out" value={clip.fadeOut} min={0} max={Math.min(3, clipDuration(clip) / 2)} step={0.05} format={(v) => `${v.toFixed(1)}s`} onStart={checkpoint} onChange={(fadeOut) => live({ fadeOut })} />
            <Segmented id="fadecolor" label="Fade colour" value={clip.fadeColor} onChange={(fadeColor) => update({ fadeColor })} options={[{ value: 'black', label: 'From black' }, { value: 'white', label: 'From white' }]} />
          </Section>
        </>
      )}

      {tab === 'ai' && <QualityTools key={m?.id} media={m} ratio={editor.doc.canvas.ratio} />}
    </>
  )
}

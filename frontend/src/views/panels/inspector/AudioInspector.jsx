import { Mic, Music } from 'lucide-react'
import { MIN_LEN } from '../../../models/editorModel'
import { formatTime, round2 } from '../../../utils/format'
import { Section, SecondsField, Slider, Toggle } from '../../components/Fields'
import Waveform from '../../components/Waveform'

export default function AudioInspector({ audio, editor }) {
  const m = editor.mediaById[audio.mediaId]
  const checkpoint = () => editor.dispatch({ type: 'checkpoint' })
  const update = (patch, silent = false) => editor.dispatch({ type: 'updateAudio', id: audio.id, patch, silent })
  const live = (patch) => update(patch, true)
  const maxLen = audio.loop ? 3600 : audio.sourceDuration - audio.offset
  const isVoice = audio.label.startsWith('Voiceover')

  return (
    <>
      <div className="insp-hero">
        <span className="insp-hero-ph music">{isVoice ? <Mic size={18} /> : <Music size={18} />}</span>
        <div className="ellipsis">
          <p className="ellipsis">{audio.label}</p>
          <p className="muted small mono">{formatTime(audio.duration, true)} on timeline</p>
        </div>
      </div>
      {m?.peaks && <Waveform peaks={m.peaks} className="insp-wave" />}

      <Section title="Volume">
        <Slider label="Level" value={audio.volume} min={0} max={2} format={(v) => `${Math.round(v * 100)}%`} onStart={checkpoint} onChange={(volume) => live({ volume })} />
        <Toggle label="Loop" hint="Repeat to fill the length" checked={audio.loop} onChange={(loop) => update({ loop })} />
      </Section>
      <Section title="Fade">
        <Slider label="Fade in" value={audio.fadeIn} min={0} max={Math.min(5, audio.duration / 2)} step={0.1} format={(v) => `${v.toFixed(1)}s`} onStart={checkpoint} onChange={(fadeIn) => live({ fadeIn })} />
        <Slider label="Fade out" value={audio.fadeOut} min={0} max={Math.min(5, audio.duration / 2)} step={0.1} format={(v) => `${v.toFixed(1)}s`} onStart={checkpoint} onChange={(fadeOut) => live({ fadeOut })} />
      </Section>
      <Section title="Timing">
        <div className="field-grid">
          <SecondsField label="Starts at" value={audio.start} onCommit={(v) => update({ start: round2(v) })} />
          <SecondsField label="Length" value={audio.duration} min={MIN_LEN} max={maxLen} onCommit={(v) => update({ duration: round2(v) })} />
        </div>
        <SecondsField label="Skip into file" value={audio.offset} max={Math.max(0, audio.sourceDuration - MIN_LEN)} onCommit={(v) => update({ offset: round2(v) })} />
      </Section>
    </>
  )
}

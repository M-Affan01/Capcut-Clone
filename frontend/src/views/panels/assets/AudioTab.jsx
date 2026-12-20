import { AnimatePresence, motion } from 'motion/react'
import { CircleAlert, Mic, Music, Plus, Square, Trash2 } from 'lucide-react'
import { useToast } from '../../../controllers/useToast'
import { useVoiceRecorder } from '../../../controllers/useVoiceRecorder'
import { AUDIO_EXT } from '../../../utils/constants'
import { formatTime } from '../../../utils/format'
import DropZone from '../../components/DropZone'
import Waveform from '../../components/Waveform'
import { DRAG_TYPE } from './MediaTab'

function Recorder({ onDone }) {
  const rec = useVoiceRecorder()
  const toast = useToast()

  const toggle = async () => {
    if (rec.recording) {
      const file = await rec.stop()
      if (file) onDone(file)
    } else {
      rec.start().catch(() => toast('Microphone access was blocked.', 'error'))
    }
  }

  return (
    <div className={`recorder ${rec.recording ? 'live' : ''}`}>
      <button className="rec-btn" onClick={toggle} aria-label={rec.recording ? 'Stop recording' : 'Record voiceover'}>
        {rec.recording ? <Square size={14} fill="currentColor" /> : <Mic size={17} />}
      </button>
      <div className="grow">
        <p className="drop-title">{rec.recording ? 'Recording…' : 'Record voiceover'}</p>
        <p className="muted small mono">{rec.recording ? formatTime(rec.elapsed, true) : 'Uses your microphone'}</p>
      </div>
      {rec.recording && (
        <div className="level" aria-hidden>
          {[0.15, 0.35, 0.55, 0.75].map((th) => (
            <span key={th} className={rec.level > th ? 'on' : ''} />
          ))}
        </div>
      )}
    </div>
  )
}

export default function AudioTab({ editor }) {
  const audio = editor.media.filter((m) => m.kind === 'audio')

  return (
    <>
      <div className="panel-head">
        <h3>Audio</h3>
        <span className="muted small">Adds at playhead</span>
      </div>
      <DropZone accept={AUDIO_EXT} onFiles={editor.importFiles} className="compact">
        <span className="drop-icon audio">
          <Music size={16} />
        </span>
        <div>
          <p className="drop-title">Import music & sounds</p>
          <p className="muted small">MP3, WAV, M4A, AAC, OGG</p>
        </div>
      </DropZone>
      <Recorder onDone={(file) => editor.importFiles([file])} />

      <div className="audio-list">
        <AnimatePresence>
          {audio.map((m) => (
            <motion.div
              key={m.id}
              layout
              className="audio-row spot"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              draggable={m.status === 'ready'}
              onDragStart={(e) => e.dataTransfer.setData(DRAG_TYPE, m.id)}
              onDoubleClick={() => editor.addMedia(m)}
            >
              <span className="music-icon">{m.label.startsWith('Voiceover') ? <Mic size={15} /> : <Music size={15} />}</span>
              <div className="grow ellipsis">
                <p className="ellipsis">{m.label}</p>
                {m.status === 'uploading' ? (
                  <div className="upload-bar inline">
                    <span style={{ transform: `scaleX(${m.progress ?? 0})` }} />
                  </div>
                ) : m.status === 'error' ? (
                  <p className="error-text small">
                    <CircleAlert size={12} /> {m.error}
                  </p>
                ) : (
                  <Waveform peaks={m.peaks} className="row-wave" />
                )}
              </div>
              <span className="muted small mono">{formatTime(m.duration)}</span>
              <button className="icon-btn sm" onClick={() => editor.removeMedia(m)} aria-label={`Remove ${m.label}`}>
                <Trash2 size={13} />
              </button>
              <button className="icon-btn sm brand" disabled={m.status !== 'ready'} onClick={() => editor.addMedia(m)} aria-label={`Add ${m.label}`}>
                <Plus size={15} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
        {!audio.length && <p className="muted small empty-note">Imported music and recordings show up here.</p>}
      </div>
    </>
  )
}

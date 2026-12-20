import { Reorder, useDragControls } from 'motion/react'
import { Film, Gauge, Image, Mic, Music, Repeat, Type, VolumeX } from 'lucide-react'
import { MIN_LEN } from '../../../models/editorModel'
import { clamp, formatTime, round2 } from '../../../utils/format'
import Waveform from '../../components/Waveform'
import { AUDIO_LANE_H, LANE_H, onceCheckpoint, snapRange, snapTo, SNAP_PX, trackDrag } from './dragHelpers'

/** Thumbnails laid out on source time, shifted so the clip's in point is at the left edge. */
function Filmstrip({ media, clip, pps }) {
  if (!media?.thumbs?.length) return <div className="filmstrip empty" />
  if (clip.kind === 'image') {
    return (
      <div className="filmstrip photo" style={{ backgroundImage: `url(${media.thumbs[0]})` }} />
    )
  }
  const scale = pps / clip.speed // pixels per SOURCE second
  const tileW = (media.duration / media.thumbs.length) * scale
  return (
    <div className="filmstrip" style={{ marginLeft: -clip.start * scale }}>
      {media.thumbs.map((src, i) => (
        <img key={i} src={src} alt="" draggable={false} style={{ width: tileW }} />
      ))}
    </div>
  )
}

export function VideoClip({ item, media, pps, selected, editor, onReorderStart }) {
  const controls = useDragControls()
  const { clip, dur } = item

  const trim = (edge) => (e) => {
    editor.select({ type: 'clip', id: clip.id })
    const orig = { ...clip }
    const record = onceCheckpoint(editor.dispatch)
    trackDrag(e, (dx) => {
      record()
      let patch
      if (clip.kind === 'image') {
        // Photos: either edge changes how long it shows
        const len = orig.end + (edge === 'end' ? dx : -dx) / pps
        patch = { start: 0, end: round2(clamp(len, 0.5, 60)) }
      } else {
        const d = (dx / pps) * clip.speed
        patch =
          edge === 'start'
            ? { start: round2(clamp(orig.start + d, 0, orig.end - MIN_LEN)) }
            : { end: round2(clamp(orig.end + d, orig.start + MIN_LEN, media?.duration ?? orig.end)) }
      }
      editor.dispatch({ type: 'updateClip', id: clip.id, patch, silent: true })
    })
  }

  return (
    <Reorder.Item
      as="div"
      value={clip}
      dragListener={false}
      dragControls={controls}
      className={`clip ${clip.kind} ${selected ? 'selected' : ''}`}
      style={{ width: Math.max(8, dur * pps) }}
      whileDrag={{ scale: 1.03, zIndex: 5, boxShadow: '0 14px 34px -8px #000c' }}
      onPointerDown={(e) => {
        editor.select({ type: 'clip', id: clip.id })
        onReorderStart()
        controls.start(e)
      }}
    >
      <Filmstrip media={media} clip={clip} pps={pps} />
      <span className="clip-label">
        {clip.kind === 'image' ? <Image size={11} /> : <Film size={11} />}
        <span className="ellipsis">{media?.label}</span>
        <b className="mono">{formatTime(dur, true)}</b>
      </span>
      <span className="clip-badges">
        {clip.speed !== 1 && clip.kind === 'video' && (
          <span className="badge">
            <Gauge size={10} /> {clip.speed}×
          </span>
        )}
        {clip.muted && (
          <span className="badge">
            <VolumeX size={10} />
          </span>
        )}
        {clip.motion !== 'none' && <span className="badge">KB</span>}
      </span>
      <span className="handle left" onPointerDown={trim('start')} />
      <span className="handle right" onPointerDown={trim('end')} />
    </Reorder.Item>
  )
}

export function TransitionMarker({ clip, left, selected, editor }) {
  const on = clip.transition?.type !== 'none'
  return (
    <button
      className={`transition-marker ${on ? 'on' : ''} ${selected ? 'selected' : ''}`}
      style={{ left }}
      title={on ? `Transition: ${clip.transition.type}` : 'Add transition'}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() => editor.select({ type: 'transition', id: clip.id })}
    >
      <span />
    </button>
  )
}

export function TextItem({ text, lane, pps, selected, editor, snapPoints }) {
  const drag = (mode) => (e) => {
    editor.select({ type: 'text', id: text.id })
    const orig = { ...text }
    const len = orig.end - orig.start
    const th = SNAP_PX / pps
    const record = onceCheckpoint(editor.dispatch)
    trackDrag(e, (dx) => {
      record()
      const d = dx / pps
      let patch
      if (mode === 'move') {
        const start = Math.max(0, snapRange(Math.max(0, orig.start + d), len, snapPoints, th))
        patch = { start: round2(start), end: round2(start + len) }
      } else if (mode === 'start') {
        patch = { start: round2(clamp(snapTo(orig.start + d, snapPoints, th), 0, orig.end - MIN_LEN)) }
      } else {
        patch = { end: round2(Math.max(orig.start + MIN_LEN, snapTo(orig.end + d, snapPoints, th))) }
      }
      editor.dispatch({ type: 'updateText', id: text.id, patch, silent: true })
    })
  }

  return (
    <div
      className={`text-item ${selected ? 'selected' : ''}`}
      style={{ left: text.start * pps, width: (text.end - text.start) * pps, top: lane * LANE_H + 3 }}
      onPointerDown={drag('move')}
    >
      <Type size={11} />
      <span className="ellipsis">{text.text || 'Empty text'}</span>
      <span className="handle left" onPointerDown={drag('start')} />
      <span className="handle right" onPointerDown={drag('end')} />
    </div>
  )
}

export function AudioItem({ audio, media, lane, pps, selected, editor, snapPoints }) {
  const src = audio.sourceDuration || audio.duration
  const isVoice = audio.label.startsWith('Voiceover')

  const drag = (mode) => (e) => {
    editor.select({ type: 'audio', id: audio.id })
    const orig = { ...audio }
    const th = SNAP_PX / pps
    const record = onceCheckpoint(editor.dispatch)
    trackDrag(e, (dx) => {
      record()
      const d = dx / pps
      let patch
      if (mode === 'move') {
        patch = { start: round2(Math.max(0, snapRange(Math.max(0, orig.start + d), orig.duration, snapPoints, th))) }
      } else if (mode === 'start') {
        // Trim the head: later start, deeper offset, shorter length
        const maxD = orig.duration - MIN_LEN
        const minD = Math.max(-orig.start, orig.loop ? -orig.start : -orig.offset)
        const dd = clamp(snapTo(orig.start + d, snapPoints, th) - orig.start, minD, maxD)
        patch = { start: round2(orig.start + dd), offset: round2(Math.max(0, orig.offset + dd)), duration: round2(orig.duration - dd) }
      } else {
        const max = orig.loop ? 3600 : src - orig.offset
        const end = snapTo(orig.start + orig.duration + d, snapPoints, th)
        patch = { duration: round2(clamp(end - orig.start, MIN_LEN, max)) }
      }
      editor.dispatch({ type: 'updateAudio', id: audio.id, patch, silent: true })
    })
  }

  const loops = audio.loop ? Math.ceil((audio.offset + audio.duration) / src) : 1
  return (
    <div
      className={`audio-item ${isVoice ? 'voice' : ''} ${selected ? 'selected' : ''}`}
      style={{ left: audio.start * pps, width: Math.max(6, audio.duration * pps), top: lane * AUDIO_LANE_H + 4 }}
      onPointerDown={drag('move')}
    >
      <div className="audio-wave" style={{ width: loops * src * pps, marginLeft: -audio.offset * pps }}>
        <Waveform peaks={media?.peaks} repeat={loops} />
      </div>
      <span className="clip-label">
        {isVoice ? <Mic size={11} /> : <Music size={11} />}
        <span className="ellipsis">{audio.label}</span>
        {audio.loop && <Repeat size={11} />}
      </span>
      <span className="handle left" onPointerDown={drag('start')} />
      <span className="handle right" onPointerDown={drag('end')} />
    </div>
  )
}

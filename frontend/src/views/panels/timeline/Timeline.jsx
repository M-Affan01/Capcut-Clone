import { Reorder } from 'motion/react'
import { Copy, Film, Magnet, Maximize2, Music, Plus, Redo2, Scissors, Trash2, Type, Undo2, ZoomIn, ZoomOut } from 'lucide-react'
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { assignLanes } from '../../../models/editorModel'
import { timeStore, usePlaying, useTime } from '../../../models/playbackModel'
import { clamp, formatTime, round2 } from '../../../utils/format'
import { DRAG_TYPE } from '../assets/MediaTab'
import { AUDIO_LANE_H, LANE_H, tickStep, trackDrag } from './dragHelpers'
import { AudioItem, TextItem, TransitionMarker, VideoClip } from './TimelineItems'

const PAD_END = 8 // seconds of empty space after the last item
const VIDEO_H = 72

const Ruler = memo(function Ruler({ pps, duration }) {
  const step = tickStep(pps)
  const ticks = []
  for (let t = 0; t <= duration; t += step) ticks.push(round2(t))
  return (
    <div className="tl-ruler">
      {ticks.map((t) =>
        Number.isInteger(t) ? (
          <span key={t} className="tick" style={{ left: t * pps }}>
            {formatTime(t)}
          </span>
        ) : (
          <span key={t} className="tick minor" style={{ left: t * pps }} />
        ),
      )}
    </div>
  )
})

function Playhead({ pps, scrollRef, onScrubStart }) {
  const time = useTime()
  const playing = usePlaying()
  const x = time * pps

  // Keep the playhead in view while playing
  useEffect(() => {
    const el = scrollRef.current
    if (!playing || !el) return
    if (x > el.scrollLeft + el.clientWidth - 60 || x < el.scrollLeft) el.scrollLeft = Math.max(0, x - 120)
  }, [x, playing, scrollRef])

  return (
    <div className="playhead" style={{ transform: `translateX(${x}px)` }}>
      <span className="playhead-knob" onPointerDown={onScrubStart} />
    </div>
  )
}

function ToolButton({ icon: Icon, label, onClick, disabled, title, active }) {
  return (
    <button className={`tool-btn ${active ? 'on' : ''}`} onClick={onClick} disabled={disabled} title={title}>
      <Icon size={15} />
      {label && <span>{label}</span>}
    </button>
  )
}

export default function Timeline({ editor, player }) {
  const { doc, layout, mediaById, selected, contentEnd } = editor
  const scrollRef = useRef(null)
  const contentRef = useRef(null)
  const reorderPending = useRef(false)
  const [pps, setPps] = useState(60) // pixels per second
  const [viewW, setViewW] = useState(800)
  const [snap, setSnap] = useState(true)
  const [dropTrack, setDropTrack] = useState(null)

  const textLanes = useMemo(() => assignLanes(doc.texts, (t) => t.start, (t) => t.end), [doc.texts])
  const audioLanes = useMemo(() => assignLanes(doc.audios, (a) => a.start, (a) => a.start + a.duration), [doc.audios])
  const duration = contentEnd + PAD_END
  const width = Math.max(viewW, duration * pps)
  const textH = textLanes.count * LANE_H + 6
  const audioH = audioLanes.count * AUDIO_LANE_H + 8

  useLayoutEffect(() => {
    const el = scrollRef.current
    const ro = new ResizeObserver(() => setViewW(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const fit = () => setPps(clamp((viewW - 40) / Math.max(contentEnd, 1), 6, 300))

  // Fit the view when the first clip lands on an empty timeline
  const prevTotal = useRef(0)
  useEffect(() => {
    if (prevTotal.current === 0 && layout.total > 0) setPps(clamp((viewW - 40) / layout.total, 6, 300))
    prevTotal.current = layout.total
  }, [layout.total, viewW])

  const snapPoints = useMemo(() => {
    if (!snap) return []
    const pts = [0, layout.total]
    layout.items.forEach((it) => pts.push(it.offset + it.dur))
    doc.texts.forEach((t) => pts.push(t.start, t.end))
    doc.audios.forEach((a) => pts.push(a.start, a.start + a.duration))
    return pts
  }, [snap, layout, doc.texts, doc.audios])

  const timeAt = (clientX) => (clientX - contentRef.current.getBoundingClientRect().left) / pps

  const scrub = (e) => {
    if (e.button !== 0) return
    player.pause()
    player.seek(timeAt(e.clientX))
    const x0 = e.clientX
    trackDrag(e, (dx) => player.seek(timeAt(x0 + dx)))
  }

  // Clicking empty track space deselects and moves the playhead
  const onTrackDown = (e) => {
    if (e.target !== e.currentTarget) return
    editor.select(null)
    scrub(e)
  }

  const zoom = (f) => setPps((p) => clamp(p * f, 6, 300))

  const onReorder = (clips) => {
    if (reorderPending.current) {
      editor.dispatch({ type: 'checkpoint' })
      reorderPending.current = false
    }
    editor.dispatch({ type: 'reorderClips', clips, silent: true })
  }

  const dropProps = (track, accept) => ({
    onDragOver: (e) => {
      if (!e.dataTransfer.types.includes(DRAG_TYPE)) return
      e.preventDefault()
      setDropTrack(track)
    },
    onDragLeave: () => setDropTrack(null),
    onDrop: (e) => {
      setDropTrack(null)
      const m = mediaById[e.dataTransfer.getData(DRAG_TYPE)]
      if (!m || !accept.includes(m.kind)) return
      const at = Math.max(0, timeAt(e.clientX))
      if (m.kind === 'audio') return editor.addMedia(m, { at })
      // Insert before the clip under the cursor's right half
      const index = layout.items.findIndex((it) => at < it.offset + it.dur / 2)
      editor.addMedia(m, { index: index === -1 ? undefined : index })
    },
  })

  const isSel = (type, id) => selected?.type === type && selected.id === id
  const playheadPoints = () => [...snapPoints, ...(snap ? [timeStore.get().time] : [])]

  return (
    <section className="timeline" aria-label="Timeline">
      <div className="tl-toolbar">
        <div className="tool-group">
          <button className="icon-btn" onClick={editor.undo} disabled={!editor.canUndo} title="Undo (Ctrl Z)" aria-label="Undo">
            <Undo2 size={16} />
          </button>
          <button className="icon-btn" onClick={editor.redo} disabled={!editor.canRedo} title="Redo (Ctrl Shift Z)" aria-label="Redo">
            <Redo2 size={16} />
          </button>
          <span className="divider" />
          <ToolButton icon={Scissors} label="Split" onClick={editor.split} disabled={!layout.items.length && !doc.audios.length} title="Split at playhead (S)" />
          <ToolButton icon={Copy} label="Duplicate" onClick={editor.duplicateSelected} disabled={!selected || selected.type === 'transition'} title="Duplicate (Ctrl D)" />
          <ToolButton icon={Trash2} label="Delete" onClick={editor.deleteSelected} disabled={!selected} title="Delete (Del)" />
        </div>
        <div className="tool-group">
          <ToolButton icon={Magnet} onClick={() => setSnap((s) => !s)} active={snap} title={snap ? 'Snapping on' : 'Snapping off'} />
          <span className="divider" />
          <button className="icon-btn" onClick={() => zoom(1 / 1.3)} aria-label="Zoom out">
            <ZoomOut size={16} />
          </button>
          <input
            className="zoom"
            type="range"
            min={Math.log(6)}
            max={Math.log(300)}
            step="0.01"
            value={Math.log(pps)}
            style={{ '--pct': `${((Math.log(pps) - Math.log(6)) / (Math.log(300) - Math.log(6))) * 100}%` }}
            onChange={(e) => setPps(Math.exp(Number(e.target.value)))}
            aria-label="Zoom"
          />
          <button className="icon-btn" onClick={() => zoom(1.3)} aria-label="Zoom in">
            <ZoomIn size={16} />
          </button>
          <button className="icon-btn" onClick={fit} title="Fit timeline" aria-label="Fit timeline">
            <Maximize2 size={15} />
          </button>
        </div>
      </div>

      <div className="tl-body">
        <div className="tl-heads">
          <div className="tl-head ruler-space" />
          <div className="tl-head text" style={{ height: textH }}>
            <Type size={14} />
          </div>
          <div className="tl-head video" style={{ height: VIDEO_H + 14 }}>
            <Film size={14} />
          </div>
          <div className="tl-head audio" style={{ height: audioH }}>
            <Music size={14} />
          </div>
        </div>

        <div className="tl-scroll" ref={scrollRef}>
          <div className="tl-content" ref={contentRef} style={{ width }}>
            <div onPointerDown={scrub}>
              <Ruler pps={pps} duration={duration} />
            </div>

            <div className="tl-track text-track" style={{ height: textH }} onPointerDown={onTrackDown}>
              {doc.texts.map((t) => (
                <TextItem
                  key={t.id}
                  text={t}
                  lane={textLanes.laneOf[t.id]}
                  pps={pps}
                  selected={isSel('text', t.id)}
                  editor={editor}
                  snapPoints={playheadPoints()}
                />
              ))}
              {!doc.texts.length && <span className="track-hint">Text layers appear here</span>}
            </div>

            <div
              className={`tl-track video-track ${dropTrack === 'video' ? 'drop' : ''}`}
              style={{ height: VIDEO_H + 14 }}
              onPointerDown={onTrackDown}
              {...dropProps('video', ['video', 'image'])}
            >
              {doc.clips.length ? (
                <>
                  <Reorder.Group as="div" axis="x" values={doc.clips} onReorder={onReorder} className="clip-row">
                    {layout.items.map((it) => (
                      <VideoClip
                        key={it.clip.id}
                        item={it}
                        media={mediaById[it.clip.mediaId]}
                        pps={pps}
                        selected={isSel('clip', it.clip.id)}
                        editor={editor}
                        onReorderStart={() => (reorderPending.current = true)}
                      />
                    ))}
                  </Reorder.Group>
                  {layout.items.slice(1).map((it) => (
                    <TransitionMarker
                      key={`t-${it.clip.id}`}
                      clip={it.clip}
                      left={it.offset * pps}
                      selected={isSel('transition', it.clip.id)}
                      editor={editor}
                    />
                  ))}
                </>
              ) : (
                <span className="track-hint big">
                  <Plus size={14} /> Drag videos or photos here, or press + on a card in Media
                </span>
              )}
            </div>

            <div
              className={`tl-track audio-track ${dropTrack === 'audio' ? 'drop' : ''}`}
              style={{ height: audioH }}
              onPointerDown={onTrackDown}
              {...dropProps('audio', ['audio'])}
            >
              {doc.audios.map((a) => (
                <AudioItem
                  key={a.id}
                  audio={a}
                  media={mediaById[a.mediaId]}
                  lane={audioLanes.laneOf[a.id]}
                  pps={pps}
                  selected={isSel('audio', a.id)}
                  editor={editor}
                  snapPoints={playheadPoints()}
                />
              ))}
              {!doc.audios.length && <span className="track-hint">Drag music or a voiceover here</span>}
            </div>

            <Playhead pps={pps} scrollRef={scrollRef} onScrubStart={scrub} />
          </div>
        </div>
      </div>
    </section>
  )
}

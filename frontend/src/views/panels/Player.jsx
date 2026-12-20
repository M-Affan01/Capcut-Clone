import { Camera, ChevronFirst, ChevronLast, Clapperboard, Maximize, Pause, Play } from 'lucide-react'
import { useRef, useState } from 'react'
import { fadeGain } from '../../controllers/usePlayerController'
import { effectiveFades, indexAt } from '../../models/editorModel'
import { timeStore, usePlaying, useTime } from '../../models/playbackModel'
import { KEN_BURNS, filterCss, fontById, ratioValue } from '../../utils/constants'
import { formatTime } from '../../utils/format'

/** Size of the media rectangle as fractions of the canvas (contain = fit, cover = fill). */
function fitRect(mediaAR, canvasAR, mode) {
  const r = mediaAR / canvasAR
  if (mode === 'fill') return r > 1 ? { w: r, h: 1 } : { w: 1, h: 1 / r }
  return r > 1 ? { w: 1, h: 1 / r } : { w: r, h: 1 }
}

const hexA = (hex, a) => {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`
}

/** The picture: current clip with its transform, colour, motion and fades. Re-renders with the playhead. */
function MediaLayer({ engine, doc, mediaById }) {
  const t = useTime()
  const { items, videoRef, imageRef } = engine
  const i = indexAt(items, t)
  const item = items[i]
  const clip = item?.clip
  const m = clip && mediaById[clip.mediaId]
  const canvasAR = ratioValue(doc.canvas.ratio)

  let style = {}
  let box = { w: 1, h: 1 }
  let inner = { width: '100cqw', height: '100cqh' }
  let fade = null
  let bgThumb = null

  if (clip) {
    const local = Math.min(Math.max(0, t - item.offset), item.dur)
    const turned = clip.rotate === 90 || clip.rotate === 270
    const ar = (m?.width && m?.height ? m.width / m.height : 16 / 9) ** (turned ? -1 : 1)
    const rect = fitRect(ar, canvasAR, doc.canvas.fit)
    box = doc.canvas.fit === 'fill' ? { w: 1, h: 1 } : rect
    // Unrotated size of the element; rotation then makes it fill `rect`
    inner = turned
      ? { width: `${rect.h * 100}cqh`, height: `${rect.w * 100}cqw` }
      : { width: `${rect.w * 100}cqw`, height: `${rect.h * 100}cqh` }

    const p = local / item.dur
    const kb = clip.motion === 'zoom_in' ? 1 + KEN_BURNS * p : clip.motion === 'zoom_out' ? 1 + KEN_BURNS * (1 - p) : 1
    const s = clip.zoom * kb
    style = {
      transform: `translate(-50%, -50%) rotate(${clip.rotate}deg) scale(${clip.flipH ? -s : s}, ${clip.flipV ? -s : s})`,
      filter: `${filterCss(doc.filter)} brightness(${1 + clip.brightness}) contrast(${clip.contrast}) saturate(${clip.saturation})`,
    }

    const f = effectiveFades(doc.clips, i)
    const gIn = f.fadeIn > 0 ? Math.min(1, local / f.fadeIn) : 1
    const gOut = f.fadeOut > 0 ? Math.min(1, (item.dur - local) / f.fadeOut) : 1
    if (gIn < 1) fade = { color: f.colorIn, opacity: 1 - gIn }
    else if (gOut < 1) fade = { color: f.colorOut, opacity: 1 - gOut }

    if (doc.canvas.fit === 'fit' && doc.canvas.background === 'blur' && m?.thumbs?.length) {
      const srcT = clip.kind === 'image' ? 0 : clip.start + local * clip.speed
      bgThumb = m.thumbs[Math.min(m.thumbs.length - 1, Math.floor((srcT / (m.duration || 1)) * m.thumbs.length))]
    }
  }

  const isImage = clip?.kind === 'image'
  return (
    <>
      {bgThumb && <img className="bg-blur" src={bgThumb} alt="" />}
      <div className="media-box" style={{ width: `${box.w * 100}cqw`, height: `${box.h * 100}cqh` }}>
        <video
          ref={videoRef}
          className="media-el"
          crossOrigin="anonymous"
          playsInline
          style={{ ...inner, ...style, display: !clip || isImage ? 'none' : 'block' }}
        />
        {isImage && <img ref={imageRef} className="media-el" src={m?.url} crossOrigin="anonymous" alt="" style={{ ...inner, ...style }} />}
      </div>
      {fade && <div className="fade-layer" style={{ background: fade.color, opacity: fade.opacity }} />}
    </>
  )
}

/** Text layers. The selected one can be dragged on the canvas; it snaps to the centre lines. */
function TextLayer({ editor, canvasRef }) {
  const t = useTime()
  const { doc, selected } = editor
  const [guides, setGuides] = useState({ x: false, y: false })

  const startDrag = (e, item) => {
    e.stopPropagation()
    editor.select({ type: 'text', id: item.id })
    const rect = canvasRef.current.getBoundingClientRect()
    const dx = e.clientX - (rect.left + item.x * rect.width)
    const dy = e.clientY - (rect.top + item.y * rect.height)
    let recorded = false
    const move = (ev) => {
      if (!recorded) {
        editor.dispatch({ type: 'checkpoint' })
        recorded = true
      }
      let x = (ev.clientX - dx - rect.left) / rect.width
      let y = (ev.clientY - dy - rect.top) / rect.height
      const snapX = Math.abs(x - 0.5) < 0.015
      const snapY = Math.abs(y - 0.5) < 0.015
      if (snapX) x = 0.5
      if (snapY) y = 0.5
      setGuides({ x: snapX, y: snapY })
      const clamp = (v) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000
      editor.dispatch({ type: 'updateText', id: item.id, patch: { x: clamp(x), y: clamp(y) }, silent: true })
    }
    const up = () => {
      setGuides({ x: false, y: false })
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  return (
    <>
      {guides.x && <span className="guide guide-v" />}
      {guides.y && <span className="guide guide-h" />}
      {doc.texts
        .filter((x) => x.text.trim() && t >= x.start && t < x.end)
        .map((x) => {
          const font = fontById(x.font)
          const isSel = selected?.type === 'text' && selected.id === x.id
          return (
            <div
              key={x.id}
              className={`overlay-text ${isSel ? 'selected' : ''}`}
              onPointerDown={(e) => startDrag(e, x)}
              style={{
                left: `${x.x * 100}%`,
                top: `${x.y * 100}%`,
                opacity: fadeGain(t - x.start, x.end - x.start, x.fadeIn, x.fadeOut),
                fontFamily: font.family,
                fontWeight: font.weight,
                fontSize: `${x.size}cqh`,
                color: x.color,
                WebkitTextStroke: x.stroke > 0 ? `${(x.size * x.stroke) / 50}cqh ${x.strokeColor}` : undefined,
                textShadow: x.shadow ? '0.06em 0.06em 0 rgba(0,0,0,.6)' : undefined,
                background: x.box ? hexA(x.boxColor, x.boxOpacity) : undefined,
                padding: x.box ? '0.35em' : undefined,
              }}
            >
              {x.text}
            </div>
          )
        })}
    </>
  )
}

function TimeReadout({ total }) {
  const t = useTime()
  return (
    <span className="timecode">
      <b>{formatTime(t, true)}</b>
      <span>/ {formatTime(total, true)}</span>
    </span>
  )
}

function Scrubber({ engine }) {
  const t = useTime()
  const pct = engine.total ? (t / engine.total) * 100 : 0
  const seekFrom = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    engine.seek(((e.clientX - r.left) / r.width) * engine.total)
  }
  return (
    <div
      className="mini-scrub"
      onPointerDown={(e) => {
        engine.pause()
        seekFrom(e)
        const el = e.currentTarget
        el.setPointerCapture(e.pointerId)
        el.onpointermove = (ev) => ev.buttons && seekFrom(ev)
      }}
    >
      <span style={{ width: `${pct}%` }} />
    </div>
  )
}

export default function Player({ engine, editor, onImport, projectName }) {
  const playing = usePlaying()
  const { doc, mediaById } = editor
  const canvasRef = useRef(null)
  const stageRef = useRef(null)
  const empty = engine.items.length === 0

  const snapshot = () => {
    const it = engine.items[indexAt(engine.items, timeStore.get().time)]
    const c = it?.clip
    const css = c ? `${filterCss(doc.filter)} brightness(${1 + c.brightness}) contrast(${c.contrast}) saturate(${c.saturation})` : ''
    try {
      engine.snapshot(css, `${projectName} frame ${formatTime(timeStore.get().time).replace(':', '-')}`)
    } catch {
      /* nothing loaded yet */
    }
  }

  const bg = doc.canvas.background === 'color' ? doc.canvas.backgroundColor : '#000'

  return (
    <section className="player" aria-label="Preview">
      <div className="stage" ref={stageRef}>
        <div className="stage-glow" aria-hidden />
        <div
          ref={canvasRef}
          className="canvas"
          style={{ '--ar': ratioValue(doc.canvas.ratio), background: bg }}
          onPointerDown={(e) => e.target === e.currentTarget && editor.select(null)}
          onDoubleClick={() => engine.toggle()}
        >
          {!empty && <MediaLayer engine={engine} doc={doc} mediaById={mediaById} />}
          {empty && <video ref={engine.videoRef} hidden />}
          {!empty && <TextLayer editor={editor} canvasRef={canvasRef} />}
          {empty && (
            <div className="canvas-empty">
              <span className="empty-icon">
                <Clapperboard size={26} />
              </span>
              <p>Start your story</p>
              <p className="muted small">Import videos, photos or music, then drop them on the timeline.</p>
              <button className="btn-primary shimmer" onClick={onImport}>
                Import media
              </button>
            </div>
          )}
        </div>
      </div>

      <Scrubber engine={engine} />
      <div className="transport">
        <TimeReadout total={engine.total} />
        <div className="transport-buttons">
          <button className="icon-btn" onClick={() => engine.jump(-1)} disabled={empty} title="Previous cut" aria-label="Previous cut">
            <ChevronFirst size={17} />
          </button>
          <button className="play-btn" onClick={engine.toggle} disabled={empty} aria-label={playing ? 'Pause' : 'Play'}>
            {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
          </button>
          <button className="icon-btn" onClick={() => engine.jump(1)} disabled={empty} title="Next cut" aria-label="Next cut">
            <ChevronLast size={17} />
          </button>
        </div>
        <div className="transport-right">
          <button className="icon-btn" onClick={snapshot} disabled={empty} title="Save frame as PNG" aria-label="Save frame as PNG">
            <Camera size={16} />
          </button>
          <button
            className="icon-btn"
            onClick={() => (document.fullscreenElement ? document.exitFullscreen() : stageRef.current.requestFullscreen())}
            title="Full screen"
            aria-label="Full screen"
          >
            <Maximize size={15} />
          </button>
        </div>
      </div>
    </section>
  )
}

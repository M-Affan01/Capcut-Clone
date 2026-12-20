import { effectiveFades } from '../models/editorModel'
import { postJson, request, uploadFile } from './apiService'

// One function per backend endpoint. Controllers call these; views never call fetch directly.

export const checkHealth = () => request('/health')

/** Videos and photos. Response: { filename, url, kind } */
export const uploadMedia = (file, onProgress) => uploadFile('media', file, onProgress)

export const uploadAudio = (file, onProgress) => uploadFile('audio', file, onProgress)

export const analyzeVideo = (filename) => request(`/analyze/${encodeURIComponent(filename)}`)

export const runHealthCheck = (filename, platform) =>
  request(`/health-check/${encodeURIComponent(filename)}${platform ? `?platform=${encodeURIComponent(platform)}` : ''}`)

/** Turns the editor document into the /export-project body (camelCase -> snake_case, transitions -> fades). */
export function exportProject(doc, mediaById, settings) {
  const clips = doc.clips.map((c, i) => {
    const f = effectiveFades(doc.clips, i)
    return {
      filename: mediaById[c.mediaId].filename,
      kind: c.kind,
      start: c.start,
      end: c.end,
      speed: c.speed,
      volume: c.volume,
      muted: c.muted,
      fade_in: f.fadeIn,
      fade_out: f.fadeOut,
      fade_color: f.colorIn,
      fade_out_color: f.colorOut,
      brightness: c.brightness,
      contrast: c.contrast,
      saturation: c.saturation,
      rotate: c.rotate,
      flip_h: c.flipH,
      flip_v: c.flipV,
      zoom: c.zoom,
      motion: c.motion,
    }
  })

  const texts = doc.texts
    .filter((t) => t.text.trim())
    .map((t) => ({
      text: t.text,
      start: t.start,
      end: t.end,
      x: t.x,
      y: t.y,
      font: t.font,
      size: t.size,
      color: t.color,
      stroke: t.stroke,
      stroke_color: t.strokeColor,
      box: t.box,
      box_color: t.boxColor,
      box_opacity: t.boxOpacity,
      shadow: t.shadow,
      fade_in: t.fadeIn,
      fade_out: t.fadeOut,
    }))

  const audios = doc.audios.map((a) => ({
    filename: a.filename,
    start: a.start,
    offset: a.offset,
    duration: a.duration,
    volume: a.volume,
    fade_in: a.fadeIn,
    fade_out: a.fadeOut,
    loop: a.loop,
  }))

  return postJson('/export-project', {
    clips,
    texts,
    audios,
    filter_name: doc.filter,
    canvas: {
      ratio: doc.canvas.ratio,
      fit: doc.canvas.fit,
      background: doc.canvas.background,
      background_color: doc.canvas.backgroundColor,
    },
    quality: settings.resolution,
    fps: settings.fps,
    compression: settings.compression,
  })
}

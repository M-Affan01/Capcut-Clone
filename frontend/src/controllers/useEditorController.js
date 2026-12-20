import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react'
import {
  MIN_LEN,
  initialState,
  layoutClips,
  newClip,
  newText,
  reducer,
  uid,
} from '../models/editorModel'
import { timeStore } from '../models/playbackModel'
import { fileUrl } from '../services/apiService'
import { audioPeaks, probeImage, probeVideo } from '../services/mediaService'
import { analyzeVideo, uploadAudio, uploadMedia } from '../services/videoService'
import { AUDIO_EXT, IMAGE_DEFAULT_LENGTH, IMAGE_EXT, TEXT_DEFAULT_LENGTH, VIDEO_EXT } from '../utils/constants'
import { extOf, round2 } from '../utils/format'
import { loadProject } from './useAutosave'
import { useToast } from './useToast'

const kindOf = (name) => {
  const ext = extOf(name)
  if (VIDEO_EXT.includes(ext)) return 'video'
  if (IMAGE_EXT.includes(ext)) return 'image'
  if (AUDIO_EXT.includes(ext)) return 'audio'
  return null
}

/** Reads thumbnails / waveform for a media item and stores them on it. */
async function describe(m, source) {
  if (m.kind === 'video') return probeVideo(m.url)
  if (m.kind === 'image') return { ...(await probeImage(m.url)), duration: IMAGE_DEFAULT_LENGTH }
  return audioPeaks(source ?? m.url)
}

/** All editing actions. Views call these; only this controller dispatches to the editor model. */
export function useEditorController() {
  const [state, dispatch] = useReducer(reducer, initialState)
  const toast = useToast()
  const stateRef = useRef(state)
  useEffect(() => {
    stateRef.current = state
  }, [state])

  const { doc, media, selected } = state
  const layout = useMemo(() => layoutClips(doc.clips), [doc.clips])
  const mediaById = useMemo(() => Object.fromEntries(media.map((m) => [m.id, m])), [media])

  const updateMedia = useCallback((id, patch) => dispatch({ type: 'updateMedia', id, patch }), [])

  // ---------- restore the autosaved project ----------
  useEffect(() => {
    const saved = loadProject()
    if (!saved?.doc) return
    const restored = saved.media.map((m) => ({ ...m, url: fileUrl(`/uploads/${m.filename}`), status: 'ready', thumbs: [] }))
    dispatch({ type: 'restore', doc: saved.doc, media: restored })
    restored.forEach((m) =>
      describe(m)
        .then((info) => updateMedia(m.id, { thumbs: info.thumbs, peaks: info.peaks }))
        .catch(() => updateMedia(m.id, m.kind === 'video' ? { noPreview: true } : {})),
    )
  }, [updateMedia])

  // ---------- importing ----------
  const importFile = useCallback(
    async (file) => {
      const kind = kindOf(file.name)
      const id = uid()
      const url = URL.createObjectURL(file)
      const m = { id, kind, label: file.name, url, status: 'uploading', progress: 0, duration: 0, thumbs: [] }
      dispatch({ type: 'addMedia', media: m })

      const info = describe(m, file)
        .then((x) => {
          updateMedia(id, x)
          return x
        })
        .catch(() => null)

      let lastStep = 0
      const onProgress = (p) => {
        const step = Math.floor(p * 20)
        if (step !== lastStep) {
          lastStep = step
          updateMedia(id, { progress: p })
        }
      }
      try {
        const data = await (kind === 'audio' ? uploadAudio(file, onProgress) : uploadMedia(file, onProgress))
        updateMedia(id, { filename: data.filename, status: 'ready', progress: 1 })
        if (!(await info)) {
          if (kind !== 'video') throw new Error('This file could not be read')
          // The browser cannot decode this video (some MKV/AVI): ask the backend for its length.
          const meta = await analyzeVideo(data.filename)
          updateMedia(id, { duration: meta.duration, width: meta.width, height: meta.height, noPreview: true })
          toast(`${file.name}: no in-browser preview for this format, but it will export fine.`, 'info')
        }
      } catch (e) {
        updateMedia(id, { status: 'error', error: e.message })
        toast(`${file.name}: ${e.message}`, 'error')
      }
    },
    [toast, updateMedia],
  )

  const importFiles = useCallback(
    (files) => {
      const ok = files.filter((f) => kindOf(f.name))
      if (ok.length < files.length) toast('Some files were skipped: use video, photo or audio files.', 'error')
      ok.forEach(importFile)
    },
    [importFile, toast],
  )

  const removeMedia = useCallback((m) => {
    const { doc } = stateRef.current
    const used = doc.clips.some((c) => c.mediaId === m.id) || doc.audios.some((a) => a.filename === m.filename)
    if (used && !window.confirm(`Remove "${m.label}"? It will also be removed from the timeline.`)) return
    if (m.url.startsWith('blob:')) URL.revokeObjectURL(m.url)
    dispatch({ type: 'removeMedia', id: m.id })
  }, [])

  // ---------- adding to the timeline ----------
  const select = useCallback((sel) => dispatch({ type: 'select', selected: sel }), [])

  const addAudio = useCallback(
    (m, at) => {
      if (!m?.duration || m.status !== 'ready') return toast('Wait for the upload to finish.', 'info')
      const start = round2(at ?? timeStore.get().time)
      const audio = {
        id: uid(),
        filename: m.filename,
        mediaId: m.id,
        label: m.label,
        start,
        offset: 0,
        duration: round2(m.duration),
        sourceDuration: m.duration,
        volume: 1,
        fadeIn: 0,
        fadeOut: 0,
        loop: false,
      }
      dispatch({ type: 'addAudio', audio })
      select({ type: 'audio', id: audio.id })
    },
    [select, toast],
  )

  const addMedia = useCallback(
    (m, opts = {}) => {
      if (!m?.duration) return
      if (m.kind === 'audio') return addAudio(m, opts.at)
      const clip = newClip(m)
      dispatch({ type: 'addClip', clip, index: opts.index })
      select({ type: 'clip', id: clip.id })
    },
    [addAudio, select],
  )

  const addText = useCallback(
    (preset) => {
      const total = layout.total
      let start = timeStore.get().time
      if (total > 0 && start > total - TEXT_DEFAULT_LENGTH) start = Math.max(0, total - TEXT_DEFAULT_LENGTH)
      const text = newText(preset.sample, round2(start), round2(start + TEXT_DEFAULT_LENGTH), preset.style)
      dispatch({ type: 'addText', text })
      select({ type: 'text', id: text.id })
    },
    [layout.total, select],
  )

  // ---------- editing ----------
  const split = useCallback(() => {
    const t = timeStore.get().time
    const { selected: sel, doc } = stateRef.current
    if (sel?.type === 'text') {
      const x = doc.texts.find((y) => y.id === sel.id)
      if (x && t > x.start + MIN_LEN && t < x.end - MIN_LEN) return dispatch({ type: 'splitText', id: x.id, at: round2(t) })
    }
    if (sel?.type === 'audio') {
      const x = doc.audios.find((y) => y.id === sel.id)
      if (x && t > x.start + MIN_LEN && t < x.start + x.duration - MIN_LEN) {
        return dispatch({ type: 'splitAudio', id: x.id, at: round2(t) })
      }
    }
    const item = layout.items.find((it) => t > it.offset + MIN_LEN && t < it.offset + it.dur - MIN_LEN)
    if (!item) return toast('Move the playhead inside a clip to split it.', 'info')
    const scale = item.clip.kind === 'image' ? 1 : item.clip.speed
    dispatch({ type: 'splitClip', id: item.clip.id, at: round2(item.clip.start + (t - item.offset) * scale) })
  }, [layout.items, toast])

  const duplicateSelected = useCallback(() => {
    const sel = stateRef.current.selected
    const type = { clip: 'duplicateClip', text: 'duplicateText', audio: 'duplicateAudio' }[sel?.type]
    if (type) dispatch({ type, id: sel.id })
  }, [])

  const deleteSelected = useCallback(() => {
    const sel = stateRef.current.selected
    if (!sel) return
    if (sel.type === 'transition') {
      dispatch({ type: 'setTransition', id: sel.id, transition: { type: 'none', duration: 0.6 } })
    } else {
      const type = { clip: 'removeClip', text: 'removeText', audio: 'removeAudio' }[sel.type]
      dispatch({ type, id: sel.id })
    }
    select(null)
  }, [select])

  /** Applies a transition to the cut before clip `id`, or to every cut when `all` is true. */
  const setTransition = useCallback((id, transition, all = false) => {
    dispatch({ type: 'setTransition', id, transition, all })
  }, [])

  // ---------- derived ----------
  const selectedItem = useMemo(() => {
    if (!selected) return null
    if (selected.type === 'clip' || selected.type === 'transition') return doc.clips.find((c) => c.id === selected.id) ?? null
    if (selected.type === 'text') return doc.texts.find((t) => t.id === selected.id) ?? null
    return doc.audios.find((a) => a.id === selected.id) ?? null
  }, [selected, doc])

  const usedMedia = [
    ...doc.clips.map((c) => mediaById[c.mediaId]),
    ...doc.audios.map((a) => mediaById[a.mediaId] ?? { status: a.filename ? 'ready' : 'error' }),
  ]
  const exportBlocker = !doc.clips.length
    ? 'Add at least one clip to the timeline'
    : usedMedia.some((m) => m?.status === 'uploading')
      ? 'Wait for uploads to finish'
      : usedMedia.some((m) => !m || m.status === 'error')
        ? 'An item on the timeline failed to upload'
        : null

  const textEnd = doc.texts.reduce((m, t) => Math.max(m, t.end), 0)
  const audioEnd = doc.audios.reduce((m, a) => Math.max(m, a.start + a.duration), 0)

  return {
    state,
    doc,
    media,
    mediaById,
    layout,
    contentEnd: Math.max(layout.total, textEnd, audioEnd),
    selected,
    selectedItem,
    dispatch,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    exportBlocker,
    importFiles,
    removeMedia,
    addMedia,
    addText,
    select,
    split,
    duplicateSelected,
    deleteSelected,
    setTransition,
    undo: () => dispatch({ type: 'undo' }),
    redo: () => dispatch({ type: 'redo' }),
  }
}

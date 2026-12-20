import { CLIP_DEFAULTS, TEXT_DEFAULTS } from '../utils/constants'

export const uid = () => Math.random().toString(36).slice(2, 10)

export const MIN_LEN = 0.2

export const emptyDoc = () => ({
  clips: [], // video + photo clips, played in order on the main track
  texts: [], // text layers placed freely in time
  audios: [], // music, sound effects and voiceover placed freely in time
  filter: 'none',
  canvas: { ratio: '16:9', fit: 'fit', background: 'black', backgroundColor: '#101014' },
})

export const initialState = {
  media: [], // library: { id, kind: video|image|audio, label, url, filename, status, duration, thumbs, peaks }
  doc: emptyDoc(),
  past: [],
  future: [],
  selected: null, // { type: 'clip' | 'text' | 'audio' | 'transition', id }
}

/** Seconds a clip takes on the timeline (speed changes it; photos ignore speed). */
export const clipDuration = (c) => (c.kind === 'image' ? c.end - c.start : (c.end - c.start) / c.speed)

export const newClip = (media) => ({
  ...CLIP_DEFAULTS,
  id: uid(),
  mediaId: media.id,
  kind: media.kind,
  start: 0,
  end: Math.round(media.duration * 100) / 100,
})

export const newText = (text, start, end, style = {}) => ({ ...TEXT_DEFAULTS, ...style, id: uid(), text, start, end })

const patchById = (list, id, patch) => list.map((x) => (x.id === id ? { ...x, ...patch } : x))

function splitAt(list, id, at, make) {
  const i = list.findIndex((x) => x.id === id)
  if (i === -1) return null
  const parts = make(list[i])
  if (!parts) return null
  const next = [...list]
  next.splice(i, 1, ...parts)
  return next
}

function duplicateAfter(list, id, patch = () => ({})) {
  const i = list.findIndex((x) => x.id === id)
  if (i === -1) return list
  const next = [...list]
  next.splice(i + 1, 0, { ...list[i], ...patch(list[i]), id: uid() })
  return next
}

function docReducer(doc, a) {
  switch (a.type) {
    // ---- clips ----
    case 'addClip': {
      const clips = [...doc.clips]
      clips.splice(a.index ?? clips.length, 0, a.clip)
      return { ...doc, clips }
    }
    case 'updateClip':
      return { ...doc, clips: patchById(doc.clips, a.id, a.patch) }
    case 'updateAllClips':
      return { ...doc, clips: doc.clips.map((c) => ({ ...c, ...a.patch })) }
    case 'reorderClips':
      return { ...doc, clips: a.clips }
    case 'removeClip':
      return { ...doc, clips: doc.clips.filter((c) => c.id !== a.id) }
    case 'duplicateClip':
      return { ...doc, clips: duplicateAfter(doc.clips, a.id, () => ({ transition: CLIP_DEFAULTS.transition })) }
    case 'splitClip': {
      // `at` is in source seconds
      const clips = splitAt(doc.clips, a.id, a.at, (c) => {
        const scale = c.kind === 'image' ? 1 : c.speed
        if ((a.at - c.start) / scale < MIN_LEN || (c.end - a.at) / scale < MIN_LEN) return null
        return [
          { ...c, end: a.at, fadeOut: 0 },
          { ...c, id: uid(), start: a.at, fadeIn: 0, transition: CLIP_DEFAULTS.transition },
        ]
      })
      return clips ? { ...doc, clips } : doc
    }
    case 'setTransition':
      return {
        ...doc,
        clips: a.all
          ? doc.clips.map((c, i) => (i === 0 ? c : { ...c, transition: a.transition }))
          : patchById(doc.clips, a.id, { transition: a.transition }),
      }

    // ---- texts ----
    case 'addText':
      return { ...doc, texts: [...doc.texts, a.text] }
    case 'updateText':
      return { ...doc, texts: patchById(doc.texts, a.id, a.patch) }
    case 'removeText':
      return { ...doc, texts: doc.texts.filter((t) => t.id !== a.id) }
    case 'duplicateText':
      return {
        ...doc,
        texts: duplicateAfter(doc.texts, a.id, (t) => ({ start: t.end, end: t.end + (t.end - t.start) })),
      }
    case 'splitText': {
      const texts = splitAt(doc.texts, a.id, a.at, (t) =>
        a.at - t.start < MIN_LEN || t.end - a.at < MIN_LEN ? null : [{ ...t, end: a.at }, { ...t, id: uid(), start: a.at }],
      )
      return texts ? { ...doc, texts } : doc
    }

    // ---- audio ----
    case 'addAudio':
      return { ...doc, audios: [...doc.audios, a.audio] }
    case 'updateAudio':
      return { ...doc, audios: patchById(doc.audios, a.id, a.patch) }
    case 'removeAudio':
      return { ...doc, audios: doc.audios.filter((x) => x.id !== a.id) }
    case 'duplicateAudio':
      return { ...doc, audios: duplicateAfter(doc.audios, a.id, (x) => ({ start: x.start + x.duration })) }
    case 'splitAudio': {
      // `at` is timeline seconds
      const audios = splitAt(doc.audios, a.id, a.at, (x) => {
        const cut = a.at - x.start
        if (cut < MIN_LEN || x.duration - cut < MIN_LEN) return null
        return [
          { ...x, duration: cut, fadeOut: 0 },
          { ...x, id: uid(), start: a.at, offset: x.offset + cut, duration: x.duration - cut, fadeIn: 0 },
        ]
      })
      return audios ? { ...doc, audios } : doc
    }

    // ---- project ----
    case 'setFilter':
      return { ...doc, filter: a.filter }
    case 'setCanvas':
      return { ...doc, canvas: { ...doc.canvas, ...a.patch } }
    default:
      return doc
  }
}

export function reducer(state, a) {
  switch (a.type) {
    case 'restore':
      return { ...initialState, media: a.media, doc: a.doc }
    case 'addMedia':
      return { ...state, media: [...state.media, a.media] }
    case 'updateMedia':
      return { ...state, media: patchById(state.media, a.id, a.patch) }
    case 'removeMedia': {
      // Timeline items using this media go too; history is cleared so undo can't bring back an item without its file.
      const m = state.media.find((x) => x.id === a.id)
      return {
        ...state,
        media: state.media.filter((x) => x.id !== a.id),
        doc: {
          ...state.doc,
          clips: state.doc.clips.filter((c) => c.mediaId !== a.id),
          audios: state.doc.audios.filter((x) => x.filename !== m?.filename),
        },
        past: [],
        future: [],
        selected: null,
      }
    }
    case 'select':
      return { ...state, selected: a.selected }
    case 'checkpoint':
      return { ...state, past: [...state.past.slice(-99), state.doc], future: [] }
    case 'undo':
      if (!state.past.length) return state
      return { ...state, doc: state.past.at(-1), past: state.past.slice(0, -1), future: [state.doc, ...state.future] }
    case 'redo':
      if (!state.future.length) return state
      return { ...state, doc: state.future[0], past: [...state.past, state.doc], future: state.future.slice(1) }
    default: {
      const doc = docReducer(state.doc, a)
      if (doc === state.doc) return state
      // `silent` updates (during a drag or while typing) skip history: one checkpoint was recorded when it began.
      if (a.silent) return { ...state, doc }
      return { ...state, doc, past: [...state.past.slice(-99), state.doc], future: [] }
    }
  }
}

export function layoutClips(clips) {
  let offset = 0
  const items = clips.map((clip) => {
    const dur = clipDuration(clip)
    const item = { clip, offset, dur }
    offset += dur
    return item
  })
  return { items, total: offset }
}

export function indexAt(items, t) {
  for (let i = 0; i < items.length; i++) if (t < items[i].offset + items[i].dur) return i
  return items.length - 1
}

/** Puts overlapping items (texts or audio) on separate lanes. */
export function assignLanes(list, startOf, endOf) {
  const lanes = []
  const laneOf = {}
  for (const x of [...list].sort((a, b) => startOf(a) - startOf(b))) {
    let i = lanes.findIndex((end) => end <= startOf(x) + 1e-3)
    if (i === -1) i = lanes.push(0) - 1
    lanes[i] = endOf(x)
    laneOf[x.id] = i
  }
  return { laneOf, count: Math.max(1, lanes.length) }
}

/** Fade-in / fade-out actually used for a clip, including the transitions on both sides. */
export function effectiveFades(clips, i) {
  const c = clips[i]
  const next = clips[i + 1]
  const tin = i > 0 && c.transition?.type !== 'none' ? c.transition : null
  const tout = next && next.transition?.type !== 'none' ? next.transition : null
  return {
    fadeIn: Math.max(c.fadeIn, tin ? tin.duration / 2 : 0),
    fadeOut: Math.max(c.fadeOut, tout ? tout.duration / 2 : 0),
    colorIn: tin ? (tin.type === 'white' ? 'white' : 'black') : c.fadeColor,
    colorOut: tout ? (tout.type === 'white' ? 'white' : 'black') : c.fadeColor,
  }
}

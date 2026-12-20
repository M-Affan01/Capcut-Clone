import { useEffect, useState } from 'react'

const KEY = 'clipcraft:project:v2'

/** The saved project, or null. Media keeps only what can be rebuilt from the server copy. */
export function loadProject() {
  try {
    return JSON.parse(localStorage.getItem(KEY))
  } catch {
    return null
  }
}

export function clearProject() {
  localStorage.removeItem(KEY)
}

/** Saves the project to localStorage 800 ms after the last change. Returns the time of the last save. */
export function useAutosave(name, doc, media) {
  const [savedAt, setSavedAt] = useState(null)

  useEffect(() => {
    const id = setTimeout(() => {
      const keep = media
        .filter((m) => m.status === 'ready' && m.filename)
        .map(({ id, kind, label, filename, duration, width, height }) => ({ id, kind, label, filename, duration, width, height }))
      const ids = new Set(keep.map((m) => m.id))
      // Timeline items whose file isn't uploaded yet can't come back after a reload.
      const safeDoc = { ...doc, clips: doc.clips.filter((c) => ids.has(c.mediaId)) }
      try {
        localStorage.setItem(KEY, JSON.stringify({ name, doc: safeDoc, media: keep }))
      } catch {
        /* storage full or blocked: keep working without autosave */
      }
      setSavedAt(new Date())
    }, 800)
    return () => clearTimeout(id)
  }, [name, doc, media])

  return savedAt
}

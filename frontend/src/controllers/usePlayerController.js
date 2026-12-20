import { useCallback, useEffect, useMemo, useRef } from 'react'
import { effectiveFades, indexAt, layoutClips } from '../models/editorModel'
import { timeStore } from '../models/playbackModel'
import { fileUrl } from '../services/apiService'
import { once, saveFrame } from '../services/mediaService'

/** 0..1 gain for a fade-in at the start and a fade-out at the end. */
export function fadeGain(local, duration, fadeIn, fadeOut) {
  let g = 1
  if (fadeIn > 0) g = Math.min(g, local / fadeIn)
  if (fadeOut > 0) g = Math.min(g, (duration - local) / fadeOut)
  return Math.max(0, Math.min(1, g))
}

/**
 * Plays the timeline: one <video> for video clips, a clock for photos, and one Audio element per
 * audio item. Maps timeline time to (clip, source time) and hops to the next clip at each out point.
 */
export function usePlayerController({ clips, mediaById, audios }) {
  const videoRef = useRef(null)
  const imageRef = useRef(null)
  const audioEls = useRef(new Map())
  const tickRef = useRef(() => {})
  const ctl = useRef({ index: -1, raf: 0, token: 0, switching: false, imgLocal: 0, perf0: 0 })
  const live = useRef({ items: [], total: 0, clips: [], mediaById: {}, audios: [] })

  const layout = useMemo(() => layoutClips(clips), [clips])

  useEffect(() => {
    live.current = { ...layout, clips, mediaById, audios }
  }, [layout, clips, mediaById, audios])

  // One Audio element per audio item
  useEffect(() => {
    const map = audioEls.current
    const ids = new Set(audios.map((a) => a.id))
    for (const [id, el] of map) {
      if (!ids.has(id)) {
        el.pause()
        map.delete(id)
      }
    }
    for (const a of audios) {
      const url = mediaById[a.mediaId]?.url ?? fileUrl(`/uploads/${a.filename}`)
      const el = map.get(a.id)
      if (el?.dataset.src === url) continue
      el?.pause()
      const audio = new Audio(url)
      audio.preload = 'auto'
      audio.dataset.src = url
      map.set(a.id, audio)
    }
  }, [audios, mediaById])

  const syncAudios = useCallback((t, playing, hard = false) => {
    for (const a of live.current.audios) {
      const el = audioEls.current.get(a.id)
      if (!el) continue
      const local = t - a.start
      const srcDur = el.duration || a.sourceDuration || Infinity
      let src = a.offset + local
      if (a.loop && Number.isFinite(srcDur)) src %= srcDur
      const inside = local >= 0 && local < a.duration && (a.loop || src < srcDur)
      if (!inside) {
        if (!el.paused) el.pause()
        continue
      }
      el.volume = Math.min(1, a.volume * fadeGain(local, a.duration, a.fadeIn, a.fadeOut))
      if (playing) {
        if (el.paused) {
          el.currentTime = src
          el.play().catch(() => {})
        } else if (Math.abs(el.currentTime - src) > 0.3) el.currentTime = src
      } else {
        if (!el.paused) el.pause()
        if (hard) el.currentTime = src
      }
    }
  }, [])

  const localTime = (item) => {
    const c = ctl.current
    if (item.clip.kind === 'image') {
      return timeStore.get().playing ? c.imgLocal + (performance.now() - c.perf0) / 1000 : c.imgLocal
    }
    return (videoRef.current.currentTime - item.clip.start) / item.clip.speed
  }

  const load = useCallback(async (i, local) => {
    const v = videoRef.current
    const item = live.current.items[i]
    if (!v || !item) return false
    const token = ++ctl.current.token
    ctl.current.index = i
    if (item.clip.kind === 'image') {
      v.pause()
      ctl.current.imgLocal = Math.max(0, local)
      ctl.current.perf0 = performance.now()
      return true
    }
    const m = live.current.mediaById[item.clip.mediaId]
    if (!m) return false
    if (v.dataset.src !== m.url) {
      v.dataset.src = m.url
      v.src = m.url
      try {
        await once(v, 'loadedmetadata')
      } catch {
        return false
      }
    }
    if (token !== ctl.current.token) return false
    v.playbackRate = item.clip.speed
    v.currentTime = Math.min(item.clip.start + Math.max(0, local) * item.clip.speed, item.clip.end - 0.01)
    return true
  }, [])

  const pause = useCallback(() => {
    const c = ctl.current
    const item = live.current.items[c.index]
    if (item?.clip.kind === 'image' && timeStore.get().playing) c.imgLocal = localTime(item)
    cancelAnimationFrame(c.raf)
    videoRef.current?.pause()
    timeStore.set({ playing: false })
    syncAudios(timeStore.get().time, false)
  }, [syncAudios])

  const seek = useCallback(
    async (t) => {
      const { items, total } = live.current
      t = Math.min(Math.max(0, t), total)
      timeStore.set({ time: t })
      if (items.length) {
        const i = indexAt(items, t)
        await load(i, t - items[i].offset)
      }
      syncAudios(t, timeStore.get().playing, true)
    },
    [load, syncAudios],
  )

  const applyClipVolume = (i, item, local) => {
    const v = videoRef.current
    const c = item.clip
    if (c.kind !== 'video' || !v) return
    const f = effectiveFades(live.current.clips, i)
    v.muted = c.muted
    v.volume = Math.min(1, c.volume * fadeGain(local, item.dur, f.fadeIn, f.fadeOut))
  }

  const tick = useCallback(() => {
    const c = ctl.current
    const v = videoRef.current
    const { items, total } = live.current
    const item = items[c.index]
    if (!item || !v) return pause()
    if (!c.switching) {
      const local = localTime(item)
      const done = item.clip.kind === 'image' ? local >= item.dur : v.currentTime >= item.clip.end - 0.03 || v.ended
      if (done) {
        if (c.index + 1 < items.length) {
          c.switching = true
          const next = items[c.index + 1]
          load(c.index + 1, 0).then((ok) => {
            c.switching = false
            if (ok && timeStore.get().playing && next.clip.kind === 'video') v.play().catch(pause)
          })
        } else {
          pause()
          timeStore.set({ time: total })
          return
        }
      } else {
        const t = item.offset + Math.min(Math.max(0, local), item.dur)
        timeStore.set({ time: t })
        applyClipVolume(c.index, item, local)
        syncAudios(t, true)
      }
    }
    c.raf = requestAnimationFrame(() => tickRef.current())
  }, [load, pause, syncAudios])

  useEffect(() => {
    tickRef.current = tick
  }, [tick])

  const play = useCallback(async () => {
    const { items, total } = live.current
    if (!items.length) return
    let t = timeStore.get().time
    if (t >= total - 0.05) t = 0
    timeStore.set({ playing: true })
    await seek(t)
    if (!timeStore.get().playing) return
    const item = items[ctl.current.index]
    if (item?.clip.kind === 'video') {
      try {
        await videoRef.current.play()
      } catch {
        return pause()
      }
    } else {
      ctl.current.perf0 = performance.now()
    }
    cancelAnimationFrame(ctl.current.raf)
    ctl.current.raf = requestAnimationFrame(() => tickRef.current())
  }, [seek, pause])

  const toggle = useCallback(() => (timeStore.get().playing ? pause() : play()), [play, pause])

  /** Jump to the previous / next cut. */
  const jump = useCallback(
    (dir) => {
      const { items, total } = live.current
      const t = timeStore.get().time
      const cuts = [0, ...items.map((it) => it.offset + it.dur), total]
      const target = dir < 0 ? [...cuts].reverse().find((c) => c < t - 0.05) : cuts.find((c) => c > t + 0.05)
      seek(target ?? (dir < 0 ? 0 : total))
    },
    [seek],
  )

  const snapshot = useCallback((cssFilter, name) => {
    const item = live.current.items[ctl.current.index]
    const el = item?.clip.kind === 'image' ? imageRef.current : videoRef.current
    saveFrame(el, cssFilter, name)
  }, [])

  // Timeline edited: stop, then redraw the frame under the playhead.
  useEffect(() => {
    live.current = { ...live.current, ...layout, clips }
    pause()
    if (!layout.items.length) {
      const v = videoRef.current
      if (v) {
        v.removeAttribute('src')
        v.dataset.src = ''
        v.load()
      }
      timeStore.set({ time: 0 })
      return
    }
    seek(Math.min(timeStore.get().time, layout.total))
  }, [layout, clips, pause, seek])

  useEffect(() => {
    const els = audioEls.current
    const c = ctl.current
    return () => {
      cancelAnimationFrame(c.raf)
      els.forEach((el) => el.pause())
    }
  }, [])

  return { videoRef, imageRef, play, pause, toggle, seek, jump, snapshot, total: layout.total, items: layout.items }
}

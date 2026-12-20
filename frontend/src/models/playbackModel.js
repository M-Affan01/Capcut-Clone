import { useSyncExternalStore } from 'react'

// Playback time lives outside React state so only the few components that show it re-render each frame.
let state = { time: 0, playing: false }
const subs = new Set()

export const timeStore = {
  get: () => state,
  set(patch) {
    state = { ...state, ...patch }
    subs.forEach((fn) => fn())
  },
  subscribe(fn) {
    subs.add(fn)
    return () => subs.delete(fn)
  },
}

export const useTime = () => useSyncExternalStore(timeStore.subscribe, () => state.time)
export const usePlaying = () => useSyncExternalStore(timeStore.subscribe, () => state.playing)

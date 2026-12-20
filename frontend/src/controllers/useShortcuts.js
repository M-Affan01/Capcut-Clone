import { useEffect } from 'react'
import { timeStore } from '../models/playbackModel'

const FRAME = 1 / 30

export const SHORTCUTS = [
  ['Space', 'Play / pause'],
  ['S', 'Split at playhead'],
  ['Del', 'Delete selected'],
  ['Ctrl D', 'Duplicate selected'],
  ['↑ ↓', 'Previous / next cut'],
  ['← →', 'Step one frame'],
  ['Ctrl Z', 'Undo'],
  ['Ctrl Shift Z', 'Redo'],
]

export function useShortcuts(editor, player) {
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target.isContentEditable) return
      const mod = e.ctrlKey || e.metaKey
      const key = e.key.toLowerCase()

      if (mod && key === 'z') {
        e.preventDefault()
        return e.shiftKey ? editor.redo() : editor.undo()
      }
      if (mod && key === 'd') {
        e.preventDefault()
        return editor.duplicateSelected()
      }
      if (mod && key === 'y') {
        e.preventDefault()
        return editor.redo()
      }
      if (mod) return

      if (key === ' ') {
        e.preventDefault()
        player.toggle()
      } else if (key === 's') {
        editor.split()
      } else if (key === 'delete' || key === 'backspace') {
        editor.deleteSelected()
      } else if (key === 'arrowleft' || key === 'arrowright') {
        e.preventDefault()
        player.pause()
        player.seek(timeStore.get().time + (key === 'arrowleft' ? -FRAME : FRAME))
      } else if (key === 'arrowup' || key === 'arrowdown') {
        e.preventDefault()
        player.jump(key === 'arrowup' ? -1 : 1)
      } else if (key === 'escape') {
        editor.select(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editor, player])
}

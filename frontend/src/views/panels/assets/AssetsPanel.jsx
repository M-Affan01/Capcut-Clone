import { AnimatePresence, motion } from 'motion/react'
import { Clapperboard, Frame, Music, Sparkles, Spline, Type } from 'lucide-react'
import { useState } from 'react'
import AudioTab from './AudioTab'
import CanvasTab from './CanvasTab'
import FiltersTab from './FiltersTab'
import MediaTab from './MediaTab'
import TextTab from './TextTab'
import TransitionsTab from './TransitionsTab'

const TABS = [
  { id: 'media', label: 'Media', icon: Clapperboard, View: MediaTab },
  { id: 'audio', label: 'Audio', icon: Music, View: AudioTab },
  { id: 'text', label: 'Text', icon: Type, View: TextTab },
  { id: 'filters', label: 'Filters', icon: Sparkles, View: FiltersTab },
  { id: 'transitions', label: 'Transitions', icon: Spline, View: TransitionsTab },
  { id: 'canvas', label: 'Canvas', icon: Frame, View: CanvasTab },
]

export default function AssetsPanel({ editor, tab, onTab }) {
  const [own, setOwn] = useState('media')
  const active = tab ?? own
  const setTab = onTab ?? setOwn
  const { View } = TABS.find((t) => t.id === active)

  return (
    <aside className="left-panel">
      <nav className="rail" aria-label="Asset panels">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} className={active === id ? 'rail-btn active' : 'rail-btn'} onClick={() => setTab(id)}>
            {active === id && <motion.span layoutId="rail-pill" className="rail-pill" transition={{ duration: 0.25 }} />}
            <Icon size={18} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <div className="panel-body">
        <AnimatePresence mode="wait">
          <motion.div
            key={active}
            className="panel-scroll"
            initial={{ opacity: 0, x: -6, filter: 'blur(4px)' }}
            animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, x: 6 }}
            transition={{ duration: 0.2 }}
          >
            <View editor={editor} />
          </motion.div>
        </AnimatePresence>
      </div>
    </aside>
  )
}

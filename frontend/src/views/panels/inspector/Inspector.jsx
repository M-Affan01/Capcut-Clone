import { AnimatePresence, motion } from 'motion/react'
import { Copy, Keyboard, Trash2 } from 'lucide-react'
import { SHORTCUTS } from '../../../controllers/useShortcuts'
import { FILTERS, RATIOS } from '../../../utils/constants'
import { formatTime } from '../../../utils/format'
import { Section } from '../../components/Fields'
import AudioInspector from './AudioInspector'
import ClipInspector from './ClipInspector'
import TextInspector from './TextInspector'
import TransitionInspector from './TransitionInspector'

function ProjectInspector({ editor }) {
  const { doc, layout } = editor
  const facts = [
    ['Duration', formatTime(layout.total, true)],
    ['Canvas', `${doc.canvas.ratio} · ${RATIOS.find((r) => r.id === doc.canvas.ratio)?.hint}`],
    ['Clips', doc.clips.length],
    ['Text layers', doc.texts.length],
    ['Audio tracks', doc.audios.length],
    ['Filter', FILTERS.find((f) => f.id === doc.filter)?.label],
  ]
  return (
    <>
      <Section title="Project">
        <dl className="facts">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </Section>
      <Section title="Shortcuts" aside={<Keyboard size={14} className="faint" />}>
        <ul className="shortcuts">
          {SHORTCUTS.map(([k, d]) => (
            <li key={k}>
              <span>{d}</span>
              <span className="keys">
                {k.split(' ').map((p) => (
                  <kbd key={p}>{p}</kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </Section>
    </>
  )
}

const TITLES = { clip: 'Clip', text: 'Text', audio: 'Audio', transition: 'Transition' }

export default function Inspector({ editor }) {
  const { selected, selectedItem: item } = editor
  const type = item ? selected.type : 'project'
  const title = type === 'clip' && item.kind === 'image' ? 'Photo' : (TITLES[type] ?? 'Project')

  return (
    <aside className="inspector" aria-label="Inspector">
      <header className="insp-head">
        <h3>{title}</h3>
        {item && (
          <div className="tool-group">
            {type !== 'transition' && (
              <button className="icon-btn" onClick={editor.duplicateSelected} title="Duplicate (Ctrl D)" aria-label="Duplicate">
                <Copy size={15} />
              </button>
            )}
            <button className="icon-btn danger" onClick={editor.deleteSelected} title="Delete (Del)" aria-label="Delete">
              <Trash2 size={15} />
            </button>
          </div>
        )}
      </header>
      <AnimatePresence mode="wait">
        <motion.div
          key={item ? `${type}-${item.id}` : 'project'}
          className="insp-body"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          {type === 'clip' && <ClipInspector clip={item} editor={editor} />}
          {type === 'text' && <TextInspector text={item} editor={editor} />}
          {type === 'audio' && <AudioInspector audio={item} editor={editor} />}
          {type === 'transition' && <TransitionInspector clip={item} editor={editor} />}
          {type === 'project' && <ProjectInspector editor={editor} />}
        </motion.div>
      </AnimatePresence>
    </aside>
  )
}

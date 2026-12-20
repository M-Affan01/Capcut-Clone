import { AnimatePresence, motion } from 'motion/react'
import { CircleAlert, Clapperboard, Image, Plus, Trash2, Upload } from 'lucide-react'
import { useState } from 'react'
import { IMAGE_EXT, VIDEO_EXT } from '../../../utils/constants'
import { formatTime } from '../../../utils/format'
import DropZone from '../../components/DropZone'
import { spotlight } from '../../components/spotlight'

export const DRAG_TYPE = 'application/x-clipcraft-media'

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'video', label: 'Videos' },
  { id: 'image', label: 'Photos' },
]

function MediaCard({ m, onAdd, onRemove }) {
  const uploading = m.status === 'uploading'
  return (
    <motion.div
      layout
      className={`media-card spot ${m.status}`}
      initial={{ opacity: 0, y: 8, filter: 'blur(4px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      onDoubleClick={() => m.duration && onAdd(m)}
      title={`${m.label} — double-click or drag to the timeline`}
    >
      <div
        className="media-thumb"
        draggable={m.duration > 0}
        onDragStart={(e) => {
          e.dataTransfer.setData(DRAG_TYPE, m.id)
          e.dataTransfer.effectAllowed = 'copy'
        }}
      >
        {m.thumbs?.[0] ? (
          <img src={m.thumbs[0]} alt="" draggable={false} />
        ) : m.kind === 'image' ? (
          <Image size={22} className="faint" />
        ) : (
          <Clapperboard size={22} className="faint" />
        )}
        <span className="badge-kind">{m.kind === 'image' ? <Image size={11} /> : <Clapperboard size={11} />}</span>
        {m.kind === 'video' && m.duration > 0 && <span className="badge-time">{formatTime(m.duration)}</span>}
        {uploading && (
          <div className="upload-bar">
            <span style={{ transform: `scaleX(${m.progress ?? 0})` }} />
          </div>
        )}
        {m.status === 'error' && (
          <div className="media-error" title={m.error}>
            <CircleAlert size={16} /> Failed
          </div>
        )}
        <div className="media-actions">
          <button className="icon-btn sm solid" onClick={() => onRemove(m)} aria-label={`Remove ${m.label}`}>
            <Trash2 size={13} />
          </button>
          <button className="icon-btn sm brand" disabled={!m.duration} onClick={() => onAdd(m)} aria-label={`Add ${m.label} to timeline`}>
            <Plus size={15} />
          </button>
        </div>
      </div>
      <p className="media-name">{uploading ? `Uploading ${Math.round((m.progress ?? 0) * 100)}%` : m.label}</p>
    </motion.div>
  )
}

export default function MediaTab({ editor }) {
  const [filter, setFilter] = useState('all')
  const visual = editor.media.filter((m) => m.kind !== 'audio')
  const list = visual.filter((m) => filter === 'all' || m.kind === filter)

  return (
    <>
      <div className="panel-head">
        <h3>Media</h3>
        <span className="muted small">{visual.length} items</span>
      </div>
      <DropZone accept={[...VIDEO_EXT, ...IMAGE_EXT]} onFiles={editor.importFiles} className={visual.length ? 'compact' : ''}>
        <span className="drop-icon">
          <Upload size={visual.length ? 16 : 22} />
        </span>
        <div>
          <p className="drop-title">{visual.length ? 'Import more' : 'Import videos & photos'}</p>
          {!visual.length && <p className="muted small">Drag & drop or click · MP4, MOV, WEBM, JPG, PNG</p>}
        </div>
      </DropZone>
      {visual.length > 0 && (
        <div className="chips">
          {FILTERS.map((f) => (
            <button key={f.id} className={`chip ${filter === f.id ? 'active' : ''}`} onClick={() => setFilter(f.id)}>
              {f.label}
            </button>
          ))}
        </div>
      )}
      <div className="media-grid" onPointerMove={spotlight}>
        <AnimatePresence>
          {list.map((m) => (
            <MediaCard key={m.id} m={m} onAdd={editor.addMedia} onRemove={editor.removeMedia} />
          ))}
        </AnimatePresence>
      </div>
    </>
  )
}

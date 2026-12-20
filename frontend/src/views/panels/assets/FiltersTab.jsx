import { FILTERS } from '../../../utils/constants'
import { spotlight } from '../../components/spotlight'

export default function FiltersTab({ editor }) {
  const { doc, media, dispatch } = editor
  const withThumbs = media.find((m) => m.thumbs?.length && m.kind !== 'audio')
  const sample = withThumbs?.thumbs[Math.floor(withThumbs.thumbs.length / 2)]

  return (
    <>
      <div className="panel-head">
        <h3>Filters</h3>
        <span className="muted small">Whole video</span>
      </div>
      <div className="filter-grid" onPointerMove={spotlight}>
        {FILTERS.map((f) => (
          <button
            key={f.id}
            className={doc.filter === f.id ? 'filter-card spot active' : 'filter-card spot'}
            onClick={() => dispatch({ type: 'setFilter', filter: f.id })}
            aria-pressed={doc.filter === f.id}
          >
            <span className="filter-swatch" style={{ filter: f.css || 'none' }}>
              {sample ? <img src={sample} alt="" /> : <span className="swatch-fallback" />}
            </span>
            <span>{f.label}</span>
          </button>
        ))}
      </div>
      <p className="muted small note">Fine-tune brightness, contrast and saturation per clip in the Inspector → Adjust.</p>
    </>
  )
}

import { Plus } from 'lucide-react'
import { TEXT_DEFAULTS, TEXT_PRESETS, fontById } from '../../../utils/constants'
import { spotlight } from '../../components/spotlight'

/** Renders the preset in its own style so the card is a real preview. */
function PresetArt({ preset }) {
  const s = { ...TEXT_DEFAULTS, ...preset.style }
  const font = fontById(s.font)
  const px = s.size * 3.2
  return (
    <span className="preset-art">
      <span
        style={{
          fontFamily: font.family,
          fontWeight: font.weight,
          fontSize: px,
          color: s.color,
          WebkitTextStroke: s.stroke ? `${(px * s.stroke) / 50}px ${s.strokeColor}` : undefined,
          paintOrder: 'stroke fill',
          textShadow: s.shadow ? `0.06em 0.06em 0 rgba(0,0,0,.6)${s.color === '#3ad6c5' ? ', 0 0 14px #3ad6c5aa' : ''}` : undefined,
          background: s.box ? s.boxColor + Math.round(s.boxOpacity * 255).toString(16).padStart(2, '0') : undefined,
          padding: s.box ? '0.25em 0.4em' : undefined,
        }}
      >
        {preset.sample}
      </span>
    </span>
  )
}

export default function TextTab({ editor }) {
  return (
    <>
      <div className="panel-head">
        <h3>Text</h3>
        <span className="muted small">Adds at playhead · drag it on the preview</span>
      </div>
      <div className="preset-grid" onPointerMove={spotlight}>
        {TEXT_PRESETS.map((p) => (
          <button key={p.id} className="preset spot" onClick={() => editor.addText(p)}>
            <PresetArt preset={p} />
            <span className="preset-meta">
              {p.label}
              <Plus size={14} />
            </span>
          </button>
        ))}
      </div>
    </>
  )
}

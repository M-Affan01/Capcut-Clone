import { Maximize, Minimize } from 'lucide-react'
import { RATIOS } from '../../../utils/constants'
import { ColorField, Segmented } from '../../components/Fields'
import { spotlight } from '../../components/spotlight'

export default function CanvasTab({ editor }) {
  const { canvas } = editor.doc
  const set = (patch) => editor.dispatch({ type: 'setCanvas', patch })

  return (
    <>
      <div className="panel-head">
        <h3>Canvas</h3>
        <span className="muted small">Format & background</span>
      </div>

      <div className="ratio-grid" onPointerMove={spotlight}>
        {RATIOS.map((r) => {
          const w = r.value >= 1 ? 34 : 34 * r.value
          const h = r.value >= 1 ? 34 / r.value : 34
          return (
            <button key={r.id} className={`ratio-card spot ${canvas.ratio === r.id ? 'active' : ''}`} onClick={() => set({ ratio: r.id })}>
              <span className="ratio-shape" style={{ width: w, height: h }} />
              <b>{r.label}</b>
              <span className="muted">{r.hint}</span>
            </button>
          )
        })}
      </div>

      <div className="field">
        <span className="field-label">Fit</span>
        <Segmented
          id="fit"
          label="Fit"
          value={canvas.fit}
          onChange={(fit) => set({ fit })}
          options={[
            { value: 'fit', label: 'Fit', icon: <Minimize size={14} /> },
            { value: 'fill', label: 'Fill', icon: <Maximize size={14} /> },
          ]}
        />
      </div>

      {canvas.fit === 'fit' && (
        <>
          <div className="field">
            <span className="field-label">Background</span>
            <Segmented
              id="bg"
              label="Background"
              value={canvas.background}
              onChange={(background) => set({ background })}
              options={[
                { value: 'black', label: 'Black' },
                { value: 'blur', label: 'Blur' },
                { value: 'color', label: 'Colour' },
              ]}
            />
          </div>
          {canvas.background === 'color' && (
            <ColorField
              label="Background colour"
              value={canvas.backgroundColor}
              onStart={() => editor.dispatch({ type: 'checkpoint' })}
              onChange={(backgroundColor) => editor.dispatch({ type: 'setCanvas', patch: { backgroundColor }, silent: true })}
            />
          )}
        </>
      )}
    </>
  )
}

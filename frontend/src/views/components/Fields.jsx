import { motion } from 'motion/react'
import { useState } from 'react'
import { SWATCHES } from '../../utils/constants'

/** Seconds input that commits on blur / Enter, so typing doesn't create one undo step per key. */
export function SecondsField({ label, value, min = 0, max = Infinity, onCommit, disabled, suffix = 's' }) {
  const [draft, setDraft] = useState(null)
  const commit = () => {
    if (draft === null) return
    const n = Number(draft)
    if (Number.isFinite(n)) onCommit(Math.min(Math.max(n, min), max))
    setDraft(null)
  }
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <span className="input-wrap">
        <input
          type="number"
          step="0.1"
          disabled={disabled}
          value={draft ?? value.toFixed(2)}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
        <span className="suffix">{suffix}</span>
      </span>
    </label>
  )
}

/**
 * Range slider. `onStart` runs once per drag (record an undo checkpoint there);
 * `onChange` runs on every move. The track fill shows the current value.
 */
export function Slider({ label, value, min, max, step = 0.01, format = (v) => v, onStart, onChange, disabled }) {
  const pct = ((value - min) / (max - min)) * 100
  return (
    <label className={`slider ${disabled ? 'disabled' : ''}`}>
      <span className="slider-head">
        <span>{label}</span>
        <b className="mono">{format(value)}</b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        style={{ '--pct': `${pct}%` }}
        onPointerDown={onStart}
        onKeyDown={(e) => e.key.startsWith('Arrow') && onStart?.()}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  )
}

export function Toggle({ label, checked, onChange, hint }) {
  return (
    <label className="toggle">
      <span>
        {label}
        {hint && <small className="muted">{hint}</small>}
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-track" aria-hidden>
        <span className="toggle-thumb" />
      </span>
    </label>
  )
}

export function ColorField({ label, value, onChange, onStart }) {
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="swatches">
        {SWATCHES.map((c) => (
          <button
            key={c}
            className={`swatch ${value.toLowerCase() === c ? 'active' : ''}`}
            style={{ background: c }}
            onClick={() => {
              onStart?.()
              onChange(c)
            }}
            aria-label={`Colour ${c}`}
          />
        ))}
        <label className="swatch custom" title="Custom colour">
          <input type="color" value={value} onFocus={onStart} onChange={(e) => onChange(e.target.value)} />
        </label>
      </div>
    </div>
  )
}

/** Pill segmented control with a sliding highlight. */
export function Segmented({ options, value, onChange, id, label }) {
  return (
    <div className="segmented full" role="radiogroup" aria-label={label}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={String(o.value)}
            role="radio"
            aria-checked={active}
            title={o.title}
            className={active ? 'seg active' : 'seg'}
            onClick={() => onChange(o.value)}
          >
            {active && <motion.span layoutId={`seg-${id}`} className="seg-pill" transition={{ duration: 0.22 }} />}
            {o.icon}
            {o.label && <span>{o.label}</span>}
          </button>
        )
      })}
    </div>
  )
}

export function Chips({ options, value, onChange, format = (v) => v }) {
  return (
    <div className="chips">
      {options.map((o) => (
        <button key={o} className={`chip ${o === value ? 'active' : ''}`} onClick={() => onChange(o)}>
          {format(o)}
        </button>
      ))}
    </div>
  )
}

export function Section({ title, children, aside }) {
  return (
    <section className="insp-section">
      <header>
        <h4>{title}</h4>
        {aside}
      </header>
      {children}
    </section>
  )
}

/** Tab strip with a sliding underline. */
export function Tabs({ tabs, value, onChange, id }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={t.id === value}
          className={t.id === value ? 'tab active' : 'tab'}
          onClick={() => onChange(t.id)}
        >
          {t.label}
          {t.id === value && <motion.span layoutId={`tab-${id}`} className="tab-line" transition={{ duration: 0.22 }} />}
        </button>
      ))}
    </div>
  )
}


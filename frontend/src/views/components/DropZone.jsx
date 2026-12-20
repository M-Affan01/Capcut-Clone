import { useRef, useState } from 'react'

/** Click or drag-and-drop file picker. */
export default function DropZone({ accept, multiple = true, onFiles, children, className = '' }) {
  const [over, setOver] = useState(false)
  const input = useRef(null)
  return (
    <div
      className={`dropzone ${over ? 'over' : ''} ${className}`}
      onClick={() => input.current.click()}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current.click()}
      role="button"
      tabIndex={0}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        onFiles([...e.dataTransfer.files])
      }}
    >
      {children}
      <input
        ref={input}
        type="file"
        accept={accept.join(',')}
        multiple={multiple}
        hidden
        onChange={(e) => {
          onFiles([...e.target.files])
          e.target.value = ''
        }}
      />
    </div>
  )
}

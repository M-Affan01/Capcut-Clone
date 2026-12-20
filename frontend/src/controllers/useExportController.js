import { useCallback, useEffect, useRef, useState } from 'react'
import { downloadFile, fileUrl } from '../services/apiService'
import { exportProject } from '../services/videoService'

/** status: idle → exporting → done | error */
export function useExportController(doc, mediaById) {
  const [status, setStatus] = useState('idle')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const timer = useRef(0)

  useEffect(() => () => clearInterval(timer.current), [])

  /** settings: { resolution, fps, compression } */
  const start = useCallback(
    async (settings) => {
      setStatus('exporting')
      setError('')
      setResult(null)
      setElapsed(0)
      const t0 = Date.now()
      timer.current = setInterval(() => setElapsed((Date.now() - t0) / 1000), 250)
      try {
        const data = await exportProject(doc, mediaById, settings)
        setElapsed((Date.now() - t0) / 1000)
        setResult({ ...data, src: fileUrl(data.url) })
        setStatus('done')
      } catch (e) {
        setError(e.message)
        setStatus('error')
      } finally {
        clearInterval(timer.current)
      }
    },
    [doc, mediaById],
  )

  const download = useCallback((name) => result && downloadFile(result.url, `${name || 'clipcraft'}.mp4`), [result])

  const reset = useCallback(() => {
    setStatus('idle')
    setError('')
  }, [])

  return { status, result, error, elapsed, start, download, reset }
}

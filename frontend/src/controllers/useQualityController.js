import { useState } from 'react'
import { analyzeVideo, runHealthCheck } from '../services/videoService'

/** Analyzer + export health check for one uploaded video. Give the view a `key` per video so results reset. */
export function useQualityController(filename, platform) {
  const [analysis, setAnalysis] = useState(null)
  const [health, setHealth] = useState(null)
  const [busy, setBusy] = useState(null) // 'analyze' | 'health' | null
  const [error, setError] = useState('')

  const run = async (kind, fn, set) => {
    setBusy(kind)
    setError('')
    try {
      set(await fn())
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(null)
    }
  }

  return {
    analysis,
    health,
    busy,
    error,
    analyze: () => run('analyze', () => analyzeVideo(filename), setAnalysis),
    checkHealth: () => run('health', () => runHealthCheck(filename, platform), setHealth),
  }
}

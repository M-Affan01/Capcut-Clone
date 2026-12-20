import { useEffect, useState } from 'react'
import { checkHealth } from '../services/videoService'

/** null = checking, true = online, false = offline. Polls every 10 s. */
export function useBackendStatus() {
  const [online, setOnline] = useState(null)
  useEffect(() => {
    let alive = true
    const check = () =>
      checkHealth()
        .then(() => alive && setOnline(true))
        .catch(() => alive && setOnline(false))
    check()
    const id = setInterval(check, 10000)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [])
  return online
}

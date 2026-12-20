import { useCallback, useEffect, useRef, useState } from 'react'

/** Records the microphone. stop() resolves with a File ready to import. */
export function useVoiceRecorder() {
  const [recording, setRecording] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [level, setLevel] = useState(0)
  const rec = useRef(null)

  const cleanup = () => {
    const r = rec.current
    if (!r) return
    clearInterval(r.timer)
    cancelAnimationFrame(r.raf)
    r.stream.getTracks().forEach((t) => t.stop())
    r.ctx.close()
    rec.current = null
  }

  useEffect(() => cleanup, [])

  const start = useCallback(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : ''
    const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
    const chunks = []
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data)

    // Input level meter
    const ctx = new AudioContext()
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 256
    ctx.createMediaStreamSource(stream).connect(analyser)
    const data = new Uint8Array(analyser.fftSize)
    const t0 = Date.now()
    const r = { recorder, chunks, stream, ctx, raf: 0, timer: 0 }
    const meter = () => {
      analyser.getByteTimeDomainData(data)
      let peak = 0
      for (const v of data) peak = Math.max(peak, Math.abs(v - 128))
      setLevel(peak / 128)
      r.raf = requestAnimationFrame(meter)
    }
    r.timer = setInterval(() => setElapsed((Date.now() - t0) / 1000), 200)
    rec.current = r
    recorder.start()
    meter()
    setElapsed(0)
    setRecording(true)
  }, [])

  const stop = useCallback(
    () =>
      new Promise((resolve) => {
        const r = rec.current
        if (!r) return resolve(null)
        r.recorder.onstop = () => {
          const blob = new Blob(r.chunks, { type: 'audio/webm' })
          cleanup()
          setRecording(false)
          setLevel(0)
          const stamp = new Date().toTimeString().slice(0, 8).replaceAll(':', '-')
          resolve(new File([blob], `Voiceover ${stamp}.webm`, { type: 'audio/webm' }))
        }
        r.recorder.stop()
      }),
    [],
  )

  return { recording, elapsed, level, start, stop }
}

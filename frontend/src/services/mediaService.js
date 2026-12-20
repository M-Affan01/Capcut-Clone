// Browser-side media work: reading length, thumbnails, waveforms and grabbing frames.

export function once(el, event, timeout = 15000) {
  return new Promise((resolve, reject) => {
    const done = (fn) => (e) => {
      el.removeEventListener(event, ok)
      el.removeEventListener('error', fail)
      clearTimeout(timer)
      fn(e)
    }
    const ok = done(resolve)
    const fail = done(() => reject(new Error('media error')))
    const timer = setTimeout(fail, timeout)
    el.addEventListener(event, ok)
    el.addEventListener('error', fail)
  })
}

const THUMB_H = 72

function drawThumb(source, w, h) {
  const cw = Math.max(40, Math.round((THUMB_H * w) / (h || 1)))
  const canvas = Object.assign(document.createElement('canvas'), { width: cw, height: THUMB_H })
  canvas.getContext('2d').drawImage(source, 0, 0, cw, THUMB_H)
  return canvas.toDataURL('image/jpeg', 0.7)
}

/** Duration, size and a strip of thumbnails. Fails for codecs the browser cannot decode. */
export async function probeVideo(url, count = 10) {
  const v = document.createElement('video')
  v.crossOrigin = 'anonymous'
  v.muted = true
  v.playsInline = true
  v.preload = 'auto'
  v.src = url
  await once(v, 'loadeddata')
  const { duration, videoWidth: w, videoHeight: h } = v
  // Some WEBM files report Infinity; the caller then asks the backend for the real length.
  if (!Number.isFinite(duration) || duration <= 0) throw new Error('unknown duration')
  const thumbs = []
  for (let i = 0; i < count; i++) {
    v.currentTime = Math.min(duration - 0.05, (duration * (i + 0.5)) / count)
    await once(v, 'seeked')
    thumbs.push(drawThumb(v, w, h))
  }
  v.removeAttribute('src')
  v.load()
  return { duration, width: w, height: h, thumbs }
}

export async function probeImage(url) {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.src = url
  await img.decode()
  return { width: img.naturalWidth, height: img.naturalHeight, thumbs: [drawThumb(img, img.naturalWidth, img.naturalHeight)] }
}

/** Duration + peak amplitudes for drawing a waveform. Accepts a File/Blob or a URL. */
export async function audioPeaks(source, n = 800) {
  const buf = source instanceof Blob ? await source.arrayBuffer() : await (await fetch(source)).arrayBuffer()
  const Ctx = window.AudioContext || window.webkitAudioContext
  const ctx = new Ctx()
  try {
    const audio = await ctx.decodeAudioData(buf)
    const data = audio.getChannelData(0)
    const block = Math.max(1, Math.floor(data.length / n))
    const peaks = []
    for (let i = 0; i < n; i++) {
      let max = 0
      for (let j = i * block, end = Math.min(data.length, j + block); j < end; j += 8) {
        const s = Math.abs(data[j])
        if (s > max) max = s
      }
      peaks.push(max)
    }
    const top = Math.max(...peaks, 0.01)
    return { duration: audio.duration, peaks: peaks.map((p) => Math.round((p / top) * 100) / 100) }
  } finally {
    ctx.close()
  }
}

/** Saves the current frame of a <video> or <img> (with a CSS filter applied) as a PNG. */
export function saveFrame(source, cssFilter, name) {
  const w = source.videoWidth || source.naturalWidth
  const h = source.videoHeight || source.naturalHeight
  if (!w || !h) throw new Error('Nothing to capture yet')
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h })
  const ctx = canvas.getContext('2d')
  ctx.filter = cssFilter || 'none'
  ctx.drawImage(source, 0, 0, w, h)
  canvas.toBlob((blob) => {
    const url = URL.createObjectURL(blob)
    Object.assign(document.createElement('a'), { href: url, download: `${name}.png` }).click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }, 'image/png')
}

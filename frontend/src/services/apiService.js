// Dev: the local FastAPI server. Production (Vercel): the same site, under /api.
export const API = import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? '/api' : 'http://127.0.0.1:8000')

const OFFLINE = import.meta.env.PROD
  ? 'Cannot reach the server. Please try again.'
  : 'Cannot reach the backend. Is the server running on port 8000?'

/** Vercel refuses request and response bodies over 4.5 MB, so big files travel in pieces. */
const CHUNK = 4 * 1024 * 1024

export const fileUrl = (path) => `${API}${path}`

export async function request(path, options) {
  let res
  try {
    res = await fetch(`${API}${path}`, options)
  } catch {
    throw new Error(OFFLINE)
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Something went wrong')
  return data
}

export const postJson = (path, body) =>
  request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

/** One POST with upload progress (fetch has no upload progress, so XHR). */
function postForm(path, form, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${API}${path}`)
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total)
    xhr.onload = () => {
      let data = {}
      try { data = JSON.parse(xhr.responseText) } catch { /* empty body */ }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data)
      else reject(new Error(data.detail || 'Upload failed'))
    }
    xhr.onerror = () => reject(new Error(OFFLINE))
    xhr.send(form)
  })
}

/** Uploads a file in 4 MB pieces to /upload-chunk. kind: 'media' | 'audio'. */
export async function uploadFile(kind, file, onProgress) {
  const id = crypto.randomUUID().replaceAll('-', '')
  const total = file.size
  for (let offset = 0; ; offset += CHUNK) {
    const piece = file.slice(offset, offset + CHUNK)
    const form = new FormData()
    form.append('file', piece, 'chunk')
    form.append('upload_id', id)
    form.append('offset', String(offset))
    form.append('total', String(total))
    form.append('filename', file.name)
    form.append('kind', kind)
    const data = await postForm('/upload-chunk', form, (p) => onProgress?.((offset + p * piece.size) / Math.max(1, total)))
    if (data.done) return data
    if (offset + CHUNK >= total) throw new Error('Upload failed')
  }
}

/** Fetches a file in Range pieces (no 4.5 MB limit) and saves it with the given name. */
export async function downloadFile(path, name) {
  const parts = []
  let start = 0
  let size = Infinity
  while (start < size) {
    const res = await fetch(fileUrl(path), { headers: { Range: `bytes=${start}-${start + CHUNK - 1}` } })
    if (!res.ok) throw new Error('Download failed')
    const blob = await res.blob()
    parts.push(blob)
    const range = res.headers.get('Content-Range')
    if (res.status !== 206 || !range) break // server sent the whole file
    size = Number(range.split('/')[1])
    start += blob.size
    if (!blob.size) break
  }
  const url = URL.createObjectURL(new Blob(parts, { type: 'video/mp4' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

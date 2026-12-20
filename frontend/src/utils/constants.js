export const VIDEO_EXT = ['.mp4', '.mov', '.avi', '.mkv', '.webm']
export const IMAGE_EXT = ['.jpg', '.jpeg', '.png', '.webp', '.bmp']
export const AUDIO_EXT = ['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac', '.webm']

export const IMAGE_DEFAULT_LENGTH = 3
export const TEXT_DEFAULT_LENGTH = 3

// Must match FILTERS in backend/app/config.py. `css` is an approximate live preview.
export const FILTERS = [
  { id: 'none', label: 'Original', css: '' },
  { id: 'vivid', label: 'Vivid', css: 'saturate(1.5) contrast(1.1)' },
  { id: 'punch', label: 'Punch', css: 'contrast(1.25) saturate(1.3)' },
  { id: 'warm', label: 'Warm', css: 'sepia(.22) saturate(1.2) hue-rotate(-8deg)' },
  { id: 'cool', label: 'Cool', css: 'hue-rotate(12deg) saturate(1.05) brightness(1.02)' },
  { id: 'teal', label: 'Teal & Orange', css: 'saturate(1.2) hue-rotate(-6deg) contrast(1.05)' },
  { id: 'bright', label: 'Bright', css: 'brightness(1.15)' },
  { id: 'fade', label: 'Faded', css: 'contrast(.85) saturate(.8) brightness(1.04)' },
  { id: 'vintage', label: 'Vintage', css: 'sepia(.35) contrast(.95) saturate(.9)' },
  { id: 'sepia', label: 'Sepia', css: 'sepia(1)' },
  { id: 'grayscale', label: 'Mono', css: 'grayscale(1)' },
  { id: 'noir', label: 'Noir', css: 'grayscale(1) contrast(1.4) brightness(.95)' },
]
export const filterCss = (id) => FILTERS.find((f) => f.id === id)?.css ?? ''

// Must match CANVAS_RATIOS in backend/app/config.py
export const RATIOS = [
  { id: '16:9', label: '16:9', hint: 'YouTube', value: 16 / 9 },
  { id: '9:16', label: '9:16', hint: 'Reels · TikTok · Shorts', value: 9 / 16 },
  { id: '1:1', label: '1:1', hint: 'Instagram post', value: 1 },
  { id: '4:5', label: '4:5', hint: 'Instagram portrait', value: 4 / 5 },
  { id: '4:3', label: '4:3', hint: 'Classic', value: 4 / 3 },
  { id: '21:9', label: '21:9', hint: 'Cinematic', value: 21 / 9 },
]
export const ratioValue = (id) => RATIOS.find((r) => r.id === id)?.value ?? 16 / 9

// Must match FONTS in backend/app/config.py (files in backend/fonts/, loaded from Google Fonts in index.html)
export const FONTS = [
  { id: 'arial-bold', label: 'Roboto Bold', family: 'Roboto', weight: 700 },
  { id: 'arial', label: 'Roboto', family: 'Roboto', weight: 400 },
  { id: 'impact', label: 'Anton', family: 'Anton', weight: 400 },
  { id: 'segoe-bold', label: 'Poppins Bold', family: 'Poppins', weight: 700 },
  { id: 'segoe', label: 'Poppins', family: 'Poppins', weight: 400 },
  { id: 'bahnschrift', label: 'Oswald', family: 'Oswald', weight: 500 },
  { id: 'georgia-bold', label: 'Merriweather Bold', family: 'Merriweather', weight: 700 },
  { id: 'georgia', label: 'Merriweather', family: 'Merriweather', weight: 400 },
  { id: 'times', label: 'Lora', family: 'Lora', weight: 400 },
  { id: 'verdana-bold', label: 'Montserrat Black', family: 'Montserrat', weight: 800 },
  { id: 'courier', label: 'Roboto Mono', family: '"Roboto Mono"', weight: 400 },
  { id: 'comic', label: 'Comic Neue', family: '"Comic Neue"', weight: 700 },
]
export const fontById = (id) => FONTS.find((f) => f.id === id) ?? FONTS[0]

export const SWATCHES = ['#ffffff', '#000000', '#ffd60a', '#ff4d6d', '#8b7bff', '#3ad6c5', '#34d399', '#ff9f1c']

export const CLIP_DEFAULTS = {
  speed: 1,
  volume: 1,
  muted: false,
  fadeIn: 0,
  fadeOut: 0,
  fadeColor: 'black',
  brightness: 0,
  contrast: 1,
  saturation: 1,
  rotate: 0,
  flipH: false,
  flipV: false,
  zoom: 1,
  motion: 'none',
  transition: { type: 'none', duration: 0.6 }, // transition INTO this clip from the previous one
}

export const TEXT_DEFAULTS = {
  x: 0.5,
  y: 0.85,
  font: 'arial-bold',
  size: 6,
  color: '#ffffff',
  stroke: 8,
  strokeColor: '#000000',
  box: false,
  boxColor: '#000000',
  boxOpacity: 0.6,
  shadow: false,
  fadeIn: 0,
  fadeOut: 0,
}

export const TEXT_PRESETS = [
  { id: 'title', label: 'Big title', sample: 'BIG TITLE', style: { font: 'impact', size: 11, y: 0.2, stroke: 6, shadow: true } },
  { id: 'subtitle', label: 'Subtitle', sample: 'Subtitle text', style: { font: 'arial-bold', size: 5.5, y: 0.85 } },
  { id: 'caption', label: 'Boxed caption', sample: 'Boxed caption', style: { font: 'segoe-bold', size: 5, y: 0.78, stroke: 0, box: true, boxColor: '#000000', boxOpacity: 0.65 } },
  { id: 'neon', label: 'Neon', sample: 'Neon glow', style: { font: 'bahnschrift', size: 8, y: 0.5, color: '#3ad6c5', stroke: 4, strokeColor: '#0b3b37', shadow: true } },
  { id: 'highlight', label: 'Highlight', sample: 'Highlight', style: { font: 'arial-bold', size: 6.5, y: 0.5, color: '#111111', stroke: 0, box: true, boxColor: '#ffd60a', boxOpacity: 1 } },
  { id: 'elegant', label: 'Elegant', sample: 'Elegant serif', style: { font: 'georgia', size: 7, y: 0.5, stroke: 0, shadow: true, fadeIn: 0.5, fadeOut: 0.5 } },
  { id: 'pop', label: 'Pop', sample: 'POP!', style: { font: 'comic', size: 10, y: 0.4, color: '#ff4d6d', stroke: 10, strokeColor: '#ffffff' } },
  { id: 'lower', label: 'Lower third', sample: 'Name Surname', style: { font: 'segoe-bold', size: 4.5, x: 0.28, y: 0.82, stroke: 0, box: true, boxColor: '#8b7bff', boxOpacity: 0.9 } },
]

export const TRANSITIONS = [
  { id: 'none', label: 'Cut', hint: 'No transition' },
  { id: 'black', label: 'Dip to black', hint: 'Fade out and in through black' },
  { id: 'white', label: 'Flash white', hint: 'Fade through white' },
]

export const MOTIONS = [
  { id: 'none', label: 'None' },
  { id: 'zoom_in', label: 'Zoom in' },
  { id: 'zoom_out', label: 'Zoom out' },
]
export const KEN_BURNS = 0.15 // same as backend filter_service.KEN_BURNS_ZOOM

export const SPEEDS = [0.25, 0.5, 1, 1.5, 2, 3, 4]

export const RESOLUTIONS = [
  { value: 480, label: '480p' },
  { value: 720, label: '720p' },
  { value: 1080, label: '1080p' },
  { value: 1440, label: '2K' },
  { value: 2160, label: '4K' },
]
export const FRAME_RATES = [24, 30, 60]
export const COMPRESSION = [
  { value: 'high', label: 'Best quality' },
  { value: 'medium', label: 'Balanced' },
  { value: 'small', label: 'Small file' },
]

"""App-wide settings and constants."""
import os
import shutil

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # backend/
ON_VERCEL = bool(os.environ.get("VERCEL"))
# On Vercel the backend service gets the full public path (/api/upload), so its routes live under /api
API_PREFIX = "/api" if ON_VERCEL else ""
# Vercel's disk is read-only except /tmp (and /tmp is wiped when the server instance is recycled)
STORAGE_DIR = "/tmp/clipcraft" if ON_VERCEL else os.path.join(BASE_DIR, "storage")
UPLOAD_DIR = os.path.join(STORAGE_DIR, "uploads")  # files users upload
EXPORT_DIR = os.path.join(STORAGE_DIR, "exports")  # rendered videos
os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(EXPORT_DIR, exist_ok=True)

CORS_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:4173"]

# ffmpeg on PATH if installed, otherwise the copy that ships inside the imageio-ffmpeg package (used on Vercel)
FFMPEG = shutil.which("ffmpeg")
if not FFMPEG:
    import imageio_ffmpeg
    FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()

# Uploads and downloads go in pieces: Vercel refuses request/response bodies over 4.5 MB
CHUNK_SIZE = 4 * 1024 * 1024

VIDEO_EXTENSIONS = {".mp4", ".mov", ".avi", ".mkv", ".webm"}
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
AUDIO_EXTENSIONS = {".mp3", ".wav", ".m4a", ".aac", ".ogg", ".webm", ".flac"}

# Canvas sizes for the legacy /resize and /health-check endpoints
RATIOS = {"9:16": (1080, 1920), "16:9": (1920, 1080), "1:1": (1080, 1080)}

# Width:height of every canvas the timeline export supports
CANVAS_RATIOS = {"16:9": (16, 9), "9:16": (9, 16), "1:1": (1, 1), "4:5": (4, 5), "4:3": (4, 3), "21:9": (21, 9)}

# Keep these ids in sync with FILTERS in frontend/src/utils/constants.js
FILTERS = {
    "none": "",
    "vivid": "eq=saturation=1.5:contrast=1.1",
    "warm": "colorbalance=rs=.15:bs=-.15",
    "cool": "colorbalance=rs=-.15:bs=.15",
    "bright": "eq=brightness=0.1",
    "sepia": "colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131",
    "grayscale": "hue=s=0",
    "noir": "hue=s=0,eq=contrast=1.4:brightness=-0.05",
    "fade": "eq=contrast=0.85:saturation=0.8:brightness=0.04",
    "teal": "colorbalance=rs=-.1:gs=.02:bs=.12:rh=.12:bh=-.08,eq=saturation=1.15",
    "vintage": "curves=preset=vintage",
    "punch": "eq=contrast=1.25:saturation=1.3",
}

# Keep in sync with FONTS in frontend/src/utils/constants.js. Files live in backend/fonts/ (free Google Fonts).
FONT_DIR = os.path.join(BASE_DIR, "fonts")
FONTS = {
    "arial": "Roboto-Regular.ttf",
    "arial-bold": "Roboto-Bold.ttf",
    "impact": "Anton-Regular.ttf",
    "georgia": "Merriweather-Regular.ttf",
    "georgia-bold": "Merriweather-Bold.ttf",
    "segoe": "Poppins-Regular.ttf",
    "segoe-bold": "Poppins-Bold.ttf",
    "bahnschrift": "Oswald-Medium.ttf",
    "courier": "RobotoMono-Regular.ttf",
    "comic": "ComicNeue-Bold.ttf",
    "times": "Lora-Regular.ttf",
    "verdana-bold": "Montserrat-ExtraBold.ttf",
}

# Where the legacy /edit tool puts its text (centre of the text, as a fraction of the height)
TEXT_Y = {"top": 0.12, "center": 0.5, "bottom": 0.86}

QUALITY_CRF = {"high": 18, "medium": 23, "small": 28}

# ClipCraft AI

A browser video editor with a timeline. The React frontend does the editing; the FastAPI + ffmpeg backend renders the video.

## Run

```bash
# 1. Backend (uses ffmpeg from PATH if installed, otherwise the copy inside the imageio-ffmpeg package)
cd backend
py -3.13 -m venv venv                       # first time only
venv\Scripts\python -m pip install -r requirements.txt
venv\Scripts\python -m uvicorn main:app --reload --reload-dir app   # http://127.0.0.1:8000  (API docs at /docs)

# 2. Frontend
cd frontend
npm install                                 # first time only
npm run dev                                 # http://localhost:5173
```

ffmpeg (optional, faster): `winget install Gyan.FFmpeg`. It is added to your user PATH, so open a **new** terminal
afterwards (check with `ffmpeg -version`). Keep `--reload-dir app`: watching the whole backend folder (venv, storage) makes reload hang on Windows.

## Deploy on Vercel (frontend + backend together)

Import the GitHub repo in Vercel and press **Deploy**. No settings or environment variables are needed.
`vercel.json` uses [Vercel Services](https://vercel.com/docs/services): one project, one domain, two services:

| Service | Folder | Public path |
|---|---|---|
| `frontend` | `frontend/` (Vite) | `/` (everything else) |
| `backend` | `backend/` (FastAPI, `main:app`) | `/api/*` |

Vercel passes the full path (`/api/upload`) to the backend, so on Vercel (`VERCEL` env var set) `main.py` mounts the
routes under `/api`; locally they stay at the root. The frontend calls `/api` in production and
`http://127.0.0.1:8000` in dev. No service bindings: only the browser calls the backend, never another server.

How it fits Vercel's limits:

| Limit | What the app does |
|---|---|
| No ffmpeg on the server | `imageio-ffmpeg` (pip) brings its own ffmpeg |
| That ffmpeg has no `drawtext` / `ffprobe` | Text is drawn with Pillow into PNGs and overlaid; media info comes from `ffmpeg -i` |
| Windows fonts don't exist on Linux | Free fonts ship in `backend/fonts/` and load from Google Fonts in the browser |
| 4.5 MB max request/response | Uploads go in 4 MB pieces (`/upload-chunk`); files are served with Range in 4 MB pieces |
| Read-only disk | Files are kept in `/tmp` |
| 300 s max per request | Each export must finish within 5 minutes |

**Know before you rely on it:** `/tmp` belongs to one server instance and is wiped when Vercel recycles it
(after some idle time or a new deploy). Uploads and exports are temporary there: import, edit and export in one sitting,
and download the result. If an upload is split across instances it fails with "Upload was interrupted"; try again.
For permanent storage, move the backend to a server with a disk (Render, Railway, a VPS) or store files in Vercel Blob/S3.

## Features

- **Media:** import video, photos and audio (drag and drop, upload progress), record a voiceover.
- **Timeline:** video track plus text and audio lanes; drag to reorder or move, trim handles, split (S), duplicate (Ctrl+D),
  delete, snapping, zoom, undo/redo (Ctrl+Z / Ctrl+Shift+Z), frame stepping (← →), jump between cuts (↑ ↓).
- **Clip:** speed 0.25–4×, volume and mute, fade in/out, brightness/contrast/saturation, rotate, flip, zoom,
  Ken Burns motion, save frame as PNG.
- **Text:** 8 styled presets, 12 fonts, colour, outline, box, shadow, fade, drag to position with centre snapping.
- **Look:** 12 colour filters, transitions (dip to black, flash white).
- **Canvas:** 16:9, 9:16, 1:1, 4:5, 4:3, 21:9; fit or fill; black, colour or blurred background.
- **Export:** 480p–4K, 24–60 fps, three quality levels. The preview matches the export.
- **Autosave:** the project is kept in the browser and restored when you reopen the page.

## How export works

Each clip is rendered on its own (in parallel) with its effects, the look filter and the text visible during it already
burned in. The clip files are then joined without re-encoding, and music/voiceover is mixed in with the video copied.
So the export takes about as long as the slowest clip, not the whole timeline twice.
Text layers are drawn by `text_service.py` (Pillow) with the same sizes as the preview's CSS.

## Folder structure (MVC)

```
capcut reference/
├── vercel.json                    # Vercel Services: frontend at /, backend at /api
├── backend/
│   ├── main.py                    # starts the app and adds the routes (under /api on Vercel)
│   ├── requirements.txt
│   ├── fonts/                     # free fonts for text in exports
│   ├── app/
│   │   ├── config.py              # paths, filters, ratios
│   │   ├── models/                # MODEL      – request data (project_models.py, video_models.py)
│   │   ├── views/                 # VIEW       – JSON response shapes (response_views.py)
│   │   ├── controllers/           # CONTROLLER – API routes, one file per area
│   │   │   ├── system_controller.py     /  /health
│   │   │   ├── upload_controller.py     /upload  /upload-audio  /upload-chunk
│   │   │   ├── file_controller.py       /uploads/{name}  /exports/{name}  (Range support)
│   │   │   ├── edit_controller.py       /trim  /resize  /edit  /merge
│   │   │   ├── analysis_controller.py   /analyze  /health-check
│   │   │   └── project_controller.py    /export-project
│   │   └── services/              # the real work: export_service (timeline render), filter_service (ffmpeg filters),
│   │                              #   text_service (text PNGs), ffmpeg_service, video_service (single-video tools),
│   │                              #   file_service, errors
│   └── storage/                   # local only (on Vercel: /tmp/clipcraft)
│       ├── uploads/               # files users upload
│       └── exports/               # rendered videos
│
└── frontend/
    ├── index.html
    ├── public/favicon.svg
    └── src/
        ├── main.jsx  App.jsx
        ├── models/                # MODEL      – editorModel.js (timeline + undo), playbackModel.js (playhead)
        ├── views/                 # VIEW       – React components
        │   ├── pages/             #   EditorPage.jsx
        │   ├── panels/            #   TopBar, Player, ExportModal
        │   │   ├── assets/        #     Media, Audio, Text, Filters, Transitions, Canvas tabs
        │   │   ├── inspector/     #     Clip, Text, Audio, Transition inspectors
        │   │   └── timeline/      #     Timeline, TimelineItems, dragHelpers
        │   └── components/        #   Fields, Toasts, Waveform
        ├── controllers/           # CONTROLLER – use…Controller.js hooks
        ├── services/              # apiService (HTTP), videoService (one function per endpoint), mediaService
        ├── utils/                 # constants.js, format.js
        └── styles/                # base.css, editor.css
```

## Naming

| What | Style | Example |
|---|---|---|
| React component | `PascalCase.jsx` | `Timeline.jsx` |
| Controller hook | `useNameController.js` | `useEditorController.js` |
| Other JS | `camelCase.js` | `editorModel.js`, `videoService.js` |
| Python | `snake_case.py` + role suffix | `edit_controller.py`, `video_service.py` |

**Rule:** views never call the API directly. A view calls a controller, the controller uses a service and updates the model.

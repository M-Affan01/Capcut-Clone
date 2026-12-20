"""ClipCraft AI backend entry point. Run from backend/: uvicorn main:app --reload

app/
  config.py       settings and constants
  models/         request bodies (Model)
  views/          JSON response shapes (View)
  controllers/    API routes (Controller)
  services/       ffmpeg / Pillow work used by controllers
fonts/            text fonts for export
storage/          uploads/ and exports/ (media files; /tmp on Vercel)

On Vercel this app is served under /api by api/index.py in the repo root.
"""
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import CORS_ORIGINS
from app.controllers import (
    analysis_controller, edit_controller, file_controller, project_controller, system_controller,
    upload_controller,
)
from app.services.errors import AppError

app = FastAPI(
    title="ClipCraft AI",
    description="AI Powered Video Editing Application",
    version="1.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Range", "Accept-Ranges"],
)


@app.exception_handler(AppError)
async def app_error_handler(_: Request, exc: AppError):
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})


for controller in (
    system_controller, upload_controller, file_controller, edit_controller, analysis_controller, project_controller,
):
    app.include_router(controller.router)

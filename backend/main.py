"""ClipCraft AI backend entry point. Run from backend/: uvicorn main:app --reload

app/
  config.py       settings and constants
  models/         request bodies (Model)
  views/          JSON response shapes (View)
  controllers/    API routes (Controller)
  services/       ffmpeg / Pillow work used by controllers
fonts/            text fonts for export
storage/          uploads/ and exports/ (media files; /tmp on Vercel)

On Vercel this is the "backend" service (see vercel.json): it receives /api/... paths, so the routes are mounted
under /api there. Locally they stay at the root (http://127.0.0.1:8000/upload).
"""
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import API_PREFIX, CORS_ORIGINS
from app.controllers import (
    analysis_controller, edit_controller, file_controller, project_controller, system_controller,
    upload_controller,
)
from app.services.errors import AppError

api = FastAPI(
    title="ClipCraft AI",
    description="AI Powered Video Editing Application",
    version="1.1.0",
)

api.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Range", "Accept-Ranges"],
)


@api.exception_handler(AppError)
async def app_error_handler(_: Request, exc: AppError):
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})


for controller in (
    system_controller, upload_controller, file_controller, edit_controller, analysis_controller, project_controller,
):
    api.include_router(controller.router)

# `app` must be assigned at the top level: Vercel finds the entrypoint by reading this file
app = api
if API_PREFIX:
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    app.mount(API_PREFIX, api)

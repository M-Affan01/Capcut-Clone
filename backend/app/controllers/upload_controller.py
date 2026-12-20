import os

from fastapi import APIRouter, File, Form, UploadFile

from app.config import AUDIO_EXTENSIONS, IMAGE_EXTENSIONS, VIDEO_EXTENSIONS
from app.services.errors import AppError
from app.services.file_service import append_chunk, save_upload
from app.views.response_views import file_view

router = APIRouter(tags=["Upload"])

MEDIA = (VIDEO_EXTENSIONS | IMAGE_EXTENSIONS, "", "Use a video or image file")
AUDIO = (AUDIO_EXTENSIONS, "aud_", "Invalid audio format")


def media_view(name: str) -> dict:
    kind = "image" if os.path.splitext(name)[1] in IMAGE_EXTENSIONS else "video"
    return {**file_view(name, folder="uploads"), "kind": kind}


@router.post("/upload")
async def upload_media(file: UploadFile = File(...)):
    """Videos and photos for the timeline (whole file in one request)."""
    return media_view(save_upload(file, *MEDIA))


@router.post("/upload-audio")
async def upload_audio(file: UploadFile = File(...)):
    """Music, sound effects and voiceover recordings (whole file in one request)."""
    return file_view(save_upload(file, *AUDIO), folder="uploads")


@router.post("/upload-chunk")
async def upload_chunk(
    file: UploadFile = File(...),
    upload_id: str = Form(...),
    offset: int = Form(...),
    total: int = Form(...),
    filename: str = Form(...),
    kind: str = Form("media"),
):
    """One piece (up to 4 MB) of a bigger upload. The frontend sends the pieces in order."""
    if kind not in ("media", "audio"):
        raise AppError(400, "Unknown upload kind")
    name = append_chunk(upload_id, offset, total, filename, await file.read(), *(MEDIA if kind == "media" else AUDIO))
    if name is None:
        return {"done": False}
    return {"done": True, **(media_view(name) if kind == "media" else file_view(name, folder="uploads"))}

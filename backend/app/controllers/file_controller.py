"""Serves uploaded and exported media. Supports Range requests (video seeking, chunked downloads)."""
import mimetypes
import os
import re

from fastapi import APIRouter, Request
from fastapi.responses import FileResponse, Response

from app.config import CHUNK_SIZE, EXPORT_DIR, ON_VERCEL, UPLOAD_DIR
from app.services.errors import AppError

router = APIRouter(tags=["Files"])


def serve(folder: str, name: str, request: Request) -> Response:
    path = os.path.join(folder, os.path.basename(name))
    if not os.path.isfile(path):
        raise AppError(404, "File not found")
    size = os.path.getsize(path)
    media_type = mimetypes.guess_type(path)[0] or "application/octet-stream"
    match = re.fullmatch(r"bytes=(\d*)-(\d*)", request.headers.get("range", "").strip())

    if not match and (not ON_VERCEL or size <= CHUNK_SIZE):
        return FileResponse(path, media_type=media_type, headers={"Accept-Ranges": "bytes"})

    start = int(match.group(1)) if match and match.group(1) else 0
    end = int(match.group(2)) if match and match.group(2) else size - 1
    if match and not match.group(1) and match.group(2):  # "bytes=-500": the last 500 bytes
        start, end = max(0, size - int(match.group(2))), size - 1
    if start >= size:
        return Response(status_code=416, headers={"Content-Range": f"bytes */{size}"})
    end = min(end, size - 1)
    if ON_VERCEL:
        end = min(end, start + CHUNK_SIZE - 1)  # Vercel drops responses over 4.5 MB; players just ask again
    with open(path, "rb") as f:
        f.seek(start)
        data = f.read(end - start + 1)
    return Response(data, status_code=206, media_type=media_type, headers={
        "Accept-Ranges": "bytes",
        "Content-Range": f"bytes {start}-{end}/{size}",
    })


@router.get("/uploads/{name}")
def get_upload(name: str, request: Request):
    return serve(UPLOAD_DIR, name, request)


@router.get("/exports/{name}")
def get_export(name: str, request: Request):
    return serve(EXPORT_DIR, name, request)

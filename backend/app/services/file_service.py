"""Saving uploads and finding files on disk."""
import os
import shutil
import uuid

from fastapi import UploadFile

from app.config import EXPORT_DIR, UPLOAD_DIR
from app.services.errors import AppError


def new_id(length: int = 8) -> str:
    return uuid.uuid4().hex[:length]


def export_path(name: str) -> str:
    return os.path.join(EXPORT_DIR, name)


def get_path(filename: str) -> str:
    """Finds a file in uploads/ or exports/. basename() blocks path traversal."""
    safe_name = os.path.basename(filename)
    for folder in (UPLOAD_DIR, EXPORT_DIR):
        path = os.path.join(folder, safe_name)
        if os.path.exists(path):
            return path
    raise AppError(404, "Video file not found")


def save_upload(file: UploadFile, allowed: set[str], prefix: str, error: str) -> str:
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in allowed:
        raise AppError(400, error)
    name = f"{prefix}{new_id()}{ext}"
    with open(os.path.join(UPLOAD_DIR, name), "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    return name


def remove_files(*paths: str | None) -> None:
    for p in paths:
        if p and os.path.exists(p):
            os.remove(p)


def append_chunk(upload_id: str, offset: int, total: int, filename: str, data: bytes,
                 allowed: set[str], prefix: str, error: str) -> str | None:
    """Adds one piece of a chunked upload. Returns the saved file's name after the last piece, else None."""
    ext = os.path.splitext(filename)[1].lower()
    if ext not in allowed:
        raise AppError(400, error)
    if not upload_id.isalnum() or len(upload_id) > 40:
        raise AppError(400, "Invalid upload id")

    part = os.path.join(UPLOAD_DIR, f".part_{upload_id}")
    size = os.path.getsize(part) if os.path.exists(part) else 0
    if offset != size:
        # Missing or out-of-order piece, e.g. Vercel sent it to a different server instance
        raise AppError(409, "Upload was interrupted. Please try again.")
    with open(part, "ab") as f:
        f.write(data)

    if size + len(data) < total:
        return None
    name = f"{prefix}{new_id()}{ext}"
    os.replace(part, os.path.join(UPLOAD_DIR, name))
    return name

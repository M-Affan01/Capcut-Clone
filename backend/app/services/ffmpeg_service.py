"""Thin wrappers around the ffmpeg command line tool (ffprobe is not used: Vercel's ffmpeg comes without it)."""
import logging
import re
import subprocess
import time

from app.config import FFMPEG
from app.services.errors import AppError
from app.services.file_service import export_path, new_id

log = logging.getLogger("uvicorn.error")


def run_cmd(cmd: list[str], cwd: str | None = None) -> subprocess.CompletedProcess:
    if cmd[0] == "ffmpeg":
        cmd = [FFMPEG, "-hide_banner", *cmd[1:]]
    return subprocess.run(
        cmd, capture_output=True, text=True, encoding="utf-8", errors="ignore", cwd=cwd
    )


def run_or_fail(cmd: list[str], error: str, cwd: str | None = None) -> None:
    started = time.perf_counter()
    result = run_cmd(cmd, cwd)
    log.info("ffmpeg %.1fs -> %s", time.perf_counter() - started, re.split(r"[\\/]", cmd[-1])[-1])
    if result.returncode != 0:
        log.error("ffmpeg failed: %s", result.stderr[-800:])
        raise AppError(500, error)


def probe(path: str) -> dict:
    """Reads size, fps, duration and whether there is sound from `ffmpeg -i` (no ffprobe needed)."""
    err = run_cmd(["ffmpeg", "-i", path]).stderr
    info = {"width": 0, "height": 0, "fps": 0.0, "duration": 0.0, "has_audio": " Audio: " in err}
    if m := re.search(r"Duration: (\d+):(\d+):([\d.]+)", err):
        info["duration"] = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))
    if video := re.search(r" Video: .*", err):
        line = video.group(0)
        if m := re.search(r", (\d{2,5})x(\d{2,5})", line):
            info["width"], info["height"] = int(m.group(1)), int(m.group(2))
        if m := re.search(r"([\d.]+) (?:fps|tbr)", line):
            info["fps"] = float(m.group(1))
    return info


def has_audio_stream(path: str) -> bool:
    return probe(path)["has_audio"]


def normalize_clip(src: str, vf: str, start: float | None = None, duration: float | None = None) -> str:
    """Re-encodes a clip to a common size/fps/audio format so clips can be joined. Adds silence if it has no audio."""
    tmp = export_path(f"tmp_{new_id()}.mp4")
    cut = ["-ss", str(start), "-t", str(duration)] if start is not None else []
    preset = ["-preset", "veryfast"] if start is not None else []
    if has_audio_stream(src):
        cmd = ["ffmpeg", "-y", "-i", src, *cut, "-vf", vf, "-c:v", "libx264", *preset,
               "-c:a", "aac", "-ar", "44100", "-ac", "2", tmp]
    else:
        cmd = ["ffmpeg", "-y", "-i", src, "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo", *cut,
               "-map", "0:v", "-map", "1:a", "-vf", vf, "-shortest",
               "-c:v", "libx264", *preset, "-c:a", "aac", tmp]
    run_or_fail(cmd, "Could not process one of the clips")
    return tmp


def concat(parts: list[str], out: str, error: str) -> str:
    """Joins already-normalized clips without re-encoding. Returns the list file path (caller deletes it)."""
    list_path = export_path(f"list_{new_id(6)}.txt")
    with open(list_path, "w", encoding="utf-8") as f:
        for p in parts:
            f.write("file '" + p.replace("\\", "/") + "'\n")
    run_or_fail(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", list_path, "-c", "copy", out], error)
    return list_path

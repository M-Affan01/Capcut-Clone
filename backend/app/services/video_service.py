"""Single-video tools: trim, resize, edit, merge, analyze and health check."""
import re
import subprocess

from app.config import FFMPEG, FILTERS, RATIOS, TEXT_Y
from app.models.project_models import TextItem
from app.models.video_models import EditRequest
from app.services.errors import AppError
from app.services.ffmpeg_service import (
    concat, normalize_clip, probe, run_cmd, run_or_fail,
)
from app.services.file_service import export_path, get_path, new_id, remove_files
from app.services.text_service import render_text_png
from app.views.response_views import check

ENCODE = ["-c:v", "libx264", "-c:a", "aac"]


# ---------- Reading video info ----------
def average_brightness(path: str, duration: float, samples: int = 10) -> float:
    """Mean grey level (0-255) of a few tiny frames spread across the video."""
    rate = samples / duration if duration > 0 else 1
    result = subprocess.run(
        [FFMPEG, "-v", "error", "-i", path, "-vf", f"fps={rate:.4f},scale=32:32,format=gray",
         "-frames:v", str(samples), "-f", "rawvideo", "-"],
        capture_output=True,
    )
    data = result.stdout
    return sum(data) / len(data) if data else 0.0


def read_video_info(path: str) -> dict:
    info = probe(path)
    if not info["width"]:
        raise AppError(400, "Could not read this video")
    return {
        "width": info["width"],
        "height": info["height"],
        "fps": round(info["fps"], 2),
        "duration": round(info["duration"], 2),
        "brightness": round(average_brightness(path, info["duration"]), 1),
        "has_audio": info["has_audio"],
    }


# ---------- Quality analyzer ----------
def quality_suggestions(info: dict) -> list[str]:
    suggestions = []
    if info["height"] < 720:
        suggestions.append("Resolution is below 720p. Use a higher quality source.")
    if info["fps"] < 24:
        suggestions.append("Frame rate is below 24 FPS. Playback may look choppy.")
    if info["brightness"] < 60:
        suggestions.append("Video looks dark. Consider increasing brightness.")
    elif info["brightness"] > 200:
        suggestions.append("Video looks overexposed. Consider reducing brightness.")
    if not info["has_audio"]:
        suggestions.append("No audio track found.")
    return suggestions or ["Video quality looks good."]


# ---------- Export health check ----------
def health_checks(path: str, platform: str | None) -> list[dict]:
    info = read_video_info(path)
    checks = []

    w, h = info["width"], info["height"]
    if h >= 720:
        checks.append(check("Resolution", "pass", f"{w}x{h} is suitable."))
    else:
        checks.append(check("Resolution", "warning", f"{w}x{h} is low. HD (720p+) is recommended."))

    if platform in RATIOS:
        pw, ph = RATIOS[platform]
        actual = w / h if h else 0
        if abs(actual - pw / ph) < 0.02:
            checks.append(check("Aspect Ratio", "pass", f"Matches {platform}."))
        else:
            checks.append(check("Aspect Ratio", "issue",
                                f"Video does not match {platform}. Use the Social Media Resizer."))

    if info["has_audio"]:
        checks.append(check("Audio Track", "pass", "Audio track found."))
    else:
        checks.append(check("Audio Track", "issue", "Audio is missing."))

    black = run_cmd(["ffmpeg", "-i", path, "-vf", "blackdetect=d=0.5:pix_th=0.10", "-an", "-f", "null", "-"])
    black_count = len(re.findall(r"black_start", black.stderr))
    if black_count == 0:
        checks.append(check("Black Frames", "pass", "No black frames detected."))
    else:
        checks.append(check("Black Frames", "warning", f"{black_count} black segment(s) detected."))

    if info["has_audio"]:
        vol = run_cmd(["ffmpeg", "-i", path, "-af", "volumedetect", "-vn", "-f", "null", "-"])
        mean_match = re.search(r"mean_volume:\s*(-?[\d.]+) dB", vol.stderr)
        max_match = re.search(r"max_volume:\s*(-?[\d.]+) dB", vol.stderr)
        if mean_match and max_match:
            mean_v, max_v = float(mean_match.group(1)), float(max_match.group(1))
            if mean_v < -30:
                checks.append(check("Audio Volume", "warning", f"Audio volume is too low ({mean_v} dB)."))
            elif max_v >= -0.1:
                checks.append(check("Audio Volume", "warning", "Audio may be clipping (too loud)."))
            else:
                checks.append(check("Audio Volume", "pass", f"Audio level is good ({mean_v} dB)."))
    return checks


# ---------- Simple tools ----------
def trim(filename: str, start: float, end: float) -> str:
    src = get_path(filename)
    if start < 0 or end <= start:
        raise AppError(400, "Invalid trim range")
    out_name = f"trim_{new_id()}.mp4"
    run_or_fail(["ffmpeg", "-y", "-i", src, "-ss", str(start), "-to", str(end), *ENCODE, export_path(out_name)],
                "Trim failed")
    return out_name


def resize(filename: str, ratio: str) -> str:
    if ratio not in RATIOS:
        raise AppError(400, "Unsupported ratio")
    src = get_path(filename)
    w, h = RATIOS[ratio]
    out_name = f"resize_{ratio.replace(':', 'x')}_{new_id(6)}.mp4"
    vf = f"scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h}"
    run_or_fail(["ffmpeg", "-y", "-i", src, "-vf", vf, *ENCODE, export_path(out_name)], "Resize failed")
    return out_name


def edit(req: EditRequest) -> str:
    src = get_path(req.filename)
    if req.filter_name not in FILTERS:
        raise AppError(400, "Unknown filter")
    if req.text_position not in TEXT_Y:
        raise AppError(400, "Invalid text position")
    if not FILTERS[req.filter_name] and not req.text.strip() and not req.music:
        raise AppError(400, "Choose at least one edit")

    info = probe(src)
    cmd, graph, video, png = ["ffmpeg", "-y", "-i", src], [], "0:v", None
    if FILTERS[req.filter_name]:
        graph.append(f"[0:v]{FILTERS[req.filter_name]}[look]")
        video = "[look]"
    if req.text.strip():
        item = TextItem(text=req.text, start=0, end=1, y=TEXT_Y[req.text_position], size=5.5, stroke=6)
        png, x, y = render_text_png(item, info["width"] or 1280, info["height"] or 720)
        cmd += ["-i", png]
        graph.append(f"[{video.strip('[]')}][1:v]overlay={x}:{y}[txt]")
        video = "[txt]"

    audio = ["-map", "0:a?"]
    if req.music:
        music = 2 if png else 1
        cmd += ["-stream_loop", "-1", "-i", get_path(req.music)]
        vol = max(0.0, min(req.music_volume, 2.0))
        if info["has_audio"]:
            graph.append(f"[{music}:a]volume={vol}[m];[0:a][m]amix=inputs=2:duration=first:dropout_transition=0[aout]")
            audio = ["-map", "[aout]"]
        else:
            graph.append(f"[{music}:a]volume={vol}[aout]")
            audio = ["-map", "[aout]", "-shortest"]

    if graph:
        cmd += ["-filter_complex", ";".join(graph)]
    cmd += ["-map", video, *audio]
    out_name = f"edit_{new_id()}.mp4"
    cmd += [*ENCODE, export_path(out_name)]
    try:
        run_or_fail(cmd, "Edit failed")
    finally:
        remove_files(png)
    return out_name


def merge(filenames: list[str]) -> str:
    if len(filenames) < 2:
        raise AppError(400, "Select at least 2 videos")
    vf = "scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30"
    temp_files, list_path = [], None
    out_name = f"merge_{new_id()}.mp4"
    try:
        for name in filenames:
            temp_files.append(normalize_clip(get_path(name), vf))
        list_path = concat(temp_files, export_path(out_name), "Merge failed")
    finally:
        remove_files(*temp_files, list_path)
    return out_name


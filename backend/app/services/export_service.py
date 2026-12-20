"""Renders the editor timeline to one MP4.

1. Each clip is cut, sped up/down, transformed, colour-adjusted, fitted to the canvas, faded,
   and gets the look filter + every text layer visible during it (drawn as PNGs by text_service) -> temp file.
2. The temp files are joined without re-encoding.
3. If there are audio tracks, they are mixed in (video is copied, not re-encoded).
"""
import os
from concurrent.futures import ThreadPoolExecutor

from app.config import CANVAS_RATIOS, FILTERS, QUALITY_CRF
from app.models.project_models import ClipItem, ProjectRequest
from app.services import filter_service as fx
from app.services.errors import AppError
from app.services.ffmpeg_service import concat, has_audio_stream, run_or_fail
from app.services.file_service import export_path, get_path, new_id, remove_files
from app.services.text_service import render_text_png

SILENCE = ["-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo"]
PARALLEL_CLIPS = max(1, min(3, (os.cpu_count() or 2) // 2))  # each ffmpeg is multi-threaded already


def render_clip(clip: ClipItem, texts: list[tuple], w: int, h: int, req: ProjectRequest, crf: int) -> str:
    src = get_path(clip.filename)
    duration = fx.clip_duration(clip)
    if duration <= 0.05:
        raise AppError(400, "A clip on the timeline is too short")

    if clip.kind == "image":
        inputs = ["-loop", "1", "-framerate", str(req.fps), "-t", f"{duration:.3f}", "-i", src, *SILENCE]
        audio_src = "1:a"
        clip_audio = clip.model_copy(update={"volume": 1, "fade_in": 0, "fade_out": 0})
    else:
        inputs = ["-ss", f"{clip.start:.3f}", "-t", f"{clip.end - clip.start:.3f}", "-i", src]
        if clip.muted or clip.volume == 0 or not has_audio_stream(src):
            inputs += SILENCE
            audio_src = "1:a"
            clip_audio = clip.model_copy(update={"volume": 1, "speed": 1})
        else:
            audio_src = "0:a"
            clip_audio = clip

    look = [FILTERS[req.filter_name]] if FILTERS[req.filter_name] else []
    first_text = 2  # inputs 0 (media) and 1 (silence, or unused) come first
    if audio_src == "0:a":
        inputs += SILENCE  # keeps input numbering the same for every clip
    overlays = []
    for n, (item, png, x, y) in enumerate(texts):
        inputs += ["-loop", "1", "-framerate", str(req.fps), "-t", f"{item.end - item.start:.3f}", "-i", png]
        overlays.append((first_text + n, item, x, y))

    video = fx.clip_video_filter(clip, w, h, req.fps, req.canvas, look)
    text_graph = fx.text_overlay_graph("base", overlays, "v")
    graph = f"[0:v]{video}[base];{text_graph};[{audio_src}]{fx.clip_audio_filter(clip_audio)}[a]"
    tmp = export_path(f"tmp_{new_id()}.mp4")
    run_or_fail([
        "ffmpeg", "-y", *inputs, "-filter_complex", graph, "-map", "[v]", "-map", "[a]",
        "-t", f"{duration:.3f}", "-c:v", "libx264", "-preset", "veryfast", "-crf", str(crf),
        "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2", tmp,
    ], "Could not process one of the clips")
    return tmp


def clip_texts(texts: list[tuple], offset: float, duration: float) -> list[tuple]:
    """Text layers visible during this clip, with times moved to the clip's own clock."""
    visible = []
    for item, png, x, y in texts:
        if item.end <= offset or item.start >= offset + duration:
            continue
        local = item.model_copy(update={"start": item.start - offset, "end": item.end - offset})
        visible.append((local, png, x, y))
    return visible


def render_all(req: ProjectRequest, texts: list[tuple], w: int, h: int, crf: int) -> list[str]:
    """Renders clips in parallel. On any failure, deletes the finished temp files and re-raises."""
    jobs, offset = [], 0.0
    for c in req.clips:
        d = fx.clip_duration(c)
        jobs.append((c, clip_texts(texts, offset, d)))
        offset += d

    with ThreadPoolExecutor(max_workers=max(1, min(PARALLEL_CLIPS, len(jobs)))) as pool:
        futures = [pool.submit(render_clip, c, clip_text, w, h, req, crf) for c, clip_text in jobs]
        done, error = [], None
        for f in futures:
            try:
                done.append(f.result())
            except Exception as e:  # noqa: BLE001 - keep going so every temp file gets cleaned up
                error = error or e
    if error:
        remove_files(*done)
        raise error
    return done


def mix_audio(merged: str, out: str, req: ProjectRequest, total: float) -> None:
    audios = [a for a in req.audios if a.start < total]
    cmd = ["ffmpeg", "-y", "-i", merged]
    for a in audios:
        if a.loop:
            cmd += ["-stream_loop", "-1"]
        cmd += ["-i", get_path(a.filename)]

    graph, labels = [], []
    for i, a in enumerate(audios, start=1):
        a = a.model_copy(update={"duration": min(a.duration, total - a.start)})
        graph.append(fx.audio_item_filter(a, i, f"a{i}"))
        labels.append(f"[a{i}]")
    graph.append(
        f"[0:a]{''.join(labels)}amix=inputs={len(labels) + 1}:duration=first:"
        f"dropout_transition=0:normalize=0,alimiter=limit=0.95[aout]"
    )
    cmd += ["-filter_complex", ";".join(graph), "-map", "0:v", "-map", "[aout]",
            "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-t", f"{total:.3f}", out]
    run_or_fail(cmd, "Export failed while mixing audio")


def export_project(req: ProjectRequest) -> tuple[str, int, int]:
    if not req.clips:
        raise AppError(400, "Add at least one clip to the timeline")
    if req.canvas.ratio not in CANVAS_RATIOS:
        raise AppError(400, "Unsupported canvas ratio")
    if req.filter_name not in FILTERS:
        raise AppError(400, "Unknown filter")
    for c in req.clips:
        if c.end <= c.start:
            raise AppError(400, "Invalid clip range")

    quality = min(max(req.quality, 360), 2160)
    w, h = fx.canvas_size(CANVAS_RATIOS[req.canvas.ratio], quality)
    crf = QUALITY_CRF[req.compression]
    total = sum(fx.clip_duration(c) for c in req.clips)

    temp_files, text_files = [], []
    list_path = merged = None
    out_name = f"project_{new_id()}.mp4"
    out = export_path(out_name)

    try:
        texts = []
        for item in req.texts:
            if item.text.strip() and item.end > item.start:
                png, x, y = render_text_png(item, w, h)
                text_files.append(png)
                texts.append((item, png, x, y))

        temp_files = render_all(req, texts, w, h, crf)
        merged = export_path(f"merged_{new_id(6)}.mp4")
        list_path = concat(temp_files, merged, "Could not join the clips")

        if any(a.start < total for a in req.audios):
            mix_audio(merged, out, req, total)
        else:
            os.replace(merged, out)
            merged = None
    finally:
        remove_files(*temp_files, *text_files, list_path, merged)

    return out_name, w, h

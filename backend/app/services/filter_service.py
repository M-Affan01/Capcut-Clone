"""Builds ffmpeg filter strings for clips, text layers and audio. Pure functions: no files, no subprocesses."""
import re

from app.models.project_models import AudioItem, CanvasSettings, ClipItem, TextItem

KEN_BURNS_ZOOM = 0.15  # how far the zoom-in / zoom-out motion travels


def ffmpeg_color(value: str, fallback: str = "000000") -> str:
    """'#ff8800' -> '0xff8800'. Anything that isn't a 6-digit hex colour falls back."""
    value = value.strip()
    return "0x" + (value[1:] if re.fullmatch(r"#[0-9a-fA-F]{6}", value) else fallback)


def canvas_size(ratio: tuple[int, int], quality: int) -> tuple[int, int]:
    """The short side gets `quality` pixels; both sides are kept even for H.264."""
    rw, rh = ratio
    even = lambda v: int(round(v / 2)) * 2  # noqa: E731
    if rw >= rh:
        return even(quality * rw / rh), even(quality)
    return even(quality), even(quality * rh / rw)


def clip_duration(clip: ClipItem) -> float:
    """Length of the clip on the timeline (after speed change)."""
    length = clip.end - clip.start
    return length if clip.kind == "image" else length / clip.speed


def atempo_chain(speed: float) -> list[str]:
    """atempo only takes 0.5-2.0 per filter, so chain several for bigger changes."""
    parts, s = [], speed
    while s < 0.5:
        parts.append("atempo=0.5")
        s /= 0.5
    while s > 2.0:
        parts.append("atempo=2.0")
        s /= 2.0
    if abs(s - 1) > 1e-3:
        parts.append(f"atempo={s:.4f}")
    return parts


def clip_video_filter(
    clip: ClipItem, w: int, h: int, fps: int, canvas: CanvasSettings, overlays: list[str] | None = None
) -> str:
    """overlays: extra filters (the look filter) applied after the fades, on the canvas-sized frame."""
    duration = clip_duration(clip)
    f = []
    f.append("setpts=(PTS-STARTPTS)/%.4f" % clip.speed if clip.kind == "video" else "setpts=PTS-STARTPTS")

    # Transform: rotate, flip, zoom (centre crop)
    f += {90: ["transpose=1"], 180: ["hflip", "vflip"], 270: ["transpose=2"]}.get(clip.rotate, [])
    if clip.flip_h:
        f.append("hflip")
    if clip.flip_v:
        f.append("vflip")
    if clip.zoom > 1.001:
        f.append(f"crop=trunc(iw/{clip.zoom:.3f}/2)*2:trunc(ih/{clip.zoom:.3f}/2)*2")

    # Colour adjustments
    if abs(clip.brightness) > 1e-3 or abs(clip.contrast - 1) > 1e-3 or abs(clip.saturation - 1) > 1e-3:
        f.append(f"eq=brightness={clip.brightness:.3f}:contrast={clip.contrast:.3f}:saturation={clip.saturation:.3f}")

    # Fit into the canvas
    graph = ""
    if canvas.fit == "fill":
        f.append(f"scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h}")
    elif canvas.background == "blur":
        f.append("split=2[bg][fg]")
        graph = (
            # blur a quarter-size copy, then scale up: same look, ~10x cheaper than blurring full size
            f"[bg]scale={w // 8 * 2}:{h // 8 * 2}:force_original_aspect_ratio=increase,crop={w // 8 * 2}:{h // 8 * 2},"
            f"gblur=sigma=10,eq=brightness=-0.05,scale={w}:{h}[bgb];"
            f"[fg]scale={w}:{h}:force_original_aspect_ratio=decrease[fgs];"
            f"[bgb][fgs]overlay=(W-w)/2:(H-h)/2"
        )
    else:
        color = ffmpeg_color(canvas.background_color) if canvas.background == "color" else "black"
        f.append(f"scale={w}:{h}:force_original_aspect_ratio=decrease,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2:color={color}")

    after = [f"fps={fps}", "setsar=1"]

    # Ken Burns motion
    if clip.motion != "none":
        frames = max(1, round(duration * fps))
        z = KEN_BURNS_ZOOM
        zoom = f"1+{z}*on/{frames}" if clip.motion == "zoom_in" else f"1+{z}-{z}*on/{frames}"
        after.append(
            f"zoompan=z='{zoom}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s={w}x{h}:fps={fps}"
        )

    # Fades (also used for dip-to-black / white transitions)
    if clip.fade_in > 0:
        after.append(f"fade=t=in:st=0:d={min(clip.fade_in, duration):.3f}:color={clip.fade_color}")
    if clip.fade_out > 0:
        fo = min(clip.fade_out, duration)
        after.append(f"fade=t=out:st={duration - fo:.3f}:d={fo:.3f}:color={clip.fade_out_color or clip.fade_color}")
    after += overlays or []
    after.append("format=yuv420p")

    head = ",".join(f)
    tail = ",".join(after)
    return f"{head};{graph},{tail}" if graph else f"{head},{tail}"


def clip_audio_filter(clip: ClipItem) -> str:
    duration = clip_duration(clip)
    f = ["asetpts=PTS-STARTPTS"]
    if clip.kind == "video":
        f += atempo_chain(clip.speed)
    if abs(clip.volume - 1) > 1e-3:
        f.append(f"volume={clip.volume:.3f}")
    if clip.fade_in > 0:
        f.append(f"afade=t=in:st=0:d={min(clip.fade_in, duration):.3f}")
    if clip.fade_out > 0:
        fo = min(clip.fade_out, duration)
        f.append(f"afade=t=out:st={duration - fo:.3f}:d={fo:.3f}")
    # Exactly as long as the video, so clips stay in sync after joining
    f += ["aresample=44100", "aformat=channel_layouts=stereo", "apad", f"atrim=0:{duration:.3f}"]
    return ",".join(f)


def text_overlay_graph(base: str, texts: list[tuple[int, TextItem, int, int]], out: str) -> str:
    """Overlays text PNGs on stream [base]. texts: (input index, item with clip-local times, x, y)."""
    if not texts:
        return f"[{base}]null[{out}]"
    graph, prev = [], base
    for n, (index, item, x, y) in enumerate(texts):
        # Fades run on the text's own clock (0 = text start), then the stream is moved to clip time.
        # A text that began in an earlier clip has a negative start here, so its beginning is cut off.
        length = item.end - item.start
        f = ["format=rgba"]
        if item.fade_in > 0:
            f.append(f"fade=t=in:st=0:d={item.fade_in:.3f}:alpha=1")
        if item.fade_out > 0:
            f.append(f"fade=t=out:st={max(0.0, length - item.fade_out):.3f}:d={item.fade_out:.3f}:alpha=1")
        if item.start < 0:
            f.append(f"trim=start={-item.start:.3f},setpts=PTS-STARTPTS")
        elif item.start > 0:
            f.append(f"setpts=PTS+{item.start:.3f}/TB")
        label = out if n == len(texts) - 1 else f"t{n}"
        graph.append(f"[{index}:v]{','.join(f)}[ti{n}]")
        graph.append(
            f"[{prev}][ti{n}]overlay=x={x}:y={y}:eof_action=pass:enable='between(t,{item.start:.3f},{item.end:.3f})'"
            f"{',format=yuv420p' if label == out else ''}[{label}]"
        )
        prev = label
    return ";".join(graph)


def audio_item_filter(item: AudioItem, input_index: int, label: str) -> str:
    d = item.duration
    f = [f"atrim=start={item.offset:.3f}:duration={d:.3f}", "asetpts=PTS-STARTPTS"]
    if abs(item.volume - 1) > 1e-3:
        f.append(f"volume={item.volume:.3f}")
    if item.fade_in > 0:
        f.append(f"afade=t=in:st=0:d={min(item.fade_in, d):.3f}")
    if item.fade_out > 0:
        fo = min(item.fade_out, d)
        f.append(f"afade=t=out:st={d - fo:.3f}:d={fo:.3f}")
    f += ["aresample=44100", "aformat=channel_layouts=stereo"]
    delay = round(item.start * 1000)
    if delay > 0:
        f.append(f"adelay={delay}:all=1")
    return f"[{input_index}:a]{','.join(f)}[{label}]"

"""Draws text layers to transparent PNGs with Pillow; ffmpeg then overlays them on the video.

Mirrors the preview's CSS (.overlay-text in frontend/src/styles/editor.css): font size is a % of the canvas
height, line-height 1.15, centred lines, 0.35em box padding, 0.06em shadow, max width 96% of the canvas.
"""
import os
import re

from PIL import Image, ImageDraw, ImageFont

from app.config import FONT_DIR, FONTS
from app.models.project_models import TextItem
from app.services.file_service import export_path, new_id

LINE_HEIGHT = 1.15
BOX_PAD = 0.35
SHADOW = 0.06
MAX_WIDTH = 0.96


def rgba(value: str, alpha: float = 1.0, fallback: str = "#000000") -> tuple[int, int, int, int]:
    value = value.strip() if re.fullmatch(r"\s*#[0-9a-fA-F]{6}\s*", value) else fallback
    return (int(value[1:3], 16), int(value[3:5], 16), int(value[5:7], 16), round(255 * max(0.0, min(alpha, 1.0))))


def wrap(text: str, font: ImageFont.FreeTypeFont, max_width: float) -> list[str]:
    """Greedy word wrap, like the browser's white-space: pre-wrap."""
    lines = []
    for paragraph in text.split("\n"):
        line = ""
        for word in paragraph.split(" "):
            candidate = f"{line} {word}" if line else word
            if line and font.getlength(candidate) > max_width:
                lines.append(line)
                line = word
            else:
                line = candidate
        lines.append(line)
    return lines


def render_text_png(item: TextItem, canvas_w: int, canvas_h: int) -> tuple[str, int, int]:
    """Returns (png path, x, y): the cropped text image and where its top-left goes on the canvas."""
    px = max(8, round(canvas_h * item.size / 100))
    font = ImageFont.truetype(os.path.join(FONT_DIR, FONTS.get(item.font, FONTS["arial"])), px)
    stroke = max(1, round(px * item.stroke / 100)) if item.stroke > 0 else 0
    pad = round(px * BOX_PAD) if item.box else 0

    lines = wrap(item.text.strip(), font, canvas_w * MAX_WIDTH - 2 * pad)
    line_h = px * LINE_HEIGHT
    text_w = max(font.getlength(line) for line in lines)
    text_h = line_h * len(lines)
    cx, cy = canvas_w * item.x, canvas_h * item.y

    # Draw on a canvas-sized layer, then crop: simple coordinates, small file
    layers = []
    if item.box:
        box = Image.new("RGBA", (canvas_w, canvas_h))
        ImageDraw.Draw(box).rectangle(
            [cx - text_w / 2 - pad, cy - text_h / 2 - pad, cx + text_w / 2 + pad, cy + text_h / 2 + pad],
            fill=rgba(item.box_color, item.box_opacity),
        )
        layers.append(box)

    def text_layer(dx: float, fill, stroke_fill) -> Image.Image:
        img = Image.new("RGBA", (canvas_w, canvas_h))
        draw = ImageDraw.Draw(img)
        for i, line in enumerate(lines):
            y = cy - text_h / 2 + line_h * (i + 0.5) + dx
            draw.text((cx + dx, y), line, font=font, fill=fill, anchor="mm",
                      stroke_width=stroke, stroke_fill=stroke_fill)
        return img

    if item.shadow:
        shade = (0, 0, 0, 153)
        layers.append(text_layer(max(1, round(px * SHADOW)), shade, shade))
    layers.append(text_layer(0, rgba(item.color, 1, "#ffffff"), rgba(item.stroke_color)))

    out = layers[0]
    for layer in layers[1:]:
        out = Image.alpha_composite(out, layer)
    bbox = out.getbbox() or (0, 0, 2, 2)
    path = export_path(f"txt_{new_id(6)}.png")
    out.crop(bbox).save(path, optimize=False, compress_level=1)
    return path, bbox[0], bbox[1]

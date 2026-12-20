"""Request body of /export-project: the whole timeline the editor sends."""
from typing import Literal

from pydantic import BaseModel, Field


class ClipItem(BaseModel):
    filename: str
    kind: Literal["video", "image"] = "video"
    start: float = 0  # source in point (seconds)
    end: float  # source out point; for images this is the display length
    speed: float = Field(1, ge=0.25, le=4)
    volume: float = Field(1, ge=0, le=2)
    muted: bool = False
    fade_in: float = Field(0, ge=0)
    fade_out: float = Field(0, ge=0)
    fade_color: Literal["black", "white"] = "black"  # colour of the fade in
    fade_out_color: Literal["black", "white"] | None = None  # defaults to fade_color
    brightness: float = Field(0, ge=-1, le=1)
    contrast: float = Field(1, ge=0, le=3)
    saturation: float = Field(1, ge=0, le=3)
    rotate: Literal[0, 90, 180, 270] = 0
    flip_h: bool = False
    flip_v: bool = False
    zoom: float = Field(1, ge=1, le=4)
    motion: Literal["none", "zoom_in", "zoom_out"] = "none"


class TextItem(BaseModel):
    text: str
    start: float
    end: float
    x: float = Field(0.5, ge=0, le=1)  # centre of the text, as a fraction of canvas width
    y: float = Field(0.85, ge=0, le=1)
    font: str = "arial-bold"
    size: float = Field(6, ge=1, le=30)  # percent of canvas height
    color: str = "#ffffff"
    stroke: float = Field(8, ge=0, le=30)  # percent of font size
    stroke_color: str = "#000000"
    box: bool = False
    box_color: str = "#000000"
    box_opacity: float = Field(0.6, ge=0, le=1)
    shadow: bool = False
    fade_in: float = Field(0, ge=0)
    fade_out: float = Field(0, ge=0)


class AudioItem(BaseModel):
    filename: str
    start: float = Field(0, ge=0)  # where it begins on the timeline
    offset: float = Field(0, ge=0)  # where to begin inside the file
    duration: float = Field(gt=0)  # how long it plays on the timeline
    volume: float = Field(1, ge=0, le=2)
    fade_in: float = Field(0, ge=0)
    fade_out: float = Field(0, ge=0)
    loop: bool = False


class CanvasSettings(BaseModel):
    ratio: str = "16:9"
    fit: Literal["fit", "fill"] = "fit"
    background: Literal["black", "color", "blur"] = "black"
    background_color: str = "#000000"


class ProjectRequest(BaseModel):
    clips: list[ClipItem]
    texts: list[TextItem] = []
    audios: list[AudioItem] = []
    filter_name: str = "none"
    canvas: CanvasSettings = CanvasSettings()
    quality: int = 1080  # output height for landscape, width for portrait
    fps: Literal[24, 25, 30, 60] = 30
    compression: Literal["high", "medium", "small"] = "medium"

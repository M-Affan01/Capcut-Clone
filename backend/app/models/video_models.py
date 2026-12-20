"""Request bodies of the single-video tools (trim, resize, edit, merge)."""
from pydantic import BaseModel


class TrimRequest(BaseModel):
    filename: str
    start: float
    end: float


class ResizeRequest(BaseModel):
    filename: str
    ratio: str


class EditRequest(BaseModel):
    filename: str
    filter_name: str = "none"
    text: str = ""
    text_position: str = "bottom"
    music: str | None = None
    music_volume: float = 0.5


class MergeRequest(BaseModel):
    filenames: list[str]


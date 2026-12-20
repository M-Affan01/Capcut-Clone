from fastapi import APIRouter

from app.models.video_models import EditRequest, MergeRequest, ResizeRequest, TrimRequest
from app.services import video_service
from app.views.response_views import file_view

router = APIRouter(tags=["Edit"])


@router.post("/trim")
def trim_video(req: TrimRequest):
    return file_view(video_service.trim(req.filename, req.start, req.end))


@router.post("/resize")
def resize_video(req: ResizeRequest):
    return file_view(video_service.resize(req.filename, req.ratio))


@router.post("/edit")
def edit_video(req: EditRequest):
    return file_view(video_service.edit(req))


@router.post("/merge")
def merge_videos(req: MergeRequest):
    return file_view(video_service.merge(req.filenames))

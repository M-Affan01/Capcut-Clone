from fastapi import APIRouter

from app.services import video_service
from app.services.file_service import get_path
from app.views.response_views import analysis_view, health_view

router = APIRouter(tags=["Analysis"])


@router.get("/analyze/{filename}")
def analyze_video(filename: str):
    info = video_service.read_video_info(get_path(filename))
    return analysis_view(info, video_service.quality_suggestions(info))


@router.get("/health-check/{filename}")
def export_health_check(filename: str, platform: str | None = None):
    return health_view(video_service.health_checks(get_path(filename), platform))

from fastapi import APIRouter

from app.models.project_models import ProjectRequest
from app.services import export_service
from app.views.response_views import project_view

router = APIRouter(tags=["Project"])


@router.post("/export-project")
def export_project(req: ProjectRequest):
    name, width, height = export_service.export_project(req)
    return project_view(name, width, height)

from fastapi import APIRouter

router = APIRouter(tags=["System"])


@router.get("/")
def home():
    return {"message": "Welcome to ClipCraft AI!", "status": "Application is running successfully"}


@router.get("/health")
def health():
    return {"status": "healthy", "application": "ClipCraft AI"}

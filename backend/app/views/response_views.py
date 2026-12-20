"""Shapes of the JSON the API sends back."""


def file_view(name: str, folder: str = "exports") -> dict:
    return {"filename": name, "url": f"/{folder}/{name}"}


def project_view(name: str, width: int, height: int) -> dict:
    return {**file_view(name), "width": width, "height": height}


def analysis_view(info: dict, suggestions: list[str]) -> dict:
    return {**info, "suggestions": suggestions}


def health_view(checks: list[dict]) -> dict:
    has_issue = any(c["status"] == "issue" for c in checks)
    has_warning = any(c["status"] == "warning" for c in checks)
    overall = "issue" if has_issue else "warning" if has_warning else "pass"
    return {"overall": overall, "checks": checks}


def check(name: str, status: str, message: str) -> dict:
    return {"name": name, "status": status, "message": message}

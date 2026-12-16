"""The call to FS TPI's identity-verification services (one POST per check). Pure transport: the rules are in
app/services/verification_service.py. Returns (status, json) or None when the service cannot be reached or does not
answer JSON. The number being checked is never logged."""

import json
from pathlib import Path

import httpx

from app.core.config import settings

_ENV = {
    "PAN": lambda: settings.tpi_pan_url,
    "GSTIN": lambda: settings.tpi_gstin_url,
    "AADHAAR": lambda: settings.tpi_aadhaar_url,
    "UDYAM": lambda: settings.tpi_udyam_url,
    "BANK": lambda: settings.tpi_bank_url,
}


def _file_urls() -> dict:
    """The checks' URLs from the JSON file, read on every call so an edit applies at once. Missing or unreadable: none."""
    try:
        data = json.loads(Path(settings.verification_services_file).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return {str(k).upper(): v for k, v in data.items() if isinstance(v, str)} if isinstance(data, dict) else {}


def url_of(check: str) -> str:
    url = (_file_urls().get(check) or _ENV[check]()).strip()
    return url if url.startswith(("http://", "https://")) else ""


def available() -> list[str]:
    return [check for check in _ENV if url_of(check)]


def call(check: str, body: dict) -> tuple[int, object] | None:
    url = url_of(check)
    if not url:
        return None
    try:
        response = httpx.post(url, json=body, headers={"Accept": "application/json"}, timeout=settings.tpi_timeout_seconds)
        return response.status_code, response.json()
    except (httpx.HTTPError, ValueError):
        return None

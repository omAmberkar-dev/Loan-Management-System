"""The call to FS TPI's identity-verification services (one POST per check). Pure transport: the rules are in
app/services/verification_service.py. Returns (status, json) or None when the service cannot be reached or does not
answer JSON. The number being checked is never logged."""

import httpx

from app.core.config import settings

_URLS = {
    "PAN": lambda: settings.tpi_pan_url,
    "GSTIN": lambda: settings.tpi_gstin_url,
    "AADHAAR": lambda: settings.tpi_aadhaar_url,
    "UDYAM": lambda: settings.tpi_udyam_url,
    "BANK": lambda: settings.tpi_bank_url,
}


def url_of(check: str) -> str:
    url = _URLS[check]().strip()
    return url if url.startswith(("http://", "https://")) else ""


def available() -> list[str]:
    return [check for check in _URLS if url_of(check)]


def call(check: str, body: dict) -> tuple[int, object] | None:
    url = url_of(check)
    if not url:
        return None
    try:
        response = httpx.post(url, json=body, headers={"Accept": "application/json"}, timeout=settings.tpi_timeout_seconds)
        return response.status_code, response.json()
    except (httpx.HTTPError, ValueError):
        return None

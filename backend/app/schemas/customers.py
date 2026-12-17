"""Request models for /customers.

The customer record itself is passed through as JSON (a dict). Its fields are fixed by SAP's CUSTOMER service, which is
not published yet, so they are not repeated here. Give the record a typed model once that service's entity exists.
"""

from typing import Any

from pydantic import BaseModel, Field


class SaveCustomerRequest(BaseModel):
    payload: dict[str, Any]
    # The ETag the screen read (SAP_LAST_CHANGED_AT), sent back so SAP can refuse a stale write. None when creating.
    version: str | int | None = None


class ActionRequest(BaseModel):
    remark: str = Field(default="", max_length=500)
    version: str | int | None = None

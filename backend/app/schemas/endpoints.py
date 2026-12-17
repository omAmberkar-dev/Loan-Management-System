"""Shapes for /api/admin/endpoints. Field names are camelCase on the wire, as the admin screen reads them."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel


class _Wire(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class EndpointRow(_Wire):
    endpoint_id: str
    route: str
    is_active: bool
    kind: Literal["odata", "external", "other"]
    version: str = ""  # SAP's ETag for the row, sent back on an edit or a delete


class MissingEndpoint(_Wire):
    """An address the application needs that is not in the map yet, with the one it would start from."""

    endpoint_id: str
    route: str
    purpose: str


class EndpointListResponse(_Wire):
    endpoints: list[EndpointRow]
    missing: list[MissingEndpoint] = []


class EndpointCreateRequest(_Wire):
    endpoint_id: str = Field(min_length=1, max_length=5, pattern=r"^[A-Za-z0-9_.\-]+$")
    route: str = Field(min_length=1, max_length=1028)
    is_active: bool = True


class EndpointUpdateRequest(_Wire):
    route: str = Field(min_length=1, max_length=1028)
    is_active: bool
    version: str = Field(min_length=1, max_length=200)


class EndpointDeleteRequest(_Wire):
    version: str = Field(min_length=1, max_length=200)

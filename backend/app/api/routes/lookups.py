"""Routes for /lookups: the drop-down lists the forms read from SAP."""

from fastapi import APIRouter

from app.controllers import lookups_controller as c
from app.schemas.lookups import LookupResponse

router = APIRouter(prefix="/lookups", tags=["lookups"])

router.add_api_route("/{name}", c.get_lookup, methods=["GET"], response_model=LookupResponse, summary="One drop-down list from SAP")

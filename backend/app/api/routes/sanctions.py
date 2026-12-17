"""Routes for /sanctions: the maker saves and submits a sanction, the checker approves it (SAP creates the Facility) or
pushes it back; the maker edits a pushed back one."""

from fastapi import APIRouter

from app.controllers import sanctions_controller as c
from app.schemas.sanctions import (
    SanctionApproveResponse,
    SanctionCreateResponse,
    SanctionForm,
    SanctionListResponse,
    SanctionRow,
)

router = APIRouter(prefix="/sanctions", tags=["sanctions"])

router.add_api_route(
    "", c.list_sanctions, methods=["GET"], response_model=SanctionListResponse,
    summary="List the sanctions saved in SAP",
)
router.add_api_route(
    "", c.create_sanction, methods=["POST"], status_code=201, response_model=SanctionCreateResponse,
    summary="Save a sanction in SAP and submit it for approval (the maker)",
)
router.add_api_route(
    "/actions/approve", c.approve_sanctions, methods=["POST"], response_model=SanctionApproveResponse,
    summary="Approve (the checker): SAP creates the Facility, the sanction is marked approved",
)
router.add_api_route(
    "/{sanction_id}", c.get_sanction, methods=["GET"], response_model=SanctionForm,
    summary="One saved sanction in the form's shape, for Edit",
)
router.add_api_route(
    "/{sanction_id}", c.update_sanction, methods=["PUT"], response_model=SanctionRow,
    summary="Save the maker's edit of a draft or pushed back sanction and submit it again",
)
router.add_api_route(
    "/{sanction_id}/actions/pushback", c.push_back_sanction, methods=["POST"], response_model=SanctionRow,
    summary="Push back (the checker): send a submitted sanction back to the maker, with the reason",
)

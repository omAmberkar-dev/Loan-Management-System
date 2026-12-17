"""Routes for /drawdowns: the maker saves and submits a drawdown, the checker approves it (SAP creates the loan) or
pushes it back; the maker edits a pushed back one."""

from fastapi import APIRouter

from app.controllers import drawdowns_controller as c
from app.schemas.drawdowns import (
    DrawdownApproveResponse,
    DrawdownCreateResponse,
    DrawdownForm,
    DrawdownListResponse,
    DrawdownRow,
)

router = APIRouter(prefix="/drawdowns", tags=["drawdowns"])

router.add_api_route(
    "", c.list_drawdowns, methods=["GET"], response_model=DrawdownListResponse,
    summary="List the drawdowns saved in SAP",
)
router.add_api_route(
    "", c.create_drawdown, methods=["POST"], status_code=201, response_model=DrawdownCreateResponse,
    summary="Save a drawdown in SAP and submit it for approval (the maker)",
)
router.add_api_route(
    "/actions/approve", c.approve_drawdowns, methods=["POST"], response_model=DrawdownApproveResponse,
    summary="Approve (the checker): SAP creates the loan, the drawdown is marked approved",
)
router.add_api_route(
    "/{drawdown_id}", c.get_drawdown, methods=["GET"], response_model=DrawdownForm,
    summary="One saved drawdown in the form's shape, for Edit",
)
router.add_api_route(
    "/{drawdown_id}", c.update_drawdown, methods=["PUT"], response_model=DrawdownRow,
    summary="Save the maker's edit of a draft or pushed back drawdown and submit it again",
)
router.add_api_route(
    "/{drawdown_id}/actions/pushback", c.push_back_drawdown, methods=["POST"], response_model=DrawdownRow,
    summary="Push back (the checker): send a submitted drawdown back to the maker, with the reason",
)

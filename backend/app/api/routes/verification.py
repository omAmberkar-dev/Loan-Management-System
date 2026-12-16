"""Routes for /verification: which checks are set up, and one check of a PAN, GSTIN, Aadhaar, Udyam or bank account number."""

from fastapi import APIRouter

from app.controllers import verification_controller
from app.schemas.verification import ServicesResponse

router = APIRouter(prefix="/verification", tags=["verification"])

router.add_api_route("", verification_controller.verify, methods=["POST"], summary="Verify a number through FS TPI")
router.add_api_route("/services", verification_controller.available, methods=["GET"], response_model=ServicesResponse, summary="Checks that are set up")

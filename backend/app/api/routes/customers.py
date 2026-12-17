"""Routes for /customers: the register, one customer, its status history, create, update and workflow actions."""

from fastapi import APIRouter

from app.controllers import customers_controller as c

router = APIRouter(prefix="/customers", tags=["customers"])

router.add_api_route("", c.list_customers, methods=["GET"], summary="The customer register")
router.add_api_route("", c.create_customer, methods=["POST"], summary="Create a customer as a draft")
router.add_api_route("/{customer_no}", c.get_customer, methods=["GET"], summary="One customer")
router.add_api_route("/{customer_no}", c.update_customer, methods=["PATCH"], summary="Change a customer while it is editable")
router.add_api_route("/{customer_no}/history", c.get_history, methods=["GET"], summary="Status history of a customer")
router.add_api_route("/{customer_no}/actions/{action}", c.run_action, methods=["POST"], summary="Run a workflow action (submit, approve, ...)")

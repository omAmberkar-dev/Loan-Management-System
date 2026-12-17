"""Request handlers for /customers. Read the request, check the session, call the service."""

from fastapi import Request

from app.controllers.auth_controller import _token
from app.schemas.customers import ActionRequest, SaveCustomerRequest
from app.services import auth_service, customer_service
from app.utils.errors import ForbiddenError


def _user(request: Request) -> dict:
    return auth_service.require_user(_token(request))


def _require(user: dict, area: str, *actions: str) -> None:
    # The screen already hides what a user may not do. This stops a direct call; SAP makes the real decision.
    if not any(auth_service.has_grant(user["grants"], area, action) for action in actions):
        raise ForbiddenError("You do not have access to customers.")


def list_customers(request: Request) -> dict:
    user = _user(request)
    _require(user, "customer", "view")
    return customer_service.list_customers(user)


def get_customer(customer_no: str, request: Request) -> dict:
    user = _user(request)
    _require(user, "customer", "view")
    return customer_service.get_customer(user, customer_no)


def get_history(customer_no: str, request: Request) -> dict:
    user = _user(request)
    _require(user, "customer", "view")
    return customer_service.get_history(user, customer_no)


def create_customer(body: SaveCustomerRequest, request: Request) -> dict:
    user = _user(request)
    _require(user, "customer", "create")
    return customer_service.save_customer(user, None, body.payload, None)


def update_customer(customer_no: str, body: SaveCustomerRequest, request: Request) -> dict:
    user = _user(request)
    _require(user, "customer", "edit")
    return customer_service.save_customer(user, customer_no, body.payload, body.version)


def run_action(customer_no: str, action: str, body: ActionRequest, request: Request) -> dict:
    user = _user(request)
    _require(user, "customer", "view")
    return customer_service.run_action(user, customer_no, action, body.remark, body.version)

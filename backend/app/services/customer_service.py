"""Customers. Every customer lives in SAP (CUSTOMER service, entity set Customers). This module stores nothing.

The calls below are the ones the Customers screen makes. Each will become one OData call to the CUSTOMER service
(see .docs/design/ODATA_SERVICES.md): list and read with paging, create and update with an ETag, and one named action
per workflow step (submit, cancel, approve, pushBack, reject). SAP decides the status, the allowed actions and the
maker-checker rule. Until that service is published, every call answers 503 with a plain message.
"""

from app.utils.errors import ServiceUnavailableError

NOT_PUBLISHED = "Customer data comes from the SAP CUSTOMER service, which is not published yet."


def _not_published() -> ServiceUnavailableError:
    return ServiceUnavailableError(NOT_PUBLISHED, {"code": "sap_service_unavailable", "service": "CUSTOMER"})


def list_customers(actor: dict) -> dict:
    raise _not_published()


def get_customer(actor: dict, customer_no: str) -> dict:
    raise _not_published()


def get_history(actor: dict, customer_no: str) -> dict:
    raise _not_published()


def save_customer(actor: dict, customer_no: str | None, payload: dict, version: str | int | None) -> dict:
    raise _not_published()


def run_action(actor: dict, customer_no: str, action: str, remark: str, version: str | int | None) -> dict:
    raise _not_published()

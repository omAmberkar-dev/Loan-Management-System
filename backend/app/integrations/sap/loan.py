"""The LMS loan OData V4 service (entity sets Sanctions, table ZFS_LMSW_T025, and Drawdowns, table ZFS_LMSW_T026).

SAP owns the process. A create saves the row as Draft; the bound actions move it on: submit (the maker), pushBack, approve,
reject (the checker), cancel. Approve creates the Facility (a sanction) or the loan (a drawdown) in SAP and records its number
on the row. Status is read-only: only those actions change it. This module only maps the form onto the service's properties,
the row back onto the screen's shape, and names the actions.

Unconfirmed against SAP: the one-letter codes for the flags and the interest type are a first guess. Each is one line here.
"""

import re
from decimal import Decimal, InvalidOperation

# Amounts travel as strings, so no precision is lost (OData V4 IEEE754Compatible).
JSON_TYPE = "application/json;IEEE754Compatible=true"

# SAP's status codes (the loan service's behaviour): draft, submitted, pushed back, approved, rejected, cancelled.
STATUS_DRAFT, STATUS_SUBMITTED, STATUS_PUSHED_BACK = "001", "002", "003"
STATUS_APPROVED, STATUS_REJECTED, STATUS_CANCELLED = "004", "005", "006"
# The screen's three tabs, and the stage shown on the row.
_STAGES = {
    1: ("pending", "Draft"), 2: ("pending", "Submitted"), 3: ("pending", "Pushed back"),
    4: ("approved", "Approved"), 5: ("rejected", "Rejected"), 6: ("rejected", "Cancelled"),
}
STATUS_CODES = {
    "pending": (STATUS_DRAFT, STATUS_SUBMITTED, STATUS_PUSHED_BACK),
    "approved": (STATUS_APPROVED,),
    "rejected": (STATUS_REJECTED, STATUS_CANCELLED),
}
ACTOR_LENGTH = 40  # the actions' ActorId

INTEREST_TYPE_CODES = {"fixed": "FX", "floating": "FL"}
YES, NO = "Y", "N"
FLAG_ON = "X"


def key_suffix(company_code: str, sanction_id: str) -> str:
    """What follows the Sanctions address to name one row."""
    quote = lambda v: v.replace("'", "''")  # noqa: E731
    return f"(CompanyCode='{quote(company_code)}',SanctionId='{quote(sanction_id)}')"


def drawdown_key_suffix(company_code: str, drawdown_id: str) -> str:
    """What follows the Drawdowns address to name one row."""
    quote = lambda v: v.replace("'", "''")  # noqa: E731
    return f"(CompanyCode='{quote(company_code)}',DrawdownId='{quote(drawdown_id)}')"


def _stage(code: str | None) -> tuple[str, str]:
    try:
        return _STAGES.get(int(str(code or "").strip() or 1), ("pending", "Draft"))
    except ValueError:
        return ("pending", "Draft")


def status_name(code: str | None) -> str:
    """pending, approved or rejected, from the row's status code (blank or unknown reads as pending)."""
    return _stage(code)[0]


def stage_name(code: str | None) -> str:
    """Draft, Submitted, Pushed back, Approved, Rejected or Cancelled."""
    return _stage(code)[1]


def allowed_actions(code: str | None) -> list[str]:
    """The buttons a row offers, as SAP enables them: edit while Draft or Pushed back, push back and approve while
    Submitted. SAP checks each again (and the maker-checker rule) when it is used."""
    text = str(code or "").strip() or STATUS_DRAFT
    code = text.zfill(3) if text.isdigit() else text  # SAP may send the code without its leading zeros
    if code in (STATUS_DRAFT, STATUS_PUSHED_BACK):
        return ["edit"]
    if code == STATUS_SUBMITTED:
        return ["pushback", "approve"]
    return []


def action_name(route: str, action: str) -> str:
    """The qualified name of a bound action of the service at `route`, as SAP's OData V4 names it."""
    found = re.search(r"/srvd_a2x/sap/([^/]+)/(\d+)/", route)
    return f"com.sap.gateway.srvd_a2x.{found[1]}.v{found[2]}.{action}" if found else f"SAP__self.{action}"


def actor(user: str, remark: str = "") -> dict:
    """The parameter every workflow action takes: who acts, and a remark. SAP requires both to be sent, so a blank remark
    goes as an empty string."""
    return {"ActorId": (user or "")[:ACTOR_LENGTH], "Remark": remark.strip()[:255]}


def _text(value) -> str:
    return "" if value is None else str(value).strip()


def _amount(value) -> str:
    """A decimal as text, kept exact. A blank or bad value is zero."""
    try:
        return format(Decimal(_text(value) or "0").normalize(), "f")
    except InvalidOperation:
        return "0"


def build_row(body, *, created_by: str) -> dict:
    """The Sanctions create body. Optional values that are blank are left out, so SAP applies its own defaults."""
    row: dict = {
        "CompanyCode": body.company_code.strip(),
        "CustomerId": body.customer_id.strip(),
        "ProductType": body.product_type.strip()[:3],
        "ProductCategory": body.product_category,
        "StartDate": body.start_date.isoformat(),
        "LimitAmount": _amount(body.limit_amount),
        "Currency": "INR",
        "Incremental": FLAG_ON if body.incremental else "",
        "IsSecured": YES if body.is_secured else NO,
        "CreatedBy": created_by[:ACTOR_LENGTH],
    }
    if body.end_date:
        row["EndDate"] = body.end_date.isoformat()
    for prop, value in (
        ("PenalChargeRate", body.penal_charges), ("AdditionalInterestRate", body.add_interest),
        ("IssueInterestRate", body.issue_interest), ("FaceValue", body.face_value),
        ("RedemptionPrincipal", body.redemption_principal),
    ):
        if _text(value):
            row[prop] = _amount(value)
    for prop, value in (
        ("GstNumber", body.gst_number), ("Isin", body.isin), ("InterestCalculationMethod", body.int_calc),
        ("InterestFrequency", body.int_freq), ("Remark", body.remarks),
    ):
        if _text(value):
            row[prop] = _text(value)
    if body.issue_start:
        row["IssueStartDate"] = body.issue_start.isoformat()
    if body.issue_end:
        row["IssueEndDate"] = body.issue_end.isoformat()
    if _text(body.interest_type):
        row["InterestType"] = INTEREST_TYPE_CODES.get(_text(body.interest_type).lower(), _text(body.interest_type)[:2])
    return row


# Fixed when the row is created: SAP refuses them in an update.
_CREATE_ONLY = ("CompanyCode", "CustomerId", "ProductType", "CreatedBy")
_OPTIONAL_AMOUNTS = ("PenalChargeRate", "AdditionalInterestRate", "IssueInterestRate", "FaceValue", "RedemptionPrincipal")
_OPTIONAL_TEXTS = ("GstNumber", "Isin", "InterestCalculationMethod", "InterestFrequency", "Remark", "InterestType")
_OPTIONAL_DATES = ("EndDate", "IssueStartDate", "IssueEndDate")


def build_update(body) -> dict:
    """The Sanctions update body: the create body without the fields fixed at create. A field the maker cleared is
    cleared in SAP too (blank text, zero amount, no date)."""
    row = {k: v for k, v in build_row(body, created_by="").items() if k not in _CREATE_ONLY}
    for prop in _OPTIONAL_AMOUNTS:
        row.setdefault(prop, "0")
    for prop in _OPTIONAL_TEXTS:
        row.setdefault(prop, "")
    for prop in _OPTIONAL_DATES:
        row.setdefault(prop, None)
    return row


_INTEREST_TYPE_NAMES = {v: k for k, v in INTEREST_TYPE_CODES.items()}


def _form_amount(value) -> str:
    text = _amount(value)
    return "" if text == "0" else text


def draft_of(raw: dict) -> dict:
    """One Sanctions row as the screen's form (for Edit)."""
    return {
        "companyCode": _text(raw.get("CompanyCode")),
        "customerId": _text(raw.get("CustomerId")),
        "productType": _text(raw.get("ProductType")),
        "productCategory": "DEB" if _text(raw.get("ProductCategory")).upper().startswith("DEB") else "LOAN",
        "startDate": _date(raw.get("StartDate")),
        "endDate": _date(raw.get("EndDate")),
        "limitAmount": _form_amount(raw.get("LimitAmount")),
        "penalCharges": _form_amount(raw.get("PenalChargeRate")),
        "addInterest": _form_amount(raw.get("AdditionalInterestRate")),
        "incremental": _text(raw.get("Incremental")) == FLAG_ON,
        "interestType": _INTEREST_TYPE_NAMES.get(_text(raw.get("InterestType")), _text(raw.get("InterestType"))),
        "isSecured": _text(raw.get("IsSecured")) == YES,
        "gstNumber": _text(raw.get("GstNumber")),
        "isin": _text(raw.get("Isin")),
        "issueStart": _date(raw.get("IssueStartDate")),
        "issueEnd": _date(raw.get("IssueEndDate")),
        "issueInterest": _form_amount(raw.get("IssueInterestRate")),
        "faceValue": _form_amount(raw.get("FaceValue")),
        "intCalc": _text(raw.get("InterestCalculationMethod")),
        "intFreq": _text(raw.get("InterestFrequency")),
        "redemptionPrincipal": _form_amount(raw.get("RedemptionPrincipal")),
        "remarks": _text(raw.get("Remark")),
    }


def _date(value) -> str:
    text = _text(value)
    return "" if text.startswith("0000") else text


def read_row(raw: dict) -> dict:
    """One Sanctions row as the screen's Sanction, with the buttons its status offers."""
    status = status_name(raw.get("Status"))
    try:
        limit = float(_amount(raw.get("LimitAmount")))
    except ValueError:
        limit = 0.0
    return {
        "sanctionId": _text(raw.get("SanctionId")),
        "companyCode": _text(raw.get("CompanyCode")),
        "customer": _text(raw.get("CustomerId")),
        "customerName": "",
        "productCategory": "DEB" if _text(raw.get("ProductCategory")).upper().startswith("DEB") else "LOAN",
        "limitAmount": limit,
        "currency": _text(raw.get("Currency")) or "INR",
        "startDate": _date(raw.get("StartDate")),
        "endDate": _date(raw.get("EndDate")),
        "status": status,
        "stage": stage_name(raw.get("Status")),
        "dealNumber": _text(raw.get("DealNumber")),
        "remark": _text(raw.get("Remark")),
        "allowedActions": allowed_actions(raw.get("Status")),
    }


def read_drawdown(raw: dict) -> dict:
    """One Drawdowns row as the screen's Drawdown, with the buttons its status offers."""
    status = status_name(raw.get("Status"))
    try:
        amount = float(_amount(raw.get("DrawdownAmount")))
        rate = float(_amount(raw.get("InterestRate")))
    except ValueError:
        amount, rate = 0.0, 0.0
    return {
        "drawdownId": _text(raw.get("DrawdownId")),
        "sanctionId": _text(raw.get("SanctionId")),
        "companyCode": _text(raw.get("CompanyCode")),
        "amount": amount,
        "currency": _text(raw.get("Currency")) or "INR",
        "rate": rate,
        "startDate": _date(raw.get("StartDate")),
        "endDate": _date(raw.get("EndDate")),
        "status": status,
        "stage": stage_name(raw.get("Status")),
        "dealNumber": _text(raw.get("DealNumber")),
        "remark": _text(raw.get("Remark")),
        "allowedActions": allowed_actions(raw.get("Status")),
    }


def build_drawdown_row(body, *, currency: str, product_type: str, created_by: str) -> dict:
    """The Drawdowns create body, with the form's terms. The product type and currency are the sanction's.
    Blank optional values are left out."""
    row: dict = {
        "CompanyCode": body.company_code.strip(),
        "SanctionId": body.sanction_id.strip(),
        "ProductType": product_type.strip()[:3],
        "Currency": currency or "INR",
        "StartDate": body.start_date.isoformat(),
        "EndDate": body.end_date.isoformat(),
        "DrawdownAmount": _amount(body.amount),
        "InterestCategory": body.interest_category,
        "InterestRate": _amount(body.rate),
        "InterestCalculationMethod": body.calc_method,
        "InterestFrequency": MONTHLY,
        "PrincipalRepaymentType": body.repayment_type,
        "MonthEnd": MONTH_END_YES if body.month_end else MONTH_END_NO,
        "CreatedBy": created_by[:ACTOR_LENGTH],
    }
    if body.repayment_freq:
        row["PrincipalRepaymentFrequency"] = body.repayment_freq
    if _text(body.remarks):
        row["Remark"] = _text(body.remarks)
    return row


_DRAWDOWN_CREATE_ONLY = ("CompanyCode", "SanctionId", "ProductType", "CreatedBy", "Currency")


def build_drawdown_update(body) -> dict:
    """The Drawdowns update body: the create body without the fields fixed at create; cleared fields are cleared."""
    row = {k: v for k, v in build_drawdown_row(body, currency="", product_type="", created_by="").items()
           if k not in _DRAWDOWN_CREATE_ONLY}
    row.setdefault("PrincipalRepaymentFrequency", "")
    row.setdefault("Remark", "")
    return row


def drawdown_draft_of(raw: dict) -> dict:
    """One Drawdowns row as the screen's form (for Edit)."""
    return {
        "sanctionId": _text(raw.get("SanctionId")),
        "companyCode": _text(raw.get("CompanyCode")),
        "amount": _form_amount(raw.get("DrawdownAmount")),
        "startDate": _date(raw.get("StartDate")),
        "endDate": _date(raw.get("EndDate")),
        "repaymentType": _text(raw.get("PrincipalRepaymentType")),
        "repaymentFreq": _text(raw.get("PrincipalRepaymentFrequency")),
        "interestCategory": _text(raw.get("InterestCategory")),
        "rate": _form_amount(raw.get("InterestRate")),
        "calcMethod": _text(raw.get("InterestCalculationMethod")),
        "monthEnd": _text(raw.get("MonthEnd")) == MONTH_END_YES,
        "remarks": _text(raw.get("Remark")),
    }


MONTHLY = "01"  # every drawdown's interest is monthly
MONTH_END_YES, MONTH_END_NO = "01", "02"

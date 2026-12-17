"""Shapes for /api/sanctions. Field names are camelCase on the wire, as the form sends them."""

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator
from pydantic.alias_generators import to_camel


class _Wire(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class SanctionCreateRequest(_Wire):
    """The Create sanction form, as the maker fills it. Optional fields may be blank."""

    company_code: str = Field(min_length=1, max_length=4)
    customer_id: str = Field(min_length=1, max_length=10)
    product_type: str = Field(min_length=1, max_length=10)
    product_category: Literal["LOAN", "DEB"]
    start_date: date
    end_date: date | None = None
    limit_amount: float = Field(gt=0, lt=1e15)
    penal_charges: str = Field(default="", max_length=20)
    add_interest: str = Field(default="", max_length=20)
    incremental: bool = False
    interest_type: str = Field(default="", max_length=10)
    is_secured: bool = False
    gst_number: str = Field(default="", max_length=20)
    isin: str = Field(default="", max_length=12)
    issue_start: date | None = None
    issue_end: date | None = None
    issue_interest: str = Field(default="", max_length=20)
    face_value: str = Field(default="", max_length=20)
    int_calc: str = Field(default="", max_length=10)
    int_freq: str = Field(default="", max_length=10)
    redemption_principal: str = Field(default="", max_length=20)
    remarks: str = Field(default="", max_length=255)

    @field_validator("end_date", "issue_start", "issue_end", mode="before")
    @classmethod
    def _blank_date(cls, value):
        return None if value in ("", None) else value


class SanctionCreateResponse(_Wire):
    sanction_id: str
    company_code: str
    messages: list[str] = []


class SanctionApproveItem(_Wire):
    sanction_id: str = Field(min_length=1, max_length=13)
    company_code: str = Field(min_length=1, max_length=4)


class SanctionApproveRequest(_Wire):
    sanctions: list[SanctionApproveItem] = Field(min_length=1, max_length=50)


class SanctionApproveResult(_Wire):
    sanction_id: str
    company_code: str
    facility_number: str = ""  # the SAP Facility made at approval
    activity_category: str = ""  # SAP's answer to Settle: 20 once settled
    already_settled: bool = False


class SanctionApproveResponse(_Wire):
    results: list[SanctionApproveResult]


class SanctionRow(_Wire):
    """One row of the sanction list, as the screen shows it."""

    sanction_id: str
    company_code: str
    customer: str
    customer_name: str = ""
    product_category: Literal["LOAN", "DEB"]
    limit_amount: float
    currency: str
    start_date: str
    end_date: str
    status: Literal["pending", "approved", "rejected"]
    stage: str = ""  # SAP's step: Draft, Submitted, Pushed back, Approved, Rejected, Cancelled
    deal_number: str = ""
    remark: str = ""
    allowed_actions: list[str] = []


class SanctionListResponse(_Wire):
    sanctions: list[SanctionRow]


class SanctionForm(_Wire):
    """One saved sanction in the form's shape, for Edit. Amounts are text, as the form holds them."""

    company_code: str
    customer_id: str
    product_type: str
    product_category: Literal["LOAN", "DEB"]
    start_date: str
    end_date: str
    limit_amount: str
    penal_charges: str
    add_interest: str
    incremental: bool
    interest_type: str
    is_secured: bool
    gst_number: str
    isin: str
    issue_start: str
    issue_end: str
    issue_interest: str
    face_value: str
    int_calc: str
    int_freq: str
    redemption_principal: str
    remarks: str


class PushBackRequest(_Wire):
    """The checker's reason for sending the record back to the maker."""

    remarks: str = Field(min_length=1, max_length=255)

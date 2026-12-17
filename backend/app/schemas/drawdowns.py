"""Shapes for /api/drawdowns. Field names are camelCase on the wire, as the screen reads them."""

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel


class _Wire(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class DrawdownRow(_Wire):
    """One row of the drawdown list, as the screen shows it."""

    drawdown_id: str
    sanction_id: str
    company_code: str
    amount: float
    currency: str
    rate: float
    start_date: str
    end_date: str
    status: Literal["pending", "approved", "rejected"]
    stage: str = ""  # SAP's step: Draft, Submitted, Pushed back, Approved, Rejected, Cancelled
    deal_number: str = ""
    remark: str = ""
    allowed_actions: list[str] = []


class DrawdownListResponse(_Wire):
    drawdowns: list[DrawdownRow]


class DrawdownForm(_Wire):
    """One saved drawdown in the form's shape, for Edit. Amounts are text, as the form holds them."""

    sanction_id: str
    company_code: str
    amount: str
    start_date: str
    end_date: str
    repayment_type: str
    repayment_freq: str
    interest_category: str
    rate: str
    calc_method: str
    month_end: bool
    remarks: str


class DrawdownCreateRequest(_Wire):
    """The New drawdown form, as the maker fills it. The company code comes with the chosen sanction."""

    sanction_id: str = Field(min_length=1, max_length=13)
    company_code: str = Field(min_length=1, max_length=4)
    amount: float = Field(gt=0, lt=1e15)
    start_date: date
    end_date: date
    repayment_type: str = Field(min_length=1, max_length=2)
    repayment_freq: str = Field(default="", max_length=2)
    interest_category: str = Field(min_length=1, max_length=1)
    rate: float = Field(gt=0, lt=100)
    calc_method: str = Field(min_length=1, max_length=1)
    month_end: bool = False
    remarks: str = Field(default="", max_length=255)


class DrawdownCreateResponse(_Wire):
    drawdown_id: str
    company_code: str


class DrawdownApproveItem(_Wire):
    drawdown_id: str = Field(min_length=1, max_length=13)
    company_code: str = Field(min_length=1, max_length=4)


class DrawdownApproveRequest(_Wire):
    drawdowns: list[DrawdownApproveItem] = Field(min_length=1, max_length=50)


class DrawdownApproveResult(_Wire):
    drawdown_id: str
    company_code: str
    loan_number: str = ""  # the SAP loan made at approval
    already_approved: bool = False


class DrawdownApproveResponse(_Wire):
    results: list[DrawdownApproveResult]

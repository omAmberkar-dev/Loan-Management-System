"""The SAP Interest Rate Instrument (the drawdown's loan) the checker's Approve creates: one POST to the TRM interest
rate OData V4 service, then its bound action Settle.

The contract follows the Loans Against Securities reference: key CompanyCode and FinancialTransaction (SAP numbers it);
required CompanyCode, ProductType, TransactionType, Partner, Currency, StartTerm and NominalAmount; also ContractDate,
EndTerm, ValuationClass, InterestRate and InterestCalcMethod. FacilityCompanyCode and Facility link the loan to the
sanction's facility. SAP refuses a loan on a facility that is not settled.

Not sent yet: the principal repayment schedule (instalment or EMI structure) and the interest frequency on the interest
condition. Both are separate calls in the reference; until they are added a loan is created with SAP's final repayment
and interest at the end of the term.
"""

from datetime import date

SETTLE_ACTION = "com.sap.gateway.srvd_a2x.zfs_sd_trmirate.v0001.Settle"
TRANSACTION_TYPE = "100"
VALUATION_CLASS = "006"  # general valuation class (long term), as the facility


def settle_suffix(company_code: str, number: str) -> str:
    """What follows the loan address to settle one loan."""
    key = lambda v: v.replace("'", "''")  # noqa: E731
    return f"(CompanyCode='{key(company_code)}',FinancialTransaction='{key(number)}')/{SETTLE_ACTION}"


def build_payload(
    *, company_code: str, product_type: str, partner: str, currency: str, start: date, end: date | None,
    amount: float, rate: float, calc_method: str, facility: str, today: date,
) -> dict:
    """The create body. SAP refuses a term that starts before its contract date, so a backdated drawdown is contracted
    on its own start date."""
    return {
        "CompanyCode": company_code,
        "ProductType": product_type,
        "TransactionType": TRANSACTION_TYPE,
        "Partner": partner,
        "ContractDate": min(start, today).isoformat(),
        "Currency": currency,
        "StartTerm": start.isoformat(),
        **({"EndTerm": end.isoformat()} if end else {}),
        "NominalAmount": amount,
        "InterestRate": rate,
        "InterestCalcMethod": calc_method,
        "ValuationClass": VALUATION_CLASS,
        "FacilityCompanyCode": company_code,
        "Facility": facility,
    }

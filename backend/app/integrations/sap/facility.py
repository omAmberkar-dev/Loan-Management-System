"""The SAP Facility (the sanction) the Create sanction button makes: one POST to the TRM facility OData V4 service.

SAP owns the creation rules and numbers the facility (FinancialTransaction). This module only maps the form onto the
service's contract. The contract follows the Loans Against Securities reference: key CompanyCode and
FinancialTransaction (SAP computes it); required CompanyCode, ProductType, TransactionType, Partner, StartTerm and
Currency; optional ContractDate, EndTerm, CreditLineValidFrom, CreditLineAmount and ValuationClass. Dates travel as
YYYY-MM-DD and the amount as a JSON number.

The service accepts no penal charge, interest, debenture, collateral or fee property, so those form fields do not
travel on this call. They need another SAP object before they can be saved.
"""

from datetime import date


# The facility is always a LAS / 100 facility: the service accepts only the FAC and LAS product types, and the
# form's own product type (20A, 20B, ...) is not one of them.
PRODUCT_TYPE = "LAS"
TRANSACTION_TYPE = "100"
CURRENCY = "INR"
# General valuation class 006 (long term). Left out, SAP looks for a derivation procedure and may refuse the facility.
VALUATION_CLASS = "006"


# The facility's bound action Settle (contract becomes settled). SAP answers T4/018 "Settlement already carried out"
# to a second settlement, which is the outcome wanted, so it counts as settled.
SETTLE_ACTION = "com.sap.gateway.srvd_a2x.zfs_sd_trmfac.v0001.Settle"
ALREADY_SETTLED = "T4/018"


def settle_suffix(company_code: str, number: str) -> str:
    """What follows the Facility address to settle one facility."""
    key = lambda v: v.replace("'", "''")  # noqa: E731
    return f"(CompanyCode='{key(company_code)}',FinancialTransaction='{key(number)}')/{SETTLE_ACTION}"


def build_payload(
    *, company_code: str, partner: str, start: date, end: date | None, amount: float, currency: str = CURRENCY
) -> dict:
    """The Facility create body. The start date is the term start, contract date and credit line validity."""
    return {
        "CompanyCode": company_code,
        "ProductType": PRODUCT_TYPE,
        "TransactionType": TRANSACTION_TYPE,
        "Partner": partner,
        "ContractDate": start.isoformat(),
        "StartTerm": start.isoformat(),
        **({"EndTerm": end.isoformat()} if end else {}),
        "Currency": currency,
        "CreditLineValidFrom": start.isoformat(),
        "CreditLineAmount": amount,
        "ValuationClass": VALUATION_CLASS,
    }

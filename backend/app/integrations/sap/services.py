"""The SAP OData lists the screens read, by name. One entry per list: which endpoint map id holds its address, and which properties
to show. The address itself is a row of the endpoint map in SAP (table ZFS_LMSW_T010), edited on the admin URL settings page.

`code` and `description` are the OData property names shown as the drop-down value and its text. Only the lists the screens need are
here. The company code and business partner services are OData V2 and their property names are standard SAP ones.
"""

from dataclasses import dataclass

from app.integrations.sap import endpoints as ep


@dataclass(frozen=True)
class LookupService:
    name: str
    epid: str  # the endpoint map id whose Route is the entity set's address
    code: str  # property used as the option's code
    description: str  # property used as the option's text
    odata: str = "v2"  # "v2": rows under d.results. "v4": rows under value.
    filter: str = ""  # optional $filter, e.g. a language
    # Properties a search (?q=) matches on, with "contains". Empty: the list cannot be searched on SAP's side.
    searchable: tuple[str, ...] = ()


_SERVICES: dict[str, LookupService] = {
    s.name: s
    for s in (
        LookupService(
            name="company-codes",
            epid=ep.COMPANY_CODES,
            code="CompanyCode",
            description="CompanyCodeName",
        ),
        LookupService(
            name="business-partners",
            epid=ep.BUSINESS_PARTNERS,
            code="BusinessPartner",
            description="BusinessPartnerFullName",
            searchable=("BusinessPartner", "BusinessPartnerFullName"),
        ),
        LookupService(
            name="product-types",
            epid=ep.PRODUCT_TYPES,
            code="ProductType",
            description="ProductTypeName",
            odata="v4",
        ),
        LookupService(
            name="fee-flow-types",
            epid=ep.FEE_FLOW_TYPES,
            code="FlowType",
            description="FlowTypeName",
            odata="v4",
            filter="ContractType eq '5'",
        ),
    )
}


def get_lookup_service(name: str) -> LookupService | None:
    """The service behind a list name, or None when that list is not registered."""
    return _SERVICES.get(name)


def lookup_names() -> list[str]:
    return sorted(_SERVICES)

"""The SAP OData lists the screens read, by name. One entry per list; nothing else in the backend holds an SAP path.

This is a file for now. Later the same rows will sit in an SAP table (as LAS keeps its service registry), and
`get_lookup_service()` will read them from there. The rest of the backend calls that one function, so the move does not touch
the routes, controllers or screens.

Paths are the ones in the Loans Management System API sheet. `code` and `description` are the OData property
names to show as the drop-down value and its text. Only the lists the screens need are here. product-types is taken from the TRM master service's CDS view (OData V4).
The company code and business partner services exist only as OData V2 in the sheet. Their property names are
standard SAP ones, not yet checked against each service's $metadata, so confirm them on the first live call.
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class LookupService:
    name: str
    path: str  # entity set, as published by SAP
    code: str  # property used as the option's code
    description: str  # property used as the option's text
    odata: str = "v2"  # "v2": rows under d.results. "v4": rows under value.
    filter: str = ""  # optional $filter, e.g. a language


_SERVICES: dict[str, LookupService] = {
    s.name: s
    for s in (
        LookupService(
            name="company-codes",
            path="/sap/opu/odata/sap/API_COMPANYCODE_SRV/A_CompanyCode",
            code="CompanyCode",
            description="CompanyCodeName",
        ),
        LookupService(
            name="business-partners",
            path="/sap/opu/odata/SAP/API_BUSINESS_PARTNER/A_BusinessPartner",
            code="BusinessPartner",
            description="BusinessPartnerFullName",
        ),
        LookupService(
            name="product-types",
            path="/sap/opu/odata4/sap/zfs_sb_trmmaster_o4_api/srvd_a2x/sap/zfs_sd_trmmaster/0001/ProductType",
            code="ProductType",
            description="ProductTypeName",
            odata="v4",
        ),
    )
}


def get_lookup_service(name: str) -> LookupService | None:
    """The service behind a list name, or None when that list is not registered."""
    return _SERVICES.get(name)


def lookup_names() -> list[str]:
    return sorted(_SERVICES)

"""The ids of the addresses the backend calls. Each id is a row of the endpoint map (table ZFS_LMSW_T010), whose Route holds the
address of one entity set. The addresses live only in SAP and are edited only on the admin URL settings page; this file names
which id each part of the backend reads. The one address kept in code is the endpoint map's own (endpoint_map.MAP_ROUTE).

Ids follow the map's own grouping: LN loan service, TR treasury APIs, LK lookups (drop-down lists).
"""

# Loan service (the maker's sanctions and drawdowns).
SANCTIONS = "LN001"
DRAWDOWNS = "LN002"

# Treasury: the facility a sanction becomes when approved, and the loan (interest rate instrument) a drawdown becomes.
FACILITY = "TR001"
INSTRUMENT = "TR002"

# Drop-down lists.
COMPANY_CODES = "LK001"
BUSINESS_PARTNERS = "LK002"
PRODUCT_TYPES = "LK003"
FEE_FLOW_TYPES = "LK004"

# What each id is for, shown on the admin page when the id is missing from the map.
PURPOSE: dict[str, str] = {
    SANCTIONS: "Sanctions saved by the maker (loan service)",
    DRAWDOWNS: "Drawdowns saved by the maker (loan service)",
    FACILITY: "The facility made when a sanction is approved (treasury)",
    INSTRUMENT: "The loan made when a drawdown is approved (treasury)",
    COMPANY_CODES: "Drop-down list of company codes",
    BUSINESS_PARTNERS: "Drop-down list of customers (business partners)",
    PRODUCT_TYPES: "Drop-down list of product types",
    FEE_FLOW_TYPES: "Drop-down list of fee flow types",
}

# The address a new environment starts from. The admin page adds these when they are missing and edits them
# from then on.
DEFAULTS: dict[str, str] = {
    SANCTIONS: "/sap/opu/odata4/sap/zfs_lmsw_sb_loan_o4/srvd_a2x/sap/zfs_lmsw_sd_loan/0001/Sanctions",
    DRAWDOWNS: "/sap/opu/odata4/sap/zfs_lmsw_sb_loan_o4/srvd_a2x/sap/zfs_lmsw_sd_loan/0001/Drawdowns",
    FACILITY: "/sap/opu/odata4/sap/zfs_sb_trmfac_o4_api/srvd_a2x/sap/zfs_sd_trmfac/0001/Facility",
    INSTRUMENT: "/sap/opu/odata4/sap/zfs_sb_trmirate_o4_api/srvd_a2x/sap/zfs_sd_trmirate/0001/InterestRateInstrument",
    COMPANY_CODES: "/sap/opu/odata/sap/API_COMPANYCODE_SRV/A_CompanyCode",
    BUSINESS_PARTNERS: "/sap/opu/odata/SAP/API_BUSINESS_PARTNER/A_BusinessPartner",
    PRODUCT_TYPES: "/sap/opu/odata4/sap/zfs_sb_trmmaster_o4_api/srvd_a2x/sap/zfs_sd_trmmaster/0001/ProductType",
    FEE_FLOW_TYPES: "/sap/opu/odata4/sap/zfs_sb_trmmaster_o4_api/srvd_a2x/sap/zfs_sd_trmmaster/0001/FlowType",
}

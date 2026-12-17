"""The LMS endpoint map (entity set Endpoints of its own OData V4 service, table ZFS_LMSW_T010): where every OData service address and
external API address of the application is kept, in SAP. This module only maps the rows to and from the screen's shape.

An endpoint has an id (the key, typed by the person who adds it), a route (the address) and an active flag. SAP's
LastChangedAt is the row's ETag: an edit or a delete sends it back, and SAP answers 412 when the row changed meanwhile.
"""

# The one address kept in code: where the endpoint map itself is read and written. It is the Endpoints entity of the service built
# only for this table. Every other address is looked up here by its id.
MAP_ROUTE = "/sap/opu/odata4/sap/zfs_lmsw_sb_endpoint_o4/srvd_a2x/sap/zfs_lmsw_sd_endpoint/0001/Endpoints"


def key_suffix(endpoint_id: str) -> str:
    return f"(EndpointId='{endpoint_id.replace(chr(39), chr(39) * 2)}')"


def kind_of(route: str) -> str:
    """What kind of address a route is, read from its text: a SAP OData path, an external URL, or neither."""
    text = route.strip().lower()
    if text.startswith("/sap/"):
        return "odata"
    if text.startswith(("http://", "https://")):
        return "external"
    return "other"


def read_row(raw: dict) -> dict:
    route = str(raw.get("Route") or "").strip()
    return {
        "endpointId": str(raw.get("EndpointId") or "").strip(),
        "route": route,
        "isActive": bool(raw.get("IsActive")),
        "kind": kind_of(route),
        "version": str(raw.get("@odata.etag") or ""),
    }

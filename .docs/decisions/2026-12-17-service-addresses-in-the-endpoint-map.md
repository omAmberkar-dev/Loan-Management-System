# Service addresses live in the endpoint map

Date: 2026-12-17. Status: decided.

## Decision

Every OData and external address the application calls is a row of the endpoint map in SAP (table `ZFS_LMSW_T010`, entity set `Endpoints` of the service built only for this table, `ZFS_LMSW_SB_ENDPOINT_O4`). The backend holds no service address of its own. It holds the **id** of each address it needs (`backend/app/integrations/sap/endpoints.py`), and reads the row for that id from SAP before every call. The address of the map itself is the one address kept in code (`endpoint_map.MAP_ROUTE`), because something has to say where to read the map from.

The rows are changed only on the admin page, **URL settings** (`/admin/urls`, behind the `users:manage` grant), through `/api/admin/endpoints`. No other screen or route writes them.

## Rules that follow

- A row holds the address of one **entity set** (for example `.../zfs_lmsw_sd_loan/0001/Sanctions`). The service root, needed for the CSRF fetch on a write, is that address without its last segment.
- The map is read **on every call** and never kept in the backend: caching belongs in SAP (Data Store Guide in `AGENTS.md`). An edit on the admin page therefore takes effect on the next request.
- A missing row, or a row switched off or empty, stops the call with a plain message naming the id. The admin page lists the ids the application needs that the map lacks, and adds them with the starting address on request.
- Ids are 5 characters (the table's key): `LN` loan service, `TR` treasury APIs, `LK` drop-down lists, `AC`/`CU`/`MS` the access, customer and master services.
- A new address the backend needs is a new id in `endpoints.py` (with its starting address and purpose), then a row.

## Not decided

- The master service also exposes the same table as `EndpointMaps` (row `MS006`). The backend does not use it: it reads and writes `Endpoints` on the dedicated service. Whether to drop the master's copy is for the SAP team.

# OData Service Design

Status: **structure confirmed, build in progress.** This is how SAP exposes the LMS tables to the FastAPI backend. It replaces the provisional service list in section 8 of `.docs/specs/ARCHITECTURE.md`. Section 10 says what is built.

Table meaning is in `LOANS_DATA_MODEL.md`. Field rules are in `.docs/specs/DDIC_SPEC.md`.

## 1. Approach

- The target system is S/4HANA 2023 (ABAP 7.58). Services are built with RAP and published as **OData V4, Web API** bindings.
- Reads are open to paging, filtering and sorting. Writes are narrow: create and edit while the object is editable, and named actions for everything else.
- Status, approval, SAP-number, posting and roll-up fields are read-only in every service. They change only through actions, so a caller cannot approve an object by patching its status.
- The backend never coordinates a posting across several calls. It makes one call, and SAP does all the work behind it.

## 2. Services

Seven services, grouped by business area, instead of one per entity. Navigation, `$expand` and a `$batch` change set work only inside one service, so objects used together on a screen belong together. Each service also adds a binding to publish, authorise and fetch CSRF tokens for.

| Service | Entity set | Table | Operations |
| --- | --- | --- | --- |
| `ACCESS` | Users | `T001` | Read, create, update. No `SALT` or `HASH` |
| | Roles, Permissions, UserRoles | `T002`, `T003`, `T004` | Read, maintain (admin) |
| `MASTER` | StatusCodes | `T005` | Read |
| | DocumentTypes, ProductTypes | `T006`, `T007` | Read |
| | DropdownValues | `T038` | Read |
| `CUSTOMER` | Customers | `T021` | Read, create, update, workflow actions |
| | KeyIndividuals (child of Customers) | `T023` | Read, create, update, delete with the customer |
| `LOAN` | Sanctions | `T025` | Read, create, update, workflow actions |
| | Drawdowns | `T026` | Read, create, update, workflow actions |
| | Fees | `T027` | Read, create, update, workflow actions |
| | Dues | `T028` | Read |
| | RateChanges | `T029` | Read, create, update, workflow actions |
| | Prepayments | `T032` | Read, create, update, workflow actions |
| `COLLECTION` | Receipts | `T033` | Read, create, update, workflow actions, `allocate` |
| | Allocations | `T034` | Read, `cancelAllocation` |
| | Invoices, InvoiceItems | `T031` | Read |
| | OpenDues | `T028` | Read, for the allocation screen |
| `WORKFLOW` | Worklist | union of submitted objects | Read, for the approval queues |
| | Documents | `T024` | Read, create |
| | Pushbacks | `T037` | Read |
| | StatusHistory | `T051` | Read, once the table is defined |
| `REPORT` | Statement, DPD, exposure, ROI, EOD runs | views, `T035`, `T036` | Read, once the tables are defined |

Not exposed: `T017` (internal to write handling) and `T022` (portal login data, which belongs to the customer portal). If the portal needs services, it gets its own projection over the same business objects, so both use the same rules.

## 3. Business object boundaries

Each object that is approved separately is its own RAP root, with its own lock and ETag.

| Relationship | Modelled as | Reason |
| --- | --- | --- |
| Customer to key individual | Composition | Edited and approved together |
| Sanction to drawdown | Association | Approved separately. A composition would lock the whole sanction for each drawdown edit |
| Drawdown to fee, due, rate change, prepayment | Association | Separate lifecycles |
| Receipt to allocation | Association | Allocations have their own approval data and are never deleted |
| Invoice to invoice item | Read-only view grouped by `BUKRS`, `INVOICE_ID` | Gives a header without a header table |

RAP's own draft feature is not used. The `DRAFT` workflow status is an ordinary saved row, not an unsaved editing buffer.

## 4. Layers and names

| Layer | Pattern | Example |
| --- | --- | --- |
| Base view and behaviour | `ZFS_LMSW_R_<Entity>` | `ZFS_LMSW_R_Sanction` |
| Service projection | `ZFS_LMSW_C_<Entity>` | `ZFS_LMSW_C_Sanction` |
| Behaviour class | `ZBP_FS_LMSW_<ENTITY>` | `ZBP_FS_LMSW_SANCTION` |
| Service definition | `ZFS_LMSW_SD_<AREA>` | `ZFS_LMSW_SD_LOAN` |
| Service binding | `ZFS_LMSW_SB_<AREA>_O4` | `ZFS_LMSW_SB_LOAN_O4` |
| Shared rules | `ZCL_FS_LMSW_<PURPOSE>` | `ZCL_FS_LMSW_WF` |

Expected service root: `/sap/opu/odata4/sap/zfs_lmsw_sb_loan_o4/srvd_a2x/sap/zfs_lmsw_sd_loan/0001/`

Property names are PascalCase business names, not table field names: `SanctionId`, `CompanyCode` (from `BUKRS`), `UnitsCalcPrice` (from `UNTIS_CALC_PRICE`). This keeps known field-name typos, and later renames, out of the API.

## 5. Write contract

**Actions.** Every workflow object offers the same bound actions. All call one shared workflow class, which reads transitions from `T005`.

| Action | Parameters |
| --- | --- |
| `submit`, `cancel`, `approve` | `ActorId`, `Origin`, `RequestId`, `Remark` (optional) |
| `pushBack`, `reject` | `ActorId`, `Origin`, `RequestId`, `Remark` (mandatory) |
| `allocate` (Receipts) | The above plus `RunDate`. SAP applies the allocation order |
| `cancelAllocation` (Allocations) | `ActorId`, `Origin`, `RequestId`, `Remark` |

`allowedActions(ActorId)` is a bound function that returns the buttons a screen may show. RAP's built-in operation control cannot do this while all calls arrive as one shared SAP user (section 6).

**Concurrency.** `SAP_LAST_CHANGED_AT` is the ETag. The backend passes it to screens as `version` and sends it back as `If-Match`. SAP answers 412 on a mismatch, which the backend returns as 409. No `VERSION` column is needed.

**Idempotency.** `RequestId` carries the caller's `Idempotency-Key`. SAP records it in `T017` in the same unit of work as the change, and a repeat returns the first result.

**IDs.** SAP draws internal IDs from number ranges during create. Callers never send them.

**Posting.** An action must not commit inside the handler. FI documents are posted in the RAP save phase. Treasury postings that commit on their own run in the background after approval, so such an approval returns "posting pending" and the screen reads the outcome later. Which treasury calls commit on their own must be tested.

## 6. Identity

**Decided:** one SAP user per LMS user. SAP then identifies the caller itself and enforces both reads and writes.

**For now:** every LMS user shares one SAP user. Until that changes:

- Write actions carry `ActorId`, the acting LMS user. One shared class resolves the actor, so moving to real SAP users changes that class and not every service. `ActorId` is then no longer needed.
- Maker is not checker compares the `XTRNL_*` users, because `SAP_CREATED_BY` is the same for everyone.
- SAP cannot filter reads per user. The backend adds the company-code filter, using the scope in `UserRoles`. A backend defect could show data across companies, so this must not go to production.
- `T001` needs a field that links an LMS user to their SAP user. The field is proposed, not agreed.

**Sign-in.** `T001` stores scrypt hashes, and standard ABAP is not known to offer scrypt. The backend would verify the password, using a `getLoginRecord` action in `ACCESS` that is authorised separately. It is an action (POST), so the user ID stays out of URLs.

## 7. Sensitive data

- `PAN`, Aadhaar and bank account numbers are returned masked. The full value comes from a separate action that checks permission and is logged.
- Searching by PAN uses an action, not `$filter`, because URLs are written to logs.
- Password fields are never properties of any entity.

## 8. Backend side

| Piece | Location |
| --- | --- |
| OData client: CSRF, ETag, paging, error mapping | `backend/app/integrations/sap/odata.py`, on top of the existing `transport.py` |
| One service module per area | `backend/app/services/<area>_service.py` |
| Screen models | `backend/app/schemas/<area>.py` |

| Backend | SAP |
| --- | --- |
| `GET /api/v1/sanctions?page=2&status=2` | `GET LOAN/Sanctions?$top&$skip&$count=true&$filter` |
| `GET /api/v1/sanctions/{bukrs}/{id}` | `GET LOAN/Sanctions(...)` and `allowedActions`, in one `$batch` |
| `PATCH /api/v1/sanctions/{bukrs}/{id}` | `PATCH` with `If-Match` |
| `POST /api/v1/sanctions/{bukrs}/{id}/actions/approve` | `POST .../approve` with `If-Match` |
| `GET /api/v1/worklist` | `GET WORKFLOW/Worklist` |

- Amounts are requested with `IEEE754Compatible=true` and handled as `Decimal`, never as floating point.
- CSRF needs the SAP session cookie returned with the token. This must be proven in direct, relay and bridge modes before any write service is built. Relay is the likeliest to fail, because it uses plain HTTP and SAP may mark its cookies as secure.

## 9. Schema gaps

| Gap | Effect | Fix | State |
| --- | --- | --- | --- |
| `T024` allowed one document per object and had no file pointer | Uploads collide, files cannot be opened | `DOCUMENT_TYPE` and `DMS_DOC_VERSION` are keys. `DMS_DOC_TYPE` and `DMS_DOC_NO` point to the file | Agreed |
| `T037` had no key and did not name the field | Table could not be created | Key `PROCESS_KEY`, `BASEKEY`, `SUBKEY`, `TURN_COUNT`, plus a field name | Agreed |
| `T037` field name is not in the key | One round can push back only one field | Add the field name to the key | Open |
| `T029` has no status or approval data | Rate changes cannot be approved | Add `STATUS` and `ST002` | Agreed: rate changes need maker-checker |
| `T001` has no link to a SAP user | Section 6 cannot be completed | Add an SAP user field | Proposed |
| No `STATUS` on `T025`, `T026`, `T027` | No workflow on sanctions, drawdowns or fees | Add `STATUS` (`T005.STATUS_CODE`) | Proposed |
| `STATUS` is `CHAR 2` on `T031`, `T032`, `T033` | Cannot use the shared status master | Use `T005.STATUS_CODE` on `T032` and `T033`. Decide the meaning on `T031` | Proposed |
| `T005` has no transition data | Transitions would be hard-coded | Add a transition table: process, from status, action, role, to status, remark required | Proposed |
| No lifecycle status field | Active, closed and expired cannot be shown or filtered | Add one field to each object that has a lifecycle | Proposed |
| `T017` does not store the result | A repeated create cannot return the original ID | Add the result object ID. Replace the 255-character payload with a hash | Proposed |
| `T038.CODE` is `NUMC 3`, dropdown fields are `CHAR 2` | Codes do not join to their texts | Use one type for both | Proposed |
| `T023` key is `SERIAL` alone | Serials must be unique across all customers | Key `CUSTOMER_ID`, `SERIAL` | Proposed |

## 10. Build order

1. `MASTER` (`T005`, `T006`, `T007`) and `ACCESS` (`T001` to `T004`), **read-only**. These tables have no open schema points. The first build has base views only. Projections and behaviours come with the first write. `DropdownValues` waits for the `T038` code type. **State:** created in SAP on 2026-12-16, not yet activated or published.
2. `ACCESS` sign-in and maintenance. Waits for the actor class, because an unprotected write here could grant roles.
3. `CUSTOMER`. First write and workflow. Waits for the transition data and the `T023` key.
4. `WORKFLOW`: pushbacks, documents, worklist.
5. `LOAN`: sanctions, then drawdowns with posting, then fees, rate changes and prepayments.
6. `COLLECTION`: receipts, then allocation, then invoices.
7. `REPORT`, when `T030`, `T035`, `T036` and `T051` are defined.

## 11. Reuse of existing SAP services

- Business Partner, company code and business area: use the standard SAP APIs.
- The existing FI posting, treasury flow posting and DMS services: do not call them from the backend for approvals. LMS actions should call the same underlying logic inside SAP, so approval and posting stay in one step. Their code has not been assessed.
- The existing LAS request services are not a pattern to copy. The one behaviour definition reviewed is plain create, update and delete, with no actions or authorisation.

## 12. Decisions

Decided on 2026-12-16:

1. One SAP user per LMS user, with a single shared SAP user for now (section 6).
2. Seven services by business area.
3. Interest rate changes need maker-checker.

Open: the gaps marked "Open" or "Proposed" in section 9.

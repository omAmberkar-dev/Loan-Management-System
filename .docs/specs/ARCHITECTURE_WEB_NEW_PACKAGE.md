# LMS Web and App: Package, Tables, Status and APIs

Status: design only. Nothing has been created in SAP yet. The package name, prefix and the open decisions in section 9 still need confirmation before any build.

Earlier designs in [ARCHITECTURE.md](ARCHITECTURE.md) and [ARCHITECTURE_UI_ODATA.md](ARCHITECTURE_UI_ODATA.md) are superseded for storage. Existing LMS and LAS objects are read for reference only.

Scope: the LMS is an internal ops web application. The goal is speed and simplicity. There is no mobile app in this release. The customer portal is in scope: customers submit requests, which pass to an ops maker and then to a checker (section 3).

---

## 0. Principles

1. **SAP is the only system of record for business data.** Every business record, document, status and history row is stored in SAP. Files go to SAP DMS. The only other store is the Azure configuration database (section 2.5), which holds configuration and no business data.
2. **The backend stores no business data.** The Node BFF keeps no business records, files or cache of business data. It holds only the request in flight, short-lived sign-in tokens, and the configuration it loads from the Azure config database (kept in memory and refreshed).
3. **Call path is fixed:** Frontend → BFF → SAP OData → SAP tables. The response travels the same path back. Screens never call SAP directly.
4. **Every change is tracked as a status change.** Each object has one shared status structure (section 3). Every transition is written to the status history in SAP, with the actor, the action and any remarks.
5. **Rules live in SAP.** Status transitions, maker-checker checks, drawing power, interest, charges and posting are enforced by ABAP, so every screen follows the same rules.
6. **Access is enforced in SAP.** Each call is authorised in SAP against the signed-in user. The BFF does not decide what a user may see.
7. **Indian standards.** The system runs for an Indian lender. Base currency is INR. Time zone is Asia/Kolkata. Dates display as DD-MM-YYYY. The financial year runs April to March. Working days follow the Indian gazetted holiday calendar held in `ZFS_WEB_CAL`. KYC uses PAN and Aadhaar as in section 2.2. Regulatory rules (RBI directions, GST on invoices and fees, and TDS where applicable) are to be confirmed with compliance before build.

---

## 1. New package

| Item | Proposal |
|---|---|
| Package | `ZFS_LMS_WEB` (description: "LMS Web") |
| Table prefix | `ZFS_WEB_` (names stay within the 16-character limit) |
| Service definitions and bindings | `ZFS_WEB_SD_*`, `ZAPI_FS_WEB_*_O4` (V4) |
| ABAP classes | `ZCL_FS_WEB_WF` (status engine, one for all objects), `ZCL_FS_WEB_POST` (FI posting), `ZCL_FS_WEB_RULES` (drawing power, interest, charges, allocation) |
| Number ranges | `ZFS_WEB_NR` (one object per document type) |
| Lock objects | `EZFS_WEB_*` per aggregate |
| Message class | `ZFS_WEB_MSG` |
| Authorization objects | `ZFS_WEB_ACT` (activity: create, submit, pushback, approve, reject, view), `ZFS_WEB_CO` (company code) |
| Transport | One transport per release |

Business logic split:

- **SAP (ABAP):** status transitions, maker-checker checks, drawing power, interest accrual, charges, allocation waterfall, FI posting.
- **Node BFF:** sign-in, token issue, request shaping, mapping of the OData response to the screen model, idempotency header pass-through. It contains no financial or workflow rules.

---

## 2. Tables (25)

Conventions for every table:

- `MANDT` first. Audit fields last: `CREATED_BY`, `CREATED_AT`, `CHANGED_BY`, `CHANGED_AT`.
- Every object that goes through approval carries the status fields in section 3.2: `WF_STATUS`, `LIFE_STATUS`, `MAKER`, `CHECKER`, `LAST_REMARK`, `VERSION`.
- `VERSION` is an optimistic lock. A write with a stale version is rejected.
- Amounts carry their currency key (`CURR`).

### 2.1 Status structure (shared, section 3)

| Table | Purpose | Key | Main fields |
|---|---|---|---|
| `ZFS_WEB_STSM` | Status and transition master (config) | `OBJ_TYPE`, `FROM_STATUS`, `ACTION` | `TO_STATUS`, `ROLE_REQUIRED`, `REMARK_MANDATORY`, `TEXT` |
| `ZFS_WEB_STHIS` | Status history (every transition) | `OBJ_TYPE`, `OBJ_KEY`, `SEQ` | `FROM_STATUS`, `TO_STATUS`, `ACTION`, `ACTOR`, `ACTOR_ROLE`, `REMARK`, `VERSION_AT` |

### 2.2 Masters

| Table | Purpose | Key | Main fields |
|---|---|---|---|
| `ZFS_WEB_PROD` | Loan product | `PRODUCT_ID` | Currency, rate type, penal spread, max LTV, tenor limits |
| `ZFS_WEB_CUST` | Customer, linked to SAP Business Partner | `CUST_ID` | `PARTNER`, name, PAN (encrypted), KYC status, status fields |
| `ZFS_WEB_KEYIND` | Key individuals | `CUST_ID`, `IND_SEQ` | Name, role, PAN, Aadhaar (masked), status fields |
| `ZFS_WEB_CDOC` | Customer document link | `CUST_ID`, `DOC_SEQ` | Document type, DMS object id, valid to, status fields |
| `ZFS_WEB_RATE` | Interest rate history | `PRODUCT_ID`, `VALID_FROM` | Rate, rate type, spread, status fields |
| `ZFS_WEB_CAL` | Business calendar (India gazetted holidays, financial year April to March) | `BUKRS`, `CAL_DATE` | Working day flag, holiday name, financial year |
| `ZFS_WEB_USR` | User to role and company code | `USER_ID`, `BUKRS`, `ROLE_ID` | Status fields |
| `ZFS_WEB_ROLE` | Role master | `ROLE_ID` | Description, active flag |
| `ZFS_WEB_RACT` | Permission matrix (role to action) | `ROLE_ID`, `OBJ_TYPE`, `ACTION` | `ALLOWED` flag (see section 3.7) |

### 2.3 Stage transactions

| Table | Stage | Key | Main fields |
|---|---|---|---|
| `ZFS_WEB_SANC` | 2, 3 Sanction | `SANC_NO` | `CUST_ID`, `PRODUCT_ID`, limit, valid from/to, penal override, status fields |
| `ZFS_WEB_SANCD` | 2, 3 Sanction documents | `SANC_NO`, `DOC_SEQ` | DMS object id, document type |
| `ZFS_WEB_DRAW` | 4, 5 Drawdown | `DRAW_NO` | `SANC_NO`, amount, value date, due date, rate, posting doc no, status fields |
| `ZFS_WEB_SCHED` | Repayment schedule | `DRAW_NO`, `INST_NO` | Due date, principal, interest, paid flags |
| `ZFS_WEB_INV` | 6 Invoice | `INV_NO` | `DRAW_NO`, period, principal, interest, fees, total, due date |
| `ZFS_WEB_RCPT` | 7, 8 Receipt | `RCPT_NO` | `CUST_ID`, amount, value date, bank key, UTR, unallocated balance, status fields |
| `ZFS_WEB_ALLOC` | 9 Allocation | `RCPT_NO`, `ALLOC_SEQ` | `DRAW_NO`, `INV_NO`, component (`PRIN`, `INT`, `PEN`, `FEE`), amount |
| `ZFS_WEB_CHRG` | 10, 11 Fees and penal | `CHRG_NO` | `DRAW_NO`, type (`FEE`, `PENAL`), base, rate, amount, posting doc no, status fields |
| `ZFS_WEB_PREPAY` | 12 Prepayment | `PREPAY_NO` | `DRAW_NO`, amount, value date, charge amount, status fields |

### 2.4 Ledger and operations

| Table | Stage | Key | Main fields |
|---|---|---|---|
| `ZFS_WEB_LEDG` | 13 Statement | `CUST_ID`, `DRAW_NO`, `POST_DATE`, `LINE_NO` | Document type, debit, credit, running balance, source object |
| `ZFS_WEB_ACCR` | Daily interest | `DRAW_NO`, `BUS_DATE` | Principal base, rate, day count, accrued interest, EOD run id |
| `ZFS_WEB_EODRUN` | EOD | `BUS_DATE` | Run status, step, counts, started by, started at, ended at |
| `ZFS_WEB_AUDIT` | Field-level audit | `AUDIT_ID` | Object type, key, field, old value, new value, actor, timestamp |
| `ZFS_WEB_IDEMP` | Idempotency for money and FI calls | `IDEM_KEY` | Request hash, result reference, created at |

Total: 25 tables in SAP (9 masters including roles and permissions, 9 transactions, 5 ledger and operations, 2 status) and the number range object `ZFS_WEB_NR`.

### 2.5 Configuration database (Azure, outside SAP)

Configuration that the BFF needs before it can reach SAP is held in a separate Azure database. Any relational database works; Azure SQL Database is the default. The BFF reads these tables directly through a database driver. They are not exposed as OData.

| Table | Purpose | Key | Main fields |
|---|---|---|---|
| `CFG_ENV` | SAP connection details, one row per environment (dev, QA, prod) | `ENV_NAME` | SAP host URL, SAP client, SAP language, service user name, auth method, request timeout, CSRF settings, secret reference for the password (password itself in Key Vault) |
| `CFG_SETTING` | Non-secret settings | `SETTING_KEY` | Value, description (timeouts, page size, cache refresh interval) |
| `CFG_APIREG` | Internal OData services | `API_KEY` | Service path, entity sets, active flag |
| `CFG_EXTAPI` | External APIs | `API_KEY` | Host, auth type, secret reference name, active flag |

Rules for this database:

- **`.env` holds only:** the environment name (`APP_ENV`) and the database connection reference. Nothing else.
- **Secrets are not stored here.** The SAP service password and external API keys stay in Azure Key Vault or the environment. The tables hold a secret reference name only.
- **Changes go through maker-checker.** A wrong URL can stop the app, so changes to `CFG_ENV`, `CFG_APIREG` and `CFG_EXTAPI` follow the status workflow in section 3, with ADMIN as maker and a second ADMIN as checker.
- **Host allowlist.** The BFF calls only hosts listed in `CFG_ENV` and `CFG_EXTAPI`.
- **Startup.** The BFF loads these tables at startup and refreshes them on the `CFG_SETTING` interval. If the config database is unreachable, the BFF cannot start.

---

## 3. Status structure

This is the single status structure used by every object in the app and the reports.

### 3.1 Workflow status (`WF_STATUS`)

| Code | Meaning | Who sees it | Editable |
|---|---|---|---|
| `DRAFT` | Created or being prepared by the maker, not yet sent | Maker, ops | Yes, by maker |
| `SUBMITTED` | Sent to the checker, waiting | Maker, checker, ops | No |
| `PUSHED_BACK` | Checker returned it with mandatory remarks | Maker, ops | Yes, by maker |
| `APPROVED` | Checker approved; effect is posted | All ops | No |
| `REJECTED` | Checker rejected with mandatory remarks. Final | All ops | No |
| `CANCELLED` | Withdrawn by maker before approval. Final | All ops | No |
| `CUST_SUBMITTED` | Customer submitted in the portal, waiting for the ops maker | Customer, maker, ops | No |
| `CUST_RETURNED` | Maker asked the customer for more information (external remark) | Customer, maker | Yes, by customer |

### 3.2 Lifecycle status (`LIFE_STATUS`)

Set only after `APPROVED`. Describes the live object.

| Object | Lifecycle values |
|---|---|
| Sanction | `ACTIVE`, `EXPIRED`, `CLOSED` |
| Drawdown | `ACTIVE`, `CLOSED`, `REVERSED` |
| Receipt | `UNALLOCATED`, `PARTIAL`, `ALLOCATED`, `REVERSED` |
| Charge, prepayment, customer, rate | `ACTIVE` or `CLOSED` as needed |

Overdue and DPD are derived by the reports from the schedule. They are not stored as status.

### 3.3 Transitions (held in `ZFS_WEB_STSM`, not hard-coded)

| From | Action | To | Role | Remarks |
|---|---|---|---|---|
| `DRAFT` | `SUBMIT` | `SUBMITTED` | Maker | No |
| `DRAFT` | `CANCEL` | `CANCELLED` | Maker | No |
| `PUSHED_BACK` | `SUBMIT` (resubmit) | `SUBMITTED` | Maker | No |
| `PUSHED_BACK` | `CANCEL` | `CANCELLED` | Maker | No |
| `SUBMITTED` | `APPROVE` | `APPROVED` | Checker | No |
| `SUBMITTED` | `PUSHBACK` | `PUSHED_BACK` | Checker | Yes |
| `SUBMITTED` | `REJECT` | `REJECTED` | Checker | Yes |
| (new, portal) | `SUBMIT` | `CUST_SUBMITTED` | Customer | No |
| `CUST_SUBMITTED` | `ACCEPT` | `DRAFT` | Maker | No |
| `CUST_SUBMITTED` | `ASK_CUSTOMER` | `CUST_RETURNED` | Maker | Yes (external) |
| `CUST_SUBMITTED` | `REJECT` | `REJECTED` | Maker | Yes |
| `CUST_RETURNED` | `SUBMIT` (resubmit) | `CUST_SUBMITTED` | Customer | No |
| `CUST_RETURNED` | `CANCEL` | `CANCELLED` | Customer | No |

Every object starts at `DRAFT`, created by a maker, or at `CUST_SUBMITTED`, created by a customer in the portal. The portal flow is customer → maker → checker.

Rules applied in `ZCL_FS_WEB_WF` for every action:

- The actor's role must match `ROLE_REQUIRED`.
- For `APPROVE`, `PUSHBACK` and `REJECT`, the checker must differ from the maker.
- Remarks are required where `REMARK_MANDATORY` is set.
- The `VERSION` sent by the client must match the stored version.
- Every transition writes one row to `ZFS_WEB_STHIS`.

### 3.4 Status view returned to every client

Every object returns the same status block, so every screen reads status the same way:

```
{
  "objType": "DRAW",
  "objKey": "DRW0001234",
  "wfStatus": "SUBMITTED",
  "wfStatusText": "Waiting for checker",
  "lifeStatus": null,
  "version": 7,
  "maker": "U1001",
  "checker": null,
  "lastAction": { "action": "SUBMIT", "actor": "U1001", "at": "2026-12-14T10:22:00Z", "remark": null },
  "allowedActions": ["PUSHBACK", "APPROVE", "REJECT"],
  "editable": false
}
```

`allowedActions` is computed by SAP for the signed-in user, so the screen shows only actions that will succeed. The screen does not guess.

### 3.5 Objects that carry status

| Object type | Workflow | Lifecycle |
|---|---|---|
| `CUST` (customer and KYC) | Yes | Yes |
| `CDOC` (documents) | Yes | No |
| `RATE` | Yes | No |
| `SANC` | Yes | Yes |
| `DRAW` | Yes | Yes |
| `RCPT` | Yes | Yes |
| `CHRG` | Yes | Yes |
| `PREPAY` | Yes | Yes |
| `INV`, `ALLOC`, `LEDG`, `ACCR` | No (system generated) | No |

### 3.6 End-to-end status flow (maker → checker)

```
Maker creates or edits
        │
        ▼
     DRAFT ──── CANCEL (maker) ──► CANCELLED (final)
        │
        │ SUBMIT (maker)
        ▼
    SUBMITTED
        │
┌───────┼────────────────┐
APPROVE  PUSHBACK        REJECT
(checker) (checker)      (checker)
   │         │               │
   ▼         ▼               ▼
APPROVED  PUSHED_BACK     REJECTED (final)
(final)      │
             │ SUBMIT (maker) ──► SUBMITTED
             │ CANCEL (maker) ──► CANCELLED (final)
```

Lifecycle status applies only after `APPROVED` (section 3.2).

### 3.7 Roles and permissions

| Role (`ROLE_ID`) | Who | Summary |
|---|---|---|
| `VIEWER` | Ops staff, read-only | Reads all ops data and reports. No actions. |
| `MAKER` | Ops staff who prepare requests | Creates and edits drafts. Submits to checker. |
| `CHECKER` | Ops staff who approve | Approves, pushes back or rejects. Approval posts to FI. |
| `AUDITOR` | Internal audit | Read-only, including audit log and full status history. |
| `ADMIN` | System owner | Manages users and roles, runs EOD, maintains the permission matrix and config tables. Cannot approve business objects. |

Permission matrix (held in `ZFS_WEB_RACT`, so changes are data, not code):

| Action | VIEWER | MAKER | CHECKER | AUDITOR | ADMIN |
|---|---|---|---|---|---|
| Read ops data (all customers) | Y | Y | Y | Y | Y |
| Create and edit draft | - | Y | - | - | - |
| Submit to checker | - | Y | - | - | - |
| Cancel draft or pushed-back object | - | Y | - | - | - |
| Approve, pushback, reject | - | - | Y | - | - |
| FI posting | - | - | Via approve | - | - |
| Maintain product and rate masters | - | Create | Approve | - | - |
| Reports (DPD, exposure, ROI) | Y | Y | Y | Y | Y |
| Status history with remarks | Y | Y | Y | Y | Y |
| Audit log | - | - | - | Y | Y |
| Run or restart EOD | - | - | - | - | Y |
| Manage users and roles, permission matrix | - | - | - | - | Y |
| Maintain config tables (`CFG_*`) | - | - | - | - | Create (maker), Approve (checker) |

Rules enforced in `ZCL_FS_WEB_WF` and the authorisation objects:

- A user who acted as maker on an object cannot act as checker on that same object.
- A user may hold more than one role in `ZFS_WEB_USR`, but the maker-checker separation above still applies per object.
- Changes to `ZFS_WEB_RACT` should be a maker-checker change too (open point 9).

---

## 4. SAP OData V4 services (new, in `ZFS_LMS_WEB`)

Every workflow entity exposes the same bound actions: `submit`, `pushBack`, `approve`, `reject`, `cancel`. Each calls `ZCL_FS_WEB_WF`. Entity-specific actions are listed separately.

| Binding | Entity set | Operations | Stage |
|---|---|---|---|
| `ZAPI_FS_WEB_CUST_O4` | Customers, KeyIndividuals, CustDocs | CRUD, workflow actions, `submitKyc` | 1 |
| `ZAPI_FS_WEB_PROD_O4` | Products, Rates | Read; rate create goes through workflow | Reference |
| `ZAPI_FS_WEB_SANC_O4` | Sanctions, SanctionDocs | CRUD, workflow actions | 2, 3 |
| `ZAPI_FS_WEB_DRAW_O4` | Drawdowns, Schedules | CRUD, workflow actions; approve posts FI after drawing power check | 4, 5 |
| `ZAPI_FS_WEB_INV_O4` | Invoices | Read; `generate` for a period | 6 |
| `ZAPI_FS_WEB_RCPT_O4` | Receipts | CRUD, workflow actions | 7, 8 |
| `ZAPI_FS_WEB_ALLOC_O4` | Allocations | Read; `allocate` (waterfall) | 9 |
| `ZAPI_FS_WEB_CHRG_O4` | Charges | Read; create, workflow actions, `post` | 10, 11 |
| `ZAPI_FS_WEB_PREP_O4` | Prepayments | CRUD, workflow actions | 12 |
| `ZAPI_FS_WEB_LEDG_O4` | LedgerLines | Read, filter on customer, drawdown, date | 13 |
| `ZAPI_FS_WEB_RPT_O4` | DpdReport, ExposureReport, RoiReport | Read only (CDS analytical views) | 14 |
| `ZAPI_FS_WEB_STAT_O4` | StatusHistory, StatusMaster | Read | All |
| `ZAPI_FS_WEB_EOD_O4` | EodRuns | Read; `start` (admin) | Operations |
| `ZAPI_FS_WEB_AUD_O4` | AuditEvents | Read | Operations |
| `ZAPI_FS_WEB_USR_O4` | UserScope | Read for the signed-in user | All |

SAP standard APIs from the earlier sheet still apply where needed: Business Partner for customer master data, company code and GL reads, and the FI posting call inside `ZCL_FS_WEB_POST`. Nothing from LAS is called at runtime.

---

## 5. Node BFF REST API

Base path: `/api/v1`. One API, used by the web application.

Rules that apply to the whole BFF:

- **Stateless.** No storage. Each request is passed to SAP and the SAP response is returned.
- **Identity.** The BFF forwards the signed-in user's identity to SAP. SAP enforces authorisation on that identity. The exact mechanism is open decision 2.
- **Tokens.** Short-lived signed access tokens. No refresh token store in the BFF.
- **Logs.** Request id, user id, route, status code and duration only. No payload or business values are logged.
- **Idempotency.** Every POST that moves money or posts FI requires an `Idempotency-Key`. The key is stored in `ZFS_WEB_IDEMP` in SAP.
- **Concurrency.** Writes send `version`. A mismatch returns 409.
- **Errors.** RFC 9457 problem JSON. SAP messages from `ZFS_WEB_MSG` carry their message number.
- **Paging and filter.** `$top`, `$skip`, `$orderby`, `$filter` map to OData.

### 5.1 Session and identity

| Method and path | Purpose |
|---|---|
| `POST /auth/login`, `POST /auth/logout` | Sign-in and sign-out |
| `GET /me` | Current user, role and company code (from `ZFS_WEB_USR`) |

### 5.2 Generic status (used by every object)

| Method and path | Purpose |
|---|---|
| `GET /status/codes` | Status and transition master, for screens |
| `GET /{objType}/{key}/status` | Status view (section 3.4) |
| `GET /{objType}/{key}/history` | Status history with remarks |
| `POST /{objType}/{key}/actions/{action}` | `submit`, `pushback`, `approve`, `reject`, `cancel`. Body: `version`, `remark` |

`objType` is one of the codes in section 3.5. This one endpoint pattern covers every workflow in the app.

### 5.3 Business endpoints

| Method and path | Stage | OData |
|---|---|---|
| `GET/POST /customers`, `GET/PATCH /customers/{id}` | 1 | CUST_O4 |
| `GET /products`, `GET /products/{id}/rates`, `POST /rates` | Reference | PROD_O4 |
| `GET/POST /sanctions`, `GET/PATCH /sanctions/{no}` | 2, 3 | SANC_O4 |
| `GET/POST /drawdowns`, `GET /drawdowns/{no}/schedule` | 4, 5 | DRAW_O4 |
| `GET /invoices`, `POST /invoices/generate` | 6 | INV_O4 |
| `GET/POST /receipts` | 7, 8 | RCPT_O4 |
| `POST /receipts/{no}/allocate`, `GET /receipts/{no}/allocations` | 9 | ALLOC_O4 |
| `GET/POST /charges`, `POST /charges/{no}/post` | 10, 11 | CHRG_O4 |
| `GET/POST /prepayments` | 12 | PREP_O4 |
| `GET /statements?customer=&drawdown=&from=&to=` | 13 | LEDG_O4 |
| `GET /reports/dpd`, `/reports/exposure`, `/reports/roi` | 14 | RPT_O4 |
| `GET /eod/runs`, `POST /eod/runs` (admin) | Operations | EOD_O4 |
| `GET /audit?object=&key=` | Operations | AUD_O4 |
| `GET/POST /config/...` (admin, maker-checker) | Configuration | Azure config DB via the BFF (section 2.5) |

---

## 6. Client architecture

- **One React and Vite web application** with one route tree for ops. No mobile build, no native wrapper.
- **Speed first.** Lists are paged in SAP (`$top`, `$skip`), screens load only the data they show, and the BFF adds no extra hops beyond the SAP call.
- **Shared status component.** One component renders `wfStatus`, `lifeStatus`, `lastAction`, remarks and the buttons from `allowedActions`. Every screen uses it.
- **Status codes from the server.** `GET /status/codes` supplies labels and colours. Nothing is hard-coded in the client.
- **No local storage of business data.** The client keeps only its sign-in token and UI state.
- **Connection required.** No offline mode in the first release.

---

## 7. Stage to object to API map

| # | Stage | Status object | OData | Ops path | Who uses it |
|---|---|---|---|---|---|
| 1 | Customer creation and KYC | `CUST`, `CDOC` | CUST_O4 | `/customers` | Maker creates, checker approves |
| 2 | Sanction creation | `SANC` | SANC_O4 | `/sanctions` | Maker |
| 3 | Sanction approval | `SANC` | SANC_O4 | `/sanctions/{no}/actions/approve` | Checker |
| 4 | Drawdown creation | `DRAW` | DRAW_O4 | `/drawdowns` | Maker |
| 5 | Drawdown approval | `DRAW` | DRAW_O4 | `/drawdowns/{no}/actions/approve` | Checker, posts FI |
| 6 | Invoice report | none | INV_O4 | `/invoices` | Viewer and above |
| 7 | Receipt creation | `RCPT` | RCPT_O4 | `/receipts` | Maker |
| 8 | Receipt approval | `RCPT` | RCPT_O4 | `/receipts/{no}/actions/approve` | Checker |
| 9 | Receipt allocation | none (on `RCPT` lifecycle) | ALLOC_O4 | `/receipts/{no}/allocate` | Maker |
| 10 | Fees and charges | `CHRG` | CHRG_O4 | `/charges` | Maker, checker approves |
| 11 | Penal interest | `CHRG` | CHRG_O4 | `/charges?type=PENAL` | Maker, checker approves |
| 12 | Prepayment | `PREPAY` | PREP_O4 | `/prepayments` | Maker, checker approves |
| 13 | Loan account statement | none | LEDG_O4 | `/statements` | Viewer and above |
| 14 | DPD, exposure, ROI | none | RPT_O4 | `/reports/*` | Viewer and above |
| Ops | EOD and audit | none | EOD_O4, AUD_O4 | `/eod/runs`, `/audit` | Admin, auditor |

---

## 8. Build sequence (after the design is agreed)

1. Agree this design, including the open decisions below.
2. Create `ZFS_LMS_WEB`, its transport and the number range object.
3. Create the status structure first (`STSM`, `STHIS`, `ZCL_FS_WEB_WF`), since every object depends on it.
4. Create masters and their OData services, and smoke-test with `CUST_O4`.
5. Build BFF identity and the generic status endpoints.
6. Build customer, sanction and drawdown (stages 1–5).
7. Build receipts, allocation, charges, prepayment (stages 7–12).
8. Build statement, reports, EOD and audit (stages 13, 14, ops).
9. Test the web application end to end in the supported browsers, and tune the slowest screens against SAP response times.

---

## 9. Open decisions

1. **Package and prefix:** `ZFS_LMS_WEB` and `ZFS_WEB_`?
2. **Identity to SAP:** how the BFF passes the signed-in user to SAP. Options: principal propagation (SSO), or per-user SAP login. The BFF should not use one shared service account for all users, because SAP authorisation then cannot tell users apart.
3. **Stage 8 (receipt approval):** handled through the shared status structure, as designed?
4. **Penal rate:** a spread on the product with a per-sanction override, as designed?
5. **Customer key:** the SAP Business Partner number in `PARTNER` on `ZFS_WEB_CUST`?
6. **Interest rate change:** a stage of its own (the old SAP system had it as stage 15), or left out?
7. **Lifecycle values:** confirm the values in section 3.2, in particular whether `REVERSED` is needed for drawdown and receipt.
8. **Config changes:** should maker-checker on `CFG_*` tables run through the same SAP workflow, or stay in the Azure database with its own approval?
9. **Permission matrix changes:** should changes to `ZFS_WEB_RACT` need maker-checker?

---

## 10. Not verified

- The existing `ZFS_LMSDEMO_T0xx` field lists were not read. The table layouts above are proposals and must be checked before anything is created.
- Entity and binding names are new. They exist only after they are created and published in SAP.
- Correction: the earlier version said 24 tables. The count is 25 with the roles and permission tables, shown in section 2.

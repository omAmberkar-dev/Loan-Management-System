# LMS Architecture (unified)

Status: **design, partly built.** The repo holds the frontend and backend base only. No SAP objects are created and no business screens exist yet.

This file replaces the three earlier drafts: `ARCHITECTURE_UI_ODATA.md`, `ARCHITECTURE_WEB_NEW_PACKAGE.md`, and the original `ARCHITECTURE.md`. Where they disagreed, this file takes the newer decision and lists the open points in section 12.

---

## 1. Purpose and scope

The LMS is an internal operations web application for an Indian lender. It covers the loan lifecycle: customer and KYC, sanction, drawdown, invoicing, receipts and allocation, fees and penal charges, prepayment, the loan account statement, and reports.

- Users are internal staff only: viewer, maker, checker, auditor, admin.
- Customers are not users. No customer portal in this release.
- Single web application. No native mobile app in this release.

---

## 2. Principles

1. **SAP is the system of record.** Every business record, status, document and history row lives in SAP. Files go to SAP DMS.
2. **The backend stores no business data.** It holds only the request in flight, short-lived sign-in tokens, and configuration loaded at startup.
3. **Fixed call path:** Frontend → FastAPI backend (BFF) → SAP OData → SAP tables. Screens never call SAP directly.
4. **Rules live in SAP.** Status transitions, maker-checker, drawing power, interest, charges, allocation and FI posting are enforced in ABAP. Screens and the BFF display or pass these results; they do not decide them.
5. **Access is enforced in SAP** against the signed-in user. The BFF does not decide what a user may see.
6. **Every change is a status change** with an entry in the status history (actor, action, remark).
7. **Indian standards:** base currency INR, time zone Asia/Kolkata, dates shown DD-MM-YYYY, financial year April to March, working days from the gazetted holiday calendar. Regulatory points (RBI directions, GST, TDS) are to be confirmed with compliance before build.

---

## 3. System layers

```
Frontend (React + Vite + Tailwind)     pages, components, services, utils
   │  HTTPS / JSON, base path /api
Backend (Python + FastAPI, BFF)        routers → controllers → services → SAP client
   │  OData V4 over HTTPS, service user (see open point 2)
SAP  package ZFS_LMS_WEB               tables ZFS_WEB_*, OData ZAPI_FS_WEB_*_O4,
                                       classes ZCL_FS_WEB_WF / _POST / _RULES, SAP DMS
```

| Layer | Responsibility | Must not |
| --- | --- | --- |
| Frontend pages | One screen per route | Hold business rules |
| Frontend components | Reusable UI (`components/ui`, `components/layout`) | Call the network directly |
| Frontend services and `utils/apiClient.js` | All HTTP calls | Be called from components without a service |
| Backend routes (`app/api/routes`) | Map URL to controller, declare response model | Contain logic |
| Backend controllers (`app/controllers`) | Read request, call service, shape response | Call SAP directly |
| Backend services (`app/services`) | Call SAP, map OData to screen models | Store data or cache business data |
| Backend schemas (`app/schemas`) | Pydantic request and response models (OpenAPI) | Contain logic |
| Backend middleware (`app/middleware`) | Error handlers, CORS, auth, validation | Hold business rules |
| SAP | All rules, all data, all postings | — |

### Repo layout (current)

```
LMS/
  package.json            root: setup, dev, build, start (concurrently)
  ARCHITECTURE.md         this file
  AGENTS.md               rules for AI agents working in this repo
  frontend/               React + Vite + Tailwind
    src/
      pages/              one component per screen
      components/ui/      Button, Card, Badge, PageHeader
      components/layout/  MainLayout, Navbar, Sidebar, navigation.js
      routes/             AppRoutes.jsx
      services/           one file per backend area (healthService.js)
      utils/              apiClient.js and other helpers
      assets/             images and logo
  backend/                Python + FastAPI (BFF)
    requirements.txt      Python dependencies
    pytest.ini            test configuration
    app/
      main.py             app factory and entry point (uvicorn app.main:app)
      core/config.py      settings from environment and .env (pydantic-settings)
      api/router.py       collects feature routers under /api
      api/routes/         one router file per feature (health.py)
      controllers/        request handlers
      services/           business and SAP calls
      schemas/            Pydantic request and response models
      middleware/         error_handlers.py (JSON errors, CORS set in main.py)
      utils/errors.py     ApiError, NotFoundError, BadRequestError, ConflictError
    tests/                pytest tests (test_health.py)
```

### Design system (frontend)

The look is taken from the Loans-Against-Securities reference UI. Its tokens are mirrored in `frontend/src/index.css` under `@theme`. Change a colour, radius or spacing there, not in components.

| Token | Value | Use |
| --- | --- | --- |
| `primary` | `#1265c8` | Actions, active nav, brand |
| `canvas` | `#f4f7fb` | Page background |
| `surface` | `#ffffff` | Cards, tables, forms |
| `ink` / `ink-secondary` | `#22354c` / `#637690` | Text |
| `line` | `#e6ebf2` | Borders |
| Radius | 4 / 6 / 8 / 10 / 12 px | xs / sm / md / lg / xl |
| Font | Space Grotesk | All text |
| Layout | navbar 52px, sidebar 240px, control 32px | Shell sizes |

---

## 4. Backend API conventions

- Base path `/api`. Versioned as `/api/v1` once business endpoints exist.
- Every feature router is included in `backend/app/api/router.py`. Interactive docs at `/docs` (Swagger) and `/redoc`, generated from the Pydantic models.
- Errors return JSON `{ message, details }`. Raise `ApiError` or its subclasses (`utils/errors.py`); `middleware/error_handlers.py` formats them. Unexpected errors are logged and hidden in production.
- Stateless. No storage in the backend. Each request is passed to SAP.
- Logs: request id, user id, route, status, duration. No payloads or business values.
- Every POST that moves money or posts to FI requires an `Idempotency-Key`. The key is stored in SAP (`ZFS_WEB_IDEMP`).
- Writes send `version`. A mismatch returns 409 (optimistic lock).
- Paging and filters: `$top`, `$skip`, `$orderby`, `$filter` map to OData.

### Configuration

- `backend/.env` (copy from `.env.example`): `CLIENT_ORIGIN`, `APP_ENV`, `LOG_LEVEL`, plus the SAP connection reference (not yet defined). Read through `app/core/config.py` only.
- `frontend/.env`: `VITE_BACKEND_URL` for the dev proxy.
- Secrets (SAP service password, external API keys) are never committed. They come from the environment or a key vault.
- Non-secret runtime configuration (SAP host per environment, service paths, timeouts) is held in an Azure configuration database. The backend loads it at startup. If that database is unreachable the backend cannot start. Open point 8.

---

## 5. Business objects and SAP tables

Package `ZFS_LMS_WEB`. Table prefix `ZFS_WEB_`. Every table starts with `MANDT`, ends with audit fields (`CREATED_BY`, `CREATED_AT`, `CHANGED_BY`, `CHANGED_AT`). Approval objects carry `WF_STATUS`, `LIFE_STATUS`, `MAKER`, `CHECKER`, `LAST_REMARK`, `VERSION`. Amounts carry `CURR`.

### Masters

| Table | Purpose | Key |
| --- | --- | --- |
| `ZFS_WEB_PROD` | Loan product | `PRODUCT_ID` |
| `ZFS_WEB_CUST` | Customer, linked to SAP Business Partner | `CUST_ID` (`PARTNER`) |
| `ZFS_WEB_KEYIND` | Key individuals | `CUST_ID`, `IND_SEQ` |
| `ZFS_WEB_CDOC` | Customer document link (DMS id) | `CUST_ID`, `DOC_SEQ` |
| `ZFS_WEB_RATE` | Interest rate history | `PRODUCT_ID`, `VALID_FROM` |
| `ZFS_WEB_CAL` | Business calendar | `BUKRS`, `CAL_DATE` |
| `ZFS_WEB_USR` | User to role and company code | `USER_ID`, `BUKRS`, `ROLE_ID` |
| `ZFS_WEB_ROLE` | Role master | `ROLE_ID` |
| `ZFS_WEB_RACT` | Permission matrix (role × action) | `ROLE_ID`, `OBJ_TYPE`, `ACTION` |

### Stage transactions

| Table | Stage | Key |
| --- | --- | --- |
| `ZFS_WEB_SANC` / `ZFS_WEB_SANCD` | 2, 3 Sanction and its documents | `SANC_NO` / `+DOC_SEQ` |
| `ZFS_WEB_DRAW` | 4, 5 Drawdown | `DRAW_NO` |
| `ZFS_WEB_SCHED` | Repayment schedule | `DRAW_NO`, `INST_NO` |
| `ZFS_WEB_INV` | 6 Invoice | `INV_NO` |
| `ZFS_WEB_RCPT` | 7, 8 Receipt | `RCPT_NO` |
| `ZFS_WEB_ALLOC` | 9 Allocation | `RCPT_NO`, `ALLOC_SEQ` |
| `ZFS_WEB_CHRG` | 10, 11 Fees and penal charges | `CHRG_NO` |
| `ZFS_WEB_PREPAY` | 12 Prepayment | `PREPAY_NO` |

### Ledger and operations

| Table | Purpose | Key |
| --- | --- | --- |
| `ZFS_WEB_LEDG` | Statement lines (13) | `CUST_ID`, `DRAW_NO`, `POST_DATE`, `LINE_NO` |
| `ZFS_WEB_ACCR` | Daily interest accrual | `DRAW_NO`, `BUS_DATE` |
| `ZFS_WEB_EODRUN` | End-of-day run record | `BUS_DATE` |
| `ZFS_WEB_AUDIT` | Field-level audit | `AUDIT_ID` |
| `ZFS_WEB_IDEMP` | Idempotency keys | `IDEM_KEY` |
| `ZFS_WEB_STSM` / `ZFS_WEB_STHIS` | Status transition master / history | `OBJ_TYPE`, … |

Number range `ZFS_WEB_NR`. Lock objects `EZFS_WEB_*`. Message class `ZFS_WEB_MSG`. Authorisation objects `ZFS_WEB_ACT`, `ZFS_WEB_CO`.

Table field lists are proposals. Only fields of T001, T004, T005, T008, T014, T020 and T024 of the existing `ZFS_LMSDEMO_T0xx` set were read (see section 11).

---

## 6. Status and maker-checker

### Workflow status (`WF_STATUS`)

| Code | Meaning | Editable |
| --- | --- | --- |
| `DRAFT` | Maker preparing | Yes, by maker |
| `SUBMITTED` | Waiting for checker | No |
| `PUSHED_BACK` | Checker returned with remarks | Yes, by maker |
| `APPROVED` | Approved and posted | No |
| `REJECTED` | Rejected with remarks. Final | No |
| `CANCELLED` | Withdrawn by maker. Final | No |

### Lifecycle status (`LIFE_STATUS`, after approval only)

- Sanction: `ACTIVE`, `EXPIRED`, `CLOSED`
- Drawdown: `ACTIVE`, `CLOSED`, `REVERSED` (open point 7)
- Receipt: `UNALLOCATED`, `PARTIAL`, `ALLOCATED`, `REVERSED`
- Charge, prepayment, customer, rate: `ACTIVE` or `CLOSED`

Overdue and DPD are derived by reports from the schedule. They are not stored.

### Transitions

Held in `ZFS_WEB_STSM`, not hard-coded.

| From | Action | To | Role | Remark |
| --- | --- | --- | --- | --- |
| `DRAFT`, `PUSHED_BACK` | `SUBMIT` | `SUBMITTED` | Maker | No |
| `DRAFT`, `PUSHED_BACK` | `CANCEL` | `CANCELLED` | Maker | No |
| `SUBMITTED` | `APPROVE` | `APPROVED` | Checker | No |
| `SUBMITTED` | `PUSHBACK` | `PUSHED_BACK` | Checker | Yes |
| `SUBMITTED` | `REJECT` | `REJECTED` | Checker | Yes |

`ZCL_FS_WEB_WF` checks on every action: role, maker ≠ checker for checker actions, mandatory remark, `VERSION` match, and writes one history row.

Every client receives the same status block, with `allowedActions` computed by SAP for the signed-in user. Screens show only those actions.

### Roles

| Role | Summary |
| --- | --- |
| `VIEWER` | Read ops data and reports |
| `MAKER` | Create, edit, submit, cancel drafts |
| `CHECKER` | Approve, pushback, reject. Approval posts to FI |
| `AUDITOR` | Read-only, including audit log |
| `ADMIN` | Users, roles, permission matrix, EOD, config. Cannot approve business objects |

A user cannot act as checker on an object they made.

---

## 7. Stage flow

Stages from the existing LMS reports (package `ZFS_LMS_2026`, reports R001–R024).

| # | Stage | Screen | SAP object | Posts FI |
| --- | --- | --- | --- | --- |
| 1 | Customer creation and KYC | `/customers` | `CUST`, `CDOC` | No |
| 2 | Sanction creation | `/sanctions` | `SANC` | No |
| 3 | Sanction approval | queue | `SANC` | No |
| 4 | Drawdown creation | `/drawdowns` | `DRAW` | No |
| 5 | Drawdown approval | queue | `DRAW` | Yes, after drawing-power check |
| 6 | Invoice report | `/invoices` | `INV` | No |
| 7 | Receipt creation | `/receipts` | `RCPT` | No |
| 8 | Receipt approval | queue | `RCPT` | Yes |
| 9 | Receipt allocation | `/receipts/{no}/allocate` | `ALLOC` | Yes |
| 10 | Fees and charges | `/charges` | `CHRG` | Yes, on approval |
| 11 | Penal interest | `/charges?type=PENAL` | `CHRG` | Posted by EOD |
| 12 | Prepayment | `/prepayments` | `PREPAY` | Yes, on approval |
| 13 | Loan account statement | `/statements` | `LEDG` (read) | No |
| 14 | Reports (DPD, exposure, ROI) | `/reports/*` | read-only views | No |
| 15 | Interest rate change (open) | `/rates` | `RATE` | No |

Dependencies: 1 → 2 → 3 → 4 → 5 (schedule created). 10, 11, 12 post charges and reductions. 7 → 8 → 9 allocate receipts. 6 and 13 and 14 are read-only over the rest.

Allocation order: interest first, then principal FIFO.

### End-of-day job

1. Accrue interest for the business date (`act/365`).
2. Post penal interest on overdue invoices.
3. Bill fees and charges due.
4. Compute DPD (writes DPD tables).
5. Write the run record.

Each step is keyed by business date. A rerun changes nothing.

---

## 8. SAP OData services (to be created in `ZFS_LMS_WEB`)

| Binding | Entities | Stage |
| --- | --- | --- |
| `ZAPI_FS_WEB_CUST_O4` | Customers, KeyIndividuals, CustDocs | 1 |
| `ZAPI_FS_WEB_PROD_O4` | Products, Rates | Reference |
| `ZAPI_FS_WEB_SANC_O4` | Sanctions, SanctionDocs | 2, 3 |
| `ZAPI_FS_WEB_DRAW_O4` | Drawdowns, Schedules | 4, 5 |
| `ZAPI_FS_WEB_INV_O4` | Invoices | 6 |
| `ZAPI_FS_WEB_RCPT_O4` | Receipts | 7, 8 |
| `ZAPI_FS_WEB_ALLOC_O4` | Allocations | 9 |
| `ZAPI_FS_WEB_CHRG_O4` | Charges | 10, 11 |
| `ZAPI_FS_WEB_PREP_O4` | Prepayments | 12 |
| `ZAPI_FS_WEB_LEDG_O4` | LedgerLines | 13 |
| `ZAPI_FS_WEB_RPT_O4` | DPD, exposure, ROI (CDS views) | 14 |
| `ZAPI_FS_WEB_STAT_O4` | StatusHistory, StatusMaster | All |
| `ZAPI_FS_WEB_EOD_O4` | EodRuns | Ops |
| `ZAPI_FS_WEB_AUD_O4` | AuditEvents | Ops |
| `ZAPI_FS_WEB_USR_O4` | UserScope | All |

Every workflow entity exposes the bound actions `submit`, `pushBack`, `approve`, `reject`, `cancel`, all calling `ZCL_FS_WEB_WF`.

Standard SAP APIs usable as they are: Business Partner (customer master), company code and GL reads, and the FI posting call inside `ZCL_FS_WEB_POST`.

### Backend endpoints (planned)

| Method and path | Purpose |
| --- | --- |
| `GET /api/health` | Built. Liveness |
| `POST /api/auth/login`, `POST /api/auth/logout` | Sign-in and sign-out |
| `GET /api/me` | Current user, role, company code |
| `GET /api/status/codes` | Status and transition master |
| `GET /api/:objType/:key/status` | Status block (section 6) |
| `GET /api/:objType/:key/history` | Status history with remarks |
| `POST /api/:objType/:key/actions/:action` | `submit`, `pushback`, `approve`, `reject`, `cancel`. Body: `version`, `remark` |
| `/api/customers`, `/api/sanctions`, `/api/drawdowns`, `/api/invoices`, `/api/receipts`, `/api/charges`, `/api/prepayments`, `/api/statements`, `/api/reports/*` | Business resources (stages 1–14) |
| `/api/eod/runs`, `/api/audit` | Operations (admin, auditor) |

`:objType` is one of: `CUST`, `CDOC`, `RATE`, `SANC`, `DRAW`, `RCPT`, `CHRG`, `PREPAY`.

---

## 9. Frontend rules

- One route tree for operations, in `routes/AppRoutes.jsx`, inside `MainLayout`.
- A shared status component renders `wfStatus`, `lifeStatus`, last action, remarks and buttons from `allowedActions`. Every screen uses it.
- Status labels and colours come from `GET /api/status/codes`. Nothing hard-coded.
- No business data in local storage. Only the sign-in token and UI state.
- Lists are paged. Screens load only what they show.
- No offline mode in the first release.

---

## 10. Build sequence

1. ✅ Frontend (Vite + React + Tailwind) and backend base (FastAPI layers, pytest). Root `npm run dev` runs both.
2. Agree open decisions (section 12).
3. Create `ZFS_LMS_WEB`, its transport, and the number range object.
4. Create the status structure first (`STSM`, `STHIS`, `ZCL_FS_WEB_WF`). Every object depends on it.
5. Create masters and their OData services. Smoke-test with `CUST_O4`.
6. Backend: SAP client (CSRF, paging, retry), identity, generic status endpoints.
7. Customer, sanction and drawdown (stages 1–5), end to end.
8. Read-only screens: statement and reports (13, 14).
9. Receipts, allocation, charges, prepayment (7–12).
10. EOD job and audit screen.
11. Test end to end in the supported browsers. Tune the slowest screens against SAP response times.

---

## 11. Not verified

- Field lists of `ZFS_LMSDEMO_T009`, `T012`, `T013`, `T015`–`T019`, `T021`–`T023` were not read.
- No ABAP source was read. Rules per report are from names and descriptions only.
- Status values seen in sample data (`01`, `02`, `3`, `S`) are not confirmed as a full list.
- New OData entity and binding names exist only after they are created and published in SAP.
- Existing custom services (`zfs_sb_*`) in the earlier sheet are for a treasury product set. Their fit for LMS is unchecked.

---

## 12. Open decisions

1. **Approach A or B.** Keep the existing ABAP reports as the rule engine (A, recommended), or rebuild the rules in Python and retire the reports (B)?
2. **Identity to SAP.** Principal propagation (SSO), or per-user SAP login? A single shared service account would stop SAP from telling users apart. The BFF must not use one.
3. **Stage 8 (receipt approval).** Separate report, or the status inside R006? Confirm the shared status model covers it.
4. **Penal rate.** A spread on the product with a per-sanction override, or kept on the sanction (T004)?
5. **Customer key.** SAP Business Partner number (`PARTNER`) as the customer key?
6. **Stage 15, interest rate change.** Its own stage, or left out?
7. **Lifecycle values.** Is `REVERSED` needed for drawdown and receipt?
8. **Config changes.** Maker-checker on configuration through the same SAP workflow, or the Azure configuration database with its own approval? Is the Azure database needed at all, or can config live in SAP?
9. **Permission matrix changes.** Should changes to `ZFS_WEB_RACT` need maker-checker?
10. **Table prefix.** `ZFS_WEB_` for the new app, and keep `ZFS_LMSDEMO_*` for the existing reports?
11. **Mobile.** Not in this release. Conflicting earlier drafts proposed a Capacitor shell; confirm it is out of scope.
12. **Treasury OData reuse.** Reuse the earlier `zfs_sb_*` services where fields match, or keep them for treasury only?

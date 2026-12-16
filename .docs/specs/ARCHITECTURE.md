# LMS Architecture (unified)

Status: **design, partly built.** The repo holds the frontend and backend base only. No SAP objects are created and no business screens exist yet.

This file replaces the three earlier drafts: `ARCHITECTURE_UI_ODATA.md`, `ARCHITECTURE_WEB_NEW_PACKAGE.md`, and the original `ARCHITECTURE.md`. Where they disagreed, this file takes the newer decision and lists the open points in section 12.

---

## 1. Purpose and scope

The LMS is an internal operations web application for an Indian lender. It covers the loan lifecycle: customer and KYC, sanction, drawdown, invoicing, receipts and allocation, fees and penal charges, prepayment, the loan account statement, and reports.

- Users are internal staff only: viewer, maker, checker, auditor, admin.
- Customers are not users of this application. A customer-facing portal exists as a separate solution, outside this repository. It shares the SAP tables with this application (principle 8).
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
8. **One set of tables for every solution.** This application and the customer portal share the same SAP tables. There are no per-solution copies and no `SOURCE` field. The origin fields in `ZFS_LMSW_ST001` (`XTRNL_CREATED_ORIGIN`, `XTRNL_CHANGED_ORIGIN`) say which solution acted.
9. **The schema is designed before it is built.** Tables, structures and data elements are agreed with the product owner first, following `.docs/specs/DDIC_SPEC.md` (reuse an existing object before creating a new one). SAP objects are created only once the design is consistent. Code and documentation model the schema conceptually and never refer to a spreadsheet, workbook, tab or row. The one exception is the initial reference link in `.docs/specs/DDIC_SPEC.md`.

---

## 3. System layers

```
Frontend (React + Vite + Tailwind)     pages, components, services, utils
   │  HTTPS / JSON, base path /api
Backend (Python + FastAPI, BFF)        routers → controllers → services → SAP client
   │  OData V4 over HTTPS, service user (see open point 2)
SAP  package ZFS_LMSW               tables ZFS_LMSW_T###, OData ZFS_LMSW_SB_*_O4,
                                       classes ZCL_FS_LMSW_WF / _POST / _RULES, SAP DMS
```

| Layer | Responsibility | Must not |
| --- | --- | --- |
| Frontend pages | One screen per route | Hold business rules |
| Frontend components | Reusable UI (one folder each under `components/`) | Call the network directly |
| Frontend services and `utils/apiClient.ts` | All HTTP calls | Be called from components without a service |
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
  AGENTS.md               rules for AI agents working in this repo
  .docs/specs/            agent instructions (this file, DDIC_SPEC.md, SAP_CONNECTION.md)
  .docs/design/           design documents (LOANS_DATA_MODEL.md, SIGN_IN.md)
  .docs/decisions/        decisions log
  frontend/               React + Vite + Tailwind
    src/
      ... refer below section for frontend's layout
  backend/                Python + FastAPI (BFF)
    requirements.txt      Python dependencies
    pytest.ini            test configuration
    app/
      main.py             app factory and entry point (uvicorn app.main:app)
      core/config.py      settings from environment and .env (pydantic-settings)
      api/router.py       collects feature routers under /api
      api/routes/         one router file per feature (health.py, auth.py, sap.py, sap_bridge.py)
      integrations/sap/   transport.py: the SAP connection (direct, relay, bridge)
      controllers/        request handlers
      services/           business and SAP calls (auth_service.py, captcha_service.py, sap_service.py)
      schemas/            Pydantic request and response models
      middleware/         error_handlers.py (JSON errors, CORS set in main.py)
      utils/errors.py     ApiError, NotFoundError, BadRequestError, ConflictError
    serve.py              starts the backend on APP_HOST, port 5055 (npm run backend)
    tests/                pytest tests
```

#### Frontend

For the frontend, the code is going to be stored within the `/frontend/src` directory.

Status: the frontend is TypeScript and follows this folder structure (a folder per component and page, `index.ts` in each, shared `types/` and `hooks/`). shadcn components and a `.module.css` per component are not adopted yet; screens use Tailwind classes and the design tokens. See `.docs/decisions/`.

Within the `/frontend/src` directory, the project must be structured as follows:

For items within components rely on Shadcn UI Components for the design, ideally try to use Shadcn component directly, but if the requirement deviates too much from what Shadcn Components Offer.

```
- frontend/
  - src/
    - assets/
      - styles/
        - global.css       # Global CSS Styling used across the App, must contain all the variables declared to.
    - hooks/               # Must include any custom react hooks that are needed across the app.
      - useFetch.ts        # Example files, create as needed
      - useAuth.ts
      ....
    - utils/               # Must include any raw typescript utility function(each split into its own file) that aids other actions and operations
      - formatSomething.ts
      - calculateSomething.ts
      ....
    - services/           # Store all external calls made to external applications here
      - someServiceCall.ts
      - someOtherServiceCall.ts
      ....
    - components/         # Includes all the re-usable parts of the UI.
      - TopBar/
        - topbar.module.css
        - topbar.tsx
        - index.ts
      - SideBar/
        - sidebar.module.css
        - sidebar.tsx
        - index.ts
      - ModalWindow/
        - modal.module.css
        - modal.tsx
        - index.ts
      - Footer/
        - footer.module.css
        - footer.tsx
        - index.ts
      - Section/
      - Button/
      - Header/
      - BreadcrumbNavigator/
      - Progress/
      - Tabs/
      - Drawer/
      - Calendar/
      - Attachment/
      - Avatar/
      - Notification/
        - Toast/
        - Alert/
        - AlertDialog/
        - NotificationDrawer/
      - HoverCard/
      - ShortcutsKBD/
      - Separator/
      - Resizable/
      - Fields/
        - Label/
        - Select/        # Dropdowns
        - Slider/
        - Spinner/
        - Switch/
        - Choice/
        - Captcha/
        - PasswordField/
        - OneTimePasswordField/
        - Checkbox/
        - Command/
        - DatePicker/
        - Pagination/
        - TextArea/
        - VerificationField/ # A verification field is a regular input field, which on value entry runs a series of validation functions, and on all validation success runs a verification function.
      - Sheet/           
      - ProgressTracker/
      - Table/
      - Badge/
      - Tooltip/
      - Card/
      - Accordion/
      - Carousel/
      - Charts/            # Must include sub-folders per custom chart type that does not come from a charts library.
      .....
    - types/               # Shared types used across the app.
      - index.ts
    - pages/
      - Dashboard/
        - dashboard.module.css
        - dashboard.tsx
        - index.ts
      - Customer/
        - customer.module.css
        - customer.tsx
        - index.ts
      - Sanctions/
        - sanctions.module.css
        - sanctions.tsx
        - index.ts
      - Drawdowns/
        - drawdowns.module.css
        - drawdowns.tsx
        - index.ts
      - Reports/
        - reports.module.css
        - reports.tsx
        - index.ts
      - .... etc
    - App.css
    - App.tsx
```

Most components that await on some computation/online resource fetch must have a skeleton loader for it. The skeleton loader can be implemented in two distinct ways:
1. Within the component itself with a boolean loading input state. As soon as the state becomes false, the data is rendered.
2. Loaders must be in a file adjacent to the components file with the suffix ".skeleton.tsx", e.g. the loader for cards.tsx would be named cards.skeleton.tsx 

Choose only one of these approaches for the application and stick to it throughout the app's lifecycle.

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
- Every POST that moves money or posts to FI requires an `Idempotency-Key`. The key is stored in SAP (`ZFS_LMSW_T017`).
- Writes send `version`. A mismatch returns 409 (optimistic lock).
- Paging and filters: `$top`, `$skip`, `$orderby`, `$filter` map to OData.

### Configuration

- One `.env` at the **project root** (copy `backend/.env.example` to it), read by the backend and the Vite dev server: `CLIENT_ORIGIN`, `APP_HOST`, `APP_ENV`, `LOG_LEVEL` and the `SAP_*` settings (see `.docs/specs/SAP_CONNECTION.md`). The backend reads it through `app/core/config.py` only. Start from the root.
- `APP_HOST=127.0.0.1` keeps the app on this machine; `APP_HOST=0.0.0.0` opens it to the local network (backend, dev server and CORS).
- `frontend/.env`: `VITE_BACKEND_URL` for the dev proxy.
- Secrets (SAP service password, external API keys) are never committed. They come from the environment or a key vault.
- Non-secret runtime configuration (SAP host per environment, service paths, timeouts) is held in an Azure configuration database. The backend loads it at startup. If that database is unreachable the backend cannot start. Open point 7.

---

## 5. Business objects and SAP tables

Package `ZFS_LMSW`, transport `DS4K907711`. How objects are created in SAP is in `.docs/specs/SAP_OBJECT_CREATION.md`. The schema is designed with the product owner before it is built. Naming and type rules are in `.docs/specs/DDIC_SPEC.md`. How the loan tables relate is in `.docs/design/LOANS_DATA_MODEL.md`. This section summarises them and must follow them.

### Conventions

- Names: tables `ZFS_LMSW_T###`, structures `ZFS_LMSW_ST###`, data elements `ZFS_LMSW_DE####` (sequential, never reused). Legacy `ZDE_LAS_*`, `ZFS_LAS_WEB_*` and `ZFS_LMSDEMO_*` objects are not reused.
- Every client-dependent table starts with `CLIENT` (`MANDT`) and includes `ZFS_LMSW_ST001` (logs: created and changed by, date, time and origin system for the external system, plus SAP created and changed). Maker-checker tables also include `ZFS_LMSW_ST002` (approved by, on, at).
- Company-code scoped objects key on `CLIENT`, `BUKRS` and the object's internal ID.
- Amounts are `CURR 21,2` with a currency field. Timestamps are `DEC 21,7` (UTC).
- Each business object has an internal ID from its own number range. SAP numbers are attributes, never keys.

| Object | Internal ID | SAP number |
| --- | --- | --- |
| Customer | `CUSTOMER_ID` (`CHAR10`) | `PARTNER` (`BU_PARTNER`) |
| Sanction | `SANCTION_ID` (`CHAR13`) | `SANCTION_RFHA` (`TB_RFHA`) |
| Drawdown | `DRAWDOWN_ID` (`CHAR13`) | `DRAWDOWN_RFHA` (`TB_RFHA`) |
| Fee, due, invoice, prepayment, receipt, allocation | `FEE_ID`, `DUE_ID`, `INVOICE_ID`, `PREPAY_ID`, `RECEIPT_ID`, `ALLOC_ID` (`NUMC10`) | none |

- Tables are shared by this application and the customer portal. Statuses come from `T005` for both.

### Masters and status

| Table | Purpose |
| --- | --- |
| `T001` | LMS Central user master |
| `T002`, `T003`, `T004` | Roles, permission matrix (role to action), user to role and company code |
| `T006`, `T007` | Document types, product types |
| `T021` | Customer, linked to the SAP Business Partner (`PARTNER`) |
| `T022` | Customer portal account (login and verification data), per customer |
| `T023` | Key individuals of a customer |
| `T029` | Interest rate history, per drawdown |
| `T005` | Status codes and transitions |
| `T037` | Field-based pushback, per process, base key and sub key |
| `T038` | Generic key/value store for dropdown values |

### Transactions

| Table | Object | Key (after `CLIENT`) |
| --- | --- | --- |
| `T024` | Document uploads, per process, base key and sub key | `PROCESS_KEY`, `BASEKEY`, `SUBKEY`, ... |
| `T025` | Sanction | `BUKRS`, `SANCTION_ID` |
| `T026` | Drawdown | `BUKRS`, `DRAWDOWN_ID` |
| `T027` | Fees and arrears (against a drawdown or a sanction) | `BUKRS`, `FEE_ID` |
| `T028` | Dues, pulled from TPM13 | `BUKRS`, `DRAWDOWN_ID`, `DUE_ID` |
| `T031` | Invoicing, one row per due | `BUKRS`, `INVOICE_ID`, `DUE_ID` |
| `T032` | Prepayment | `BUKRS`, `PREPAY_ID` |
| `T033` | Receipt, attached to the customer | `BUKRS`, `RECEIPT_ID` |
| `T034` | Receipt allocation, one row per allocation per run. A reversal sets `IS_CANCELLED` | `BUKRS`, `ALLOC_ID` |

### Ledger and operations

| Table | Purpose |
| --- | --- |
| `T017` | Request state and idempotency for mutating calls |
| `T030` | Interest accrual tracker (not yet defined) |
| `T035` | End-of-day runs (not yet defined) |
| `T036` | Statement of accounts (not yet defined) |
| `T051` | Field-level logs and status history (not yet defined) |

Number range objects (nine, one per internal ID), lock objects, the message class and authorisation objects are not defined yet. The earlier names `ZFS_WEB_NR`, `EZFS_WEB_*`, `ZFS_WEB_MSG`, `ZFS_WEB_ACT` and `ZFS_WEB_CO` are provisional.

The points still open in the schema are listed in section 10 of `.docs/specs/DDIC_SPEC.md`.

---

## 6. Status and maker-checker

### Workflow status (`STATUS`)

Statuses live in `T005` and are shared by staff and customers. A table that carries a workflow status has one `STATUS` field typed as `T005.STATUS_CODE` (`NUMC 3`). Tables do not add their own status flags (no portal status, no draft flag).

| Code | Status | Meaning | Editable |
| --- | --- | --- | --- |
| 1 | `DRAFT` | Maker preparing | Yes, by maker |
| 2 | `SUBMITTED` | Waiting for checker | No |
| 3 | `PUSHED_BACK` | Checker returned with remarks | Yes, by maker |
| 4 | `APPROVED` | Approved and posted | No |
| 5 | `REJECTED` | Rejected with remarks. Final | No |
| 6 | `CANCELLED` | Withdrawn by maker. Final | No |
| 7 | `CUST_SUBMITTED` | Customer sent it from the portal, waiting for the maker | No |
| 8 | `CUST_RETURNED` | Maker returned it to the customer with remarks | Yes, by customer |

### Lifecycle status (after approval only)

- Sanction: `ACTIVE`, `EXPIRED`, `CLOSED`
- Drawdown: `ACTIVE`, `CLOSED`, `REVERSED` (open point 6)
- Receipt: `UNALLOCATED`, `PARTIAL`, `ALLOCATED`, `REVERSED`. A reversed allocation is marked with `IS_CANCELLED` on its `T034` row.
- Charge, prepayment, customer, rate: `ACTIVE` or `CLOSED`

No lifecycle status field is in the schema yet (open point 12). Overdue and DPD are derived by reports from the schedule. They are not stored.

### Transitions

Held in `T005`, not hard-coded. The transition columns are not defined in the schema yet (open point 12).

| From | Action | To | Role | Remark |
| --- | --- | --- | --- | --- |
| `DRAFT`, `PUSHED_BACK` | `SUBMIT` | `SUBMITTED` | Maker | No |
| `DRAFT`, `PUSHED_BACK` | `CANCEL` | `CANCELLED` | Maker | No |
| `SUBMITTED` | `APPROVE` | `APPROVED` | Checker | No |
| `SUBMITTED` | `PUSHBACK` | `PUSHED_BACK` | Checker | Yes |
| `SUBMITTED` | `REJECT` | `REJECTED` | Checker | Yes |

Customer-portal path (planned): the customer `SUBMIT`s to `CUST_SUBMITTED`. The maker `ACCEPT`s it to `DRAFT`, `ASK_CUSTOMER` returns it to `CUST_RETURNED` (remark mandatory, shown to the customer), or `REJECT`s it. The customer re-`SUBMIT`s from `CUST_RETURNED`.

Pushbacks are recorded in `T037` (date, time, user, role, outcome and remark per process, base key and sub key), with `TURN_COUNT` as the round. `T024` uses the same element to keep one document version per round. The customer master holds no round counter and no submit or return timestamps. Status history is planned in `T051`.

`ZCL_FS_LMSW_WF` checks on every action: role, maker is not checker for checker actions, mandatory remark, and writes one history row. Optimistic locking with a `VERSION` field is not in the schema yet (open point 12).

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
| 1 | Customer creation and KYC | `/customers` | `T021`, `T023`, `T024` | No |
| 2 | Sanction creation | `/sanctions` | `T025` | No |
| 3 | Sanction approval | queue | `T025` | No |
| 4 | Drawdown creation | `/drawdowns` | `T026` | No |
| 5 | Drawdown approval | queue | `T026` | Yes, after drawing-power check |
| 6 | Invoice report | `/invoices` | `T031` | No |
| 7 | Receipt creation | `/receipts` | `T033` | No |
| 8 | Receipt approval | queue | `T033` | Yes |
| 9 | Receipt allocation | `/receipts/{no}/allocate` | `T034` | Yes |
| 10 | Fees and charges | `/charges` | `T027` | Yes, on approval |
| 11 | Penal interest | `/charges?type=PENAL` | `T027` | Posted by EOD |
| 12 | Prepayment | `/prepayments` | `T032` | Yes, on approval |
| 13 | Loan account statement | `/statements` | `T036` (read, not yet defined) | No |
| 14 | Reports (DPD, exposure, ROI) | `/reports/*` | read-only views | No |
| 15 | Interest rate change (open) | `/rates` | `T029` | No |

Dues (`T028`) are pulled from TPM13 and tracked in invoicing (`T031`) once posted. A receipt belongs to the customer and is tied to a sanction and drawdown only when allocated (`T034`).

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

## 8. SAP OData services (in `ZFS_LMSW`)

Seven OData V4 services, one per business area. Entities, actions, write rules, names and build order are in `.docs/design/ODATA_SERVICES.md`.

| Binding | Covers | Stage |
| --- | --- | --- |
| `ZFS_LMSW_SB_ACCESS_O4` | Users, roles, permissions, user roles | All |
| `ZFS_LMSW_SB_MASTER_O4` | Status codes, document types, product types, dropdown values | Reference |
| `ZFS_LMSW_SB_CUSTOMER_O4` | Customers, key individuals | 1 |
| `ZFS_LMSW_SB_LOAN_O4` | Sanctions, drawdowns, fees, dues, rate changes, prepayments | 2 to 5, 10 to 12, 15 |
| `ZFS_LMSW_SB_COLLECTION_O4` | Receipts, allocations, invoices | 6 to 9 |
| `ZFS_LMSW_SB_WORKFLOW_O4` | Approval queue, documents, pushbacks, status history | All |
| `ZFS_LMSW_SB_REPORT_O4` | Statement, DPD, exposure, ROI, EOD runs | 13, 14, Ops |

Every workflow entity exposes the bound actions `submit`, `pushBack`, `approve`, `reject`, `cancel`, all calling one shared workflow class.

Standard SAP APIs usable as they are: Business Partner (customer master), company code and GL reads, and the FI posting call inside `ZCL_FS_LMSW_POST`.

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

- One route tree for operations, in `routes/AppRoutes.tsx`, inside `MainLayout`.
- A shared status component renders `wfStatus`, `lifeStatus`, last action, remarks and buttons from `allowedActions`. Every screen uses it.
- Status labels and colours come from `GET /api/status/codes`. Nothing hard-coded.
- No business data in local storage. Only the sign-in token and UI state.
- Lists are paged. Screens load only what they show.
- No offline mode in the first release.

---

## 10. Build sequence

1. ✅ Frontend (Vite + React + Tailwind) and backend base (FastAPI layers, pytest). Root `npm run dev` runs both.
2. Agree open decisions (section 12).
3. Make the DDIC design consistent. The product owner creates package `ZFS_LMSW` and transport `DS4K907711`. Then create the DDIC objects and the nine number range objects (see `.docs/specs/SAP_OBJECT_CREATION.md`).
4. Create the status structure first (`T005`, `T037`, `T051`, `ZCL_FS_LMSW_WF`). Every object depends on it.
5. Create masters and their OData services. Smoke-test with `CUST_O4`.
6. Backend: SAP client (CSRF, paging, retry), identity, generic status endpoints.
7. Customer, sanction and drawdown (stages 1–5), end to end.
8. Read-only screens: statement and reports (13, 14).
9. Receipts, allocation, charges, prepayment (7–12).
10. EOD job and audit screen.
11. Test end to end in the supported browsers. Tune the slowest screens against SAP response times.

---

## 11. Not verified

- Where this file and `.docs/specs/DDIC_SPEC.md` differ on DDIC rules, `DDIC_SPEC.md` wins.
- Field lists of `ZFS_LMSDEMO_T009`, `T012`, `T013`, `T015`–`T019`, `T021`–`T023` were not read.
- No ABAP source was read. Rules per report are from names and descriptions only.
- Status values seen in sample data (`01`, `02`, `3`, `S`) are not confirmed as a full list.
- New OData entity and binding names exist only after they are created and published in SAP.
- Existing custom services (`zfs_sb_*`) from the earlier reference are for a treasury product set. Their fit for LMS is unchecked.

---

## 12. Open decisions

### Decided

- **Customer key.** `CUSTOMER_ID` is the internal ID from a number range. The SAP Business Partner number (`PARTNER`) is an attribute.
- **Table prefix.** `ZFS_LMSW_T###`, `ST###` and `DE####` for the new objects. Legacy `ZFS_LMSDEMO_*` objects are not reused.
- **Mobile.** Out of scope for this release (see `AGENTS.md`).
- **Customer portal.** A separate solution that shares these tables. This repository has no portal.
- **Statuses.** All workflow statuses come from `T005`. No per-table portal or draft flags.

### Open

1. **Approach A or B.** Keep the existing ABAP reports as the rule engine (A, recommended), or rebuild the rules in Python and retire the reports (B)?
2. **Identity to SAP.** Decided: one SAP user per LMS user. Until those users exist, all LMS users share one SAP user. This is for development only, because SAP cannot tell the users apart. How users are propagated is still open.
3. **Stage 8 (receipt approval).** Separate report, or the status inside R006? Confirm the shared status model covers it.
4. **Penal rate.** A spread on the product with a per-sanction override, or kept on the sanction (`T025`)?
5. **Stage 15, interest rate change.** Decided: it needs maker-checker. Whether it is its own stage is still open. (`T029` holds the history.)
6. **Lifecycle values.** Is `REVERSED` needed for a drawdown?
7. **Config changes.** Maker-checker on configuration through the same SAP workflow, or the Azure configuration database with its own approval? Is the Azure database needed at all, or can config live in SAP?
8. **Permission matrix changes.** Should changes to `T003` need maker-checker?
9. **Treasury OData reuse.** Reuse the earlier `zfs_sb_*` services where fields match, or keep them for treasury only?
10. **Origin system values.** Which solutions exist and what codes the origin fields in `ST001` and `ST002` hold (`CHAR 5`, against the `T038.CODE` length).
11. **Pushback table.** `T037` has `TURN_COUNT` but no key yet and no field naming the pushed-back field.
12. **Workflow fields in the schema.** `STATUS` is missing on most transaction tables, and `T005` has no transition columns, lifecycle status or `VERSION` lock field.
13. **OData and class names.** Decided: see `.docs/design/ODATA_SERVICES.md`, section 4.
14. **Remaining schema points.** Listed in section 10 of `.docs/specs/DDIC_SPEC.md`.

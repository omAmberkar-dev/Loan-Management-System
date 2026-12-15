# LMS Architecture: Screens and OData (web and app)

Scope: one codebase that runs as a website and as a mobile app. Data comes from SAP through the OData services listed in the "API List" tab of the reference sheet, and from the screens listed in the "Module Pool Implementation", "Ottk screen" and "Deal ID screen" tabs.

Source: Google Sheet `1T0XB4yLNbnWehOuxGQP82qbQ4Jdnf3U8VzIWX8UJSDo`, tab "API List" (gid 1903388791), plus the "Table List" and screen tabs.

## 1. What the sheet gives us, and what it does not

| Item | Found in sheet | Fit for LMS |
| --- | --- | --- |
| Standard SAP OData | Company Code (1), Business Area (2), Business Partner (3), GL accounts (14), BAPI_DOCUMENT_CREATE2 / CHANGE2 (10) | Use directly |
| Standard SAP posting | FB01 posting (22), TBB1 posting (21) | Use for fees, interest, principal postings |
| Custom OData (`zfs_sb_*`) | Bank payment (4), interest rate instrument (5), LC (6), FX (7), deal items (8), dynamic gateway (9), facility (11), class ID (12), TRM masters (13), LAS sanction table (15), security deal (16), bank key (17), BP PAN and other details (18), DMS (19), house bank account (20) | Reuse where entities match; check fields before use |
| Screens | Module pool `zsgtsf1` (SLC), OTTK screen, DTTK screen, Deal ID screen | Treasury and SLC screens, not LMS. Use as layout pattern only. |
| LMS-specific OData | None | **Gap** (section 5) |

The sheet describes a treasury and securities product set (SLC, OTTK/DTTK, LC, FX). LMS screens are not there. The LMS screens are the 24 reports in SAP package `ZFS_LMS_2026`, described in the earlier design. Those give the screen list. The OData list gives the data access.

## 2. Architecture

```
            ┌──────────────────────────────────────────────┐
            │  One front-end codebase (React + Vite)        │
            │  responsive web  │  same bundle in app shell  │
            └──────────────┬───────────────────────────────┘
                           │ HTTPS, JSON (one contract)
            ┌──────────────▼───────────────────────────────┐
            │  BFF: Node API (server/)                      │
            │  auth, roles, maker-checker rules, mapping    │
            │  of OData to screen models, caching           │
            └──────────────┬───────────────────────────────┘
                           │ OData V2 / V4 over HTTPS, SAP login
            ┌──────────────▼───────────────────────────────┐
            │  SAP (client 100)                             │
            │  standard APIs + zfs_sb_* services + BAPIs    │
            └──────────────────────────────────────────────┘
```

Why a BFF: browsers and mobile apps cannot call SAP directly (CORS, SAP login, certificates). The BFF gives both targets one API, and keeps SAP credentials on the server.

App packaging:

- **Website:** the Vite build, served by the Node server.
- **Mobile app:** the same build wrapped in a Capacitor shell (Android and iOS). It calls the same BFF.
- One set of screens. Layout uses breakpoints; touch targets are sized for phones.

Layers inside the BFF:

| Layer | Responsibility |
| --- | --- |
| Routes / controllers | HTTP, session, role check, input validation |
| Screen services | One per stage: builds the screen model from OData (for example `sanction.mjs`) |
| Workflow | Draft → pending → approved / rejected; maker ≠ checker |
| OData client | Calls SAP, handles paging, retries, `$batch`, CSRF token |
| Jobs | End-of-day: accrual, penal, billing, DPD |

Rules: screens hold no business logic; the BFF never stores data itself, it reads and writes through SAP.

## 3. Stage to screen to OData map

| # | Stage | Screen (from the LMS report set) | OData / BAPI from sheet | Notes |
| --- | --- | --- | --- | --- |
| 1 | Customer Creation | Customer form | 3 Business Partner (`A_BusinessPartner`), 18 BP PAN and other details, 17 Bank key, 1 Company code | Standard BP first. PAN and GST come from 18. |
| 2 | Sanction Creation | Sanction form | 15 LAS sanction table, 13 TRM masters (product, transaction, flow types), 11 Facility CRUD, 12 Class ID CRUD | 15 must be checked for LMS fields |
| 3 | Sanction Approval | Approval queue, approve/reject | 15, 19 DMS (attached sanction document) | Checker role |
| 4 | Drawdown Creation | Drawdown form, cash-flow preview | 8 Deal item CRUD (main flow, add flow, condition, payment), 5 Interest rate instrument CRUD, 20 House bank account | Interest rate from 5 |
| 5 | Drawdown Approval | Approval queue | 8, 21 TBB1 posting, 22 FB01 posting, 10 BAPI_DOCUMENT_CREATE2 as fallback | Posting on approval |
| 6 | Invoice Report | Report list and PDF | 8 (read), 19 DMS (stored PDF) | PDF from the existing form |
| 7 | Receipt Creation | Receipt form | 4 Bank payment ID, 20 House bank account | Receipt from bank data |
| 8 | Receipt Approval | Approval queue | 8, 21 | Checker role |
| 9 | Receipt Allocation | Allocation screen | 8, 21, 22 | Interest first, then principal FIFO |
| 10 | Fees and Charges | Fee entry, approval | 14 GL read (fee accounts), 8 (condition), 22 FB01 | Maker/checker |
| 11 | Penal Interest | Penal list (system-generated) | 8 (condition), 22 | Posted by job |
| 12 | Prepayment | Prepayment form, approval | 8, 21, 22 | Principal reduction |
| 13 | Loan Account Statement | Statement view and PDF | 8 (read), 21 (read), 14, 19 | Read-only |
| 14 | Reports (DPD, Exposure, ROI) | Dashboards | 15, 8, 5 | Read-only |

Gaps where no sheet service matches: fee and penal condition tables for LMS, DPD data, and interest accrual per day. These need either a new `zfs_lms_*` OData service on top of the `ZFS_LMSDEMO_T0xx` tables, or BAPIs.

## 4. Screen and workflow rules

- Each stage has the same four screens: list, create/edit, detail, approval queue.
- Roles: maker, checker, operations, auditor, admin. Same as the earlier design.
- Maker ≠ checker, enforced in the BFF, not only in the UI.
- Drawing power is re-read from SAP at drawdown approval, not taken from the screen.
- Every approval writes an audit entry in SAP.

## 5. Gaps to close before building

1. **LMS OData services.** No service in the sheet exposes `ZFS_LMSDEMO_T004`, `T005`, `T008`, `T014`, `T020`. Decide: create `zfs_lms_*` OData V4 services (same pattern as the `zfs_sb_*` ones), or call the existing reports. I recommend new OData services.
2. **Check field fit of 15 (LAS sanction) and 8 (deal items)** before using them for LMS. They belong to the treasury product set.
3. **Standard APIs are usable now:** 1, 2, 3, 14, 21, 22.
4. **Two sheet entries have no URL:** BAPI row 10 and "Adhoc Limit" in the OTTK tab. Confirm before use.
5. **Screen naming:** the sheet tabs use "OTTK", "DTTK", "SLC". These are treasury names. Keep LMS names in the UI.

## 6. Build order

1. BFF skeleton: session, OData client (CSRF, paging), one smoke call to API 3 (Business Partner).
2. Stage 1 end to end (customer screen over API 3 and 18).
3. Stage 13 and 14 read-only screens, since they need no writes.
4. Stages 2–5 with the maker-checker flow.
5. Stages 7–9, then 6.
6. Stages 10–12 and the end-of-day job.
7. Packaging the same build as the mobile app shell.

Nothing is scaffolded yet. The next step is the BFF skeleton and the OData smoke test, once you confirm the choices in section 5.

## 7. Decisions needed from you

1. Create new LMS OData services in SAP (recommended), or call the existing reports?
2. Confirm the mobile shell: Capacitor (same web code) or React Native (separate screens)? Capacitor is recommended, since it reuses this design.
3. Should the sheet's `zfs_sb_*` services be reused for LMS where the fields match, or kept for the treasury product only?

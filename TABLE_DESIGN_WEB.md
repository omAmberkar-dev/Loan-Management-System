# LMS Web: table design, based on ZFS_LAS_2026 and ZFS_LMS_2026

Status: proposal only. Nothing has been created in SAP. Field lists were read from SAP ADT for the tables marked **read**. The rest are not verified.

## 1. What the two packages give us

| Source | What we reuse | Evidence (read from SAP) |
| --- | --- | --- |
| `ZFS_LMS_2026` customer master `ZFS_LMSDEMO_T001` | Full BP-based customer field set (name, address, PAN, TAN, LEI, CIN, GST, contacts, rating, segment) | **read** |
| `ZFS_LMS_2026` sanction `ZFS_LMSDEMO_T004` | Sanction header fields, status `zstatus` char 2 (`01` created, `02` approved), `zapproved_on/at` | **read** |
| `ZFS_LAS_2026` customer master `ZFS_LAS_WEB_T009` | Same customer domain as the web app, with portal status, submission rounds, draft JSON, and the shared `ZFS_LAS_LOG_STRUC` include | **read** |
| `ZFS_LAS_2026` change request `ZFS_LAS_WEB_T044` | Maker-checker header: `status`, `maker_user`, `maker_at`, `checker_user`, `checker_at`, `customer_reason` | **read** |
| `ZFS_LAS_2026` field change log `ZFS_LAS_WEB_T086` | Field-level before/after log with actor and role | **read** |
| `ZFS_LAS_2026` event history `ZFS_LAS_WEB_T030` | Event history with `action`, `actor_user`, `actor_role`, `status_before/after`, `remark`, `before_json/after_json` | **read** |
| `ZFS_LAS_2026` users `ZFS_LAS_WEB_USR` | User master with role, active and blocked flags, and audit columns | **read** |
| `ZFS_LAS_2026` log include `ZFS_LAS_LOG_STRUC` | Standard audit include: `created_by/time/date`, `changed_by/time/date` | **read** |
| Number ranges `ZFS_LMS03`, `ZFS_LMSDEM`, others | Existing SNRO objects in `ZFS_LMS` and `ZFS_LMS_2026` | search |

Naming: LMS tables use `ZFS_LMSDEMO_T0xx`. LAS web tables use `ZFS_LAS_WEB_Txxx`. Both use `ZDE_` / `ZDT_` data elements. The web tables use prefix `ZFS_WEB_` in the design doc, with the package `ZFS_LMS_WEB`.

## 2. Recommended table set for Stage 1 (customer)

Only Stage 1 is built first, so this is the minimum. Each table below carries the maker-checker columns from section 3.

| Table | Purpose | Key | Based on |
| --- | --- | --- | --- |
| `ZFS_WEB_CUST` | Customer master, one row per customer | `MANDT`, `CUST_ID` | `ZFS_LAS_WEB_T009` + `ZFS_LMSDEMO_T001` |
| `ZFS_WEB_CUSTG` | GST registrations (child) | `MANDT`, `CUST_ID`, `GST_SEQ` | `ZFS_LMSDEMO_T003` |
| `ZFS_WEB_CUSTE` | Email and phone contacts (child) | `MANDT`, `CUST_ID`, `CONTACT_SEQ` | `ZFS_LMSDEMO_T002` |
| `ZFS_WEB_CHGH` | Maker-checker change header (one per submitted change) | `MANDT`, `CHG_ID` | `ZFS_LAS_WEB_T044` |
| `ZFS_WEB_CHGF` | Field-level change log (old and new value per field) | `MANDT`, `CHG_ID`, `FIELD_KEY` | `ZFS_LAS_WEB_T086` |
| `ZFS_WEB_STHIS` | Workflow event history for every object | `MANDT`, `EVENT_UUID` | `ZFS_LAS_WEB_T030` |
| `ZFS_WEB_USR` | Web users with role and company code | `MANDT`, `USER_ID` | `ZFS_LAS_WEB_USR` |
| `ZFS_WEB_ROLE` | Roles and their actions (maker, checker, viewer, admin) | `MANDT`, `ROLE_ID` | `ZFS_LAS_ROLE` |

Stage 2 and 3 (sanction) will add `ZFS_WEB_SANC` on the same pattern as `ZFS_LMSDEMO_T004`. Stage 4 and 5 (drawdown) will add `ZFS_WEB_DRAW` on the pattern of `ZFS_LAS_WEB_T004`. Those are not built yet.

## 3. Standard columns on every workflow table

Copied from the LAS pattern (T009, T044, T030), so one set of rules works for all stages:

| Column | Type | Purpose |
| --- | --- | --- |
| `WF_STATUS` | CHAR 20 | `DRAFT`, `SUBMITTED`, `PUSHED_BACK`, `APPROVED`, `REJECTED`, `CANCELLED` |
| `LIFE_STATUS` | CHAR 20 | Set after approval only (`ACTIVE`, `CLOSED`, and so on) |
| `MAKER_USER` | CHAR 100 | User who submitted |
| `MAKER_AT` | TIMESTAMPL | When submitted |
| `CHECKER_USER` | CHAR 100 | User who approved, pushed back or rejected. Must differ from maker. |
| `CHECKER_AT` | TIMESTAMPL | When checked |
| `LAST_REMARK` | STRING | Mandatory on pushback and reject |
| `VERSION` | INT4 | Optimistic lock: a write with a stale version is rejected |
| `CREATED_BY` / `CREATED_DATE` / `CREATED_TIME` / `CHANGED_BY` / `CHANGED_DATE` / `CHANGED_TIME` | from `ZFS_LAS_LOG_STRUC` | Audit include |

`ZFS_WEB_CUST` also keeps the LAS fields `DRAFT_JSON` (STRING) and `SUBMISSION_ROUND` (INT4), so a half-finished form can be saved without a workflow record.

## 4. Key ZFS_WEB_CUST fields (proposal)

- Identity: `CUST_ID` (CHAR 10, number range), `PARTNER` (BP number, links to SAP business partner), `CUSTOMER_TYPE`, `LEGAL_ENTITY_TYPE`
- Name and address: `CLIENT_NAME`, `CONTACT_NAME`, address 1/2, city, district, state, postal code, country (primary and secondary as in `ZFS_LMSDEMO_T001`)
- Statutory IDs: `PAN`, `TAN`, `LEI`, `CIN`, `COMP_REGNO`, `UCIC`, `AADHAAR` (masked), `UDYAM_REG_NO`, `MSME_STATUS`
- Bank: `AC_NO`, `AC_NAME`, `BANK_NAME`, `BRANCH`, `IFSC`
- Contact: `MOBILE_NO`, `EMAIL`, `DATE_OF_BIRTH`, `YEAR_EST`
- Relationship: `RM` (relationship manager BP), `RATING_SCORE`, `RATING_AGENCY`, `SEGMENT_LIST`
- Status and audit: section 3

## 5. Open points for the sheet

1. **Package and prefix:** `ZFS_LMS_WEB` and `ZFS_WEB_`, as in the design doc, or follow the LAS naming (`ZFS_LAS_WEB_`)?
2. **Customer key:** `CUST_ID` from a new number range (`ZFS_WEB01`?), or reuse `PARTNER` as the key?
3. **Change request table (`ZFS_WEB_CHGH`):** required for every edit after approval, or only for approved customers?
4. **Aadhaar:** store it at all, or only a masked value? (Compliance decision.)
5. **Encryption of PAN and Aadhaar:** field-level, or plain? LAS stores the password hash in `ZFS_LAS_WEB_T009`, so the pattern exists.
6. **Role table:** reuse `ZFS_LAS_ROLE` and `ZFS_LAS_USR_ROLE` directly, or create separate web tables?
7. **Software component and transport layer** for the new package (needed before creation).

## 6. Not verified

- Field lists for `ZFS_LMSDEMO_T002`, `T003`, `ZFS_LAS_WEB_T045`, `T041`, `ZFS_LAS_ROLE`, and the number range objects were not read in detail.
- The full LAS package has about 90 tables and the LMS package about 24. This design uses only the ones listed above.

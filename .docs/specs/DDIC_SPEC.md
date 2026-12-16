# SAP DDIC Specification

Rules and decisions for creating SAP Data Dictionary (DDIC) objects for the Loans Management System (LMS). Read this before creating or changing any table, structure, data element or domain. Read `.docs/design/LOANS_DATA_MODEL.md` for what the tables mean and how they relate.

This file records decisions the product owner has confirmed. It is not a guess at best practice. Where a topic is undecided it is listed in section 10 and must not be implemented until confirmed. Keep this file updated: when a new decision arrives, add it here and add a line to the changelog (section 11). Ask the product owner what you are about to encode before you encode it.

## 1. Design workflow

- The schema is designed and agreed with the product owner before anything is built. The agreed design covers the list of tables, every table and structure field by field, and every custom data element with the fields that use it.
- Initial reference point: the design workbook where the schema was first drafted, with every table, field and data element listed, is at <https://docs.google.com/spreadsheets/d/1WHCu-iqYONopiwhNYe93hwORiIGqea_MmPKLT1QkNow/edit>. This is the only place a workbook is linked. Do not cite it, its tabs or its rows from code or other documentation.
- The design is an exact description of what will be built. Do not build anything it does not say, and do not leave anything in it that will not be built.
- Agents propose schema changes and the product owner confirms them. Do not treat an unconfirmed proposal as a decision.
- Model the schema conceptually: tables, fields, data elements, statuses and their meaning. Apart from that one link, code, tests, comments, configuration and documentation never refer to a spreadsheet, workbook, tab, row, column, cell or file ID as the place a rule or a field comes from. Name the concept (`T021.STATUS`, the `Remarks` element) and state the rule.
- The design is consistent in naming and types before anything is created in SAP.
- Creating anything in SAP is out of scope for agents under the "Out of scope" section of `AGENTS.md`. It needs the product owner to lift that rule explicitly for the task. Package, transport and creation steps are in `.docs/specs/SAP_OBJECT_CREATION.md`.
- Legacy objects are ignored. Do not reuse `ZDE_LAS_*`, `ZDT_LAS_*`, `ZFS_LMSDEMO_*`, `ZAPPR_REMARKS`, `/ACCGO/E_REMARKS` or the `ZFS_LAS_WEB_*` tables. The legacy source recorded against a field is for traceability only. New objects are created instead.

## 2. Naming

| Object | Pattern | Notes |
| --- | --- | --- |
| Transparent table | `ZFS_LMSW_T###` | 3 digits, as numbered in the table list |
| Structure | `ZFS_LMSW_ST###` | `ST001` logs, `ST002` approval logs |
| Data element | `ZFS_LMSW_DE####` | `DE0001` to `DE9999`, sequential. Numbers are assigned in order of first use and are never reused or renumbered |
| Domain | `ZFS_LMSW_DM####` | Proposed only. No domain is defined yet except the shared frequency domain (section 6) |

- Field names are `UPPER_SNAKE_CASE`, with no spaces, no trailing spaces and no mixed-case element names.
- The client field is always named `CLIENT`, with element `MANDT`, type `CLNT`, length 3, and is the first key field of every client-dependent table.
- Address prefixes: `R_` is the registered address, `COMM_` is the communication (secondary) address.
- Avoid risky names: `TYPE`, `TIME` and `DATE` exist in the current design and are flagged for renaming. Do not add new ones.
- Spell labels correctly. Field names that already carry a typo (`ISSUE_INTREST`, `UNTIS_CALC_PRICE`, `IS_COLLECTON_UPDATED`) are kept until a rename is agreed. Do not copy the typo into new fields.

## 3. How a field is defined

Every field of a table or structure is defined by: name, key flag, data element, base type, length, decimals, description (the label), a reference to a related table or field, and a design note.

- A table or structure has an ID and a description. `.INCLUDE` lines include a structure (`ZFS_LMSW_ST001`, `ZFS_LMSW_ST002`).
- The data element is one of two things:
  - A standard SAP element, when one matches in meaning, type and length (`MANDT`, `BUKRS`, `WAERS`, `BU_PARTNER`, `GJAHR`, `VVSART`, `TB_RFHA`, `RANL`, and so on).
  - The placeholder `ZFS_LMS_DT00`, meaning "needs a custom data element". The placeholder is never created in SAP. The implementing agent replaces each placeholder with the `DE####` assigned to that field in the data element catalogue.
- The description is the field label and is used as the data element label. Keep it short and clean: no lengths, no notes, no "T001 calls it ...". Notes go in the design note.
- Base type, length and decimals define the data type. Never leave decimals blank on `CURR`, `QUAN` or `DEC` fields.
- The design note holds the reasoning behind a field, open points ("to resolve", "to review") and the shared-element note.

## 4. Data elements

- Every field that needs a custom element gets a specific data element. Generic technical names (`CHAR20`, `NUMC08`, `INT4`, `DATS`, `TIMESTAMPL`) are not used as data elements.
- One data element per distinct meaning. Two fields share one element only when their label (Description), base type, length and decimals are identical. Example: every remark field uses the same `Remarks` element.
- Fields with the same meaning but different roles get different elements. Example: `Old Interest Calculation Method` and `New Interest Calculation Method`.
- When values come from the same set but the meaning differs, use different data elements over one shared domain. Example: `INT_FREQ` / `INTEREST_FREQUENCY` (Interest Repayment Frequency) and `PRINCIPLE_REPAYMENT_FREQ` (Principle Repayment Frequency) share a frequency domain, both `CHAR2`.
- Reuse first. Before creating a data element, structure, domain or table pattern, look for an existing one (the data element catalogue, section 8 below, and the standard SAP elements) and reuse it when the meaning, type and length match. Create a new one only when the need varies from what exists. Only things that will be needed again and again when modelling new items belong in this spec as rules. A one-time creation that will not recur (for example a length chosen for a single field) is recorded in that field's design note only, not here.
- Keep an exact-match standard element for business concepts that SAP already defines (`BUKRS`, `WAERS`, `BU_PARTNER`, `GJAHR`, `VVSART`). Do not borrow a standard element only because its type fits. A standard element with a misleading label (`PKOND`, `TM_PZINS`, `TPM_AMOUNT`) is under review.
- Dropdown fields (for example `INTEREST_TYPE`, `IS_SECURED`) are kept as dropdown only: a short code field, with the values stored in `ZFS_LMSW_T038` under a `CONTEXT_KEY`.

## 5. Common type decisions

Only types that recur across tables are listed. Check this table first (reuse first, section 4) and add a row only when a type will be needed again.

| Concept | Type | Notes |
| --- | --- | --- |
| Client | `CLNT 3`, `MANDT` | |
| User ID | `CHAR 40` | Includes `XTRNL_*_BY` fields. `SAP_*_BY` stay `CHAR 12` |
| Process key | `CHAR 5` | One element across `T005`, `T007`, `T017`, `T024`, `T037` |
| Status code (workflow) | `NUMC 3` | Defined in `T005`. One element for `T005.STATUS_CODE` and every `STATUS` field |
| Pushback round | `NUMC 2` | `TURN_COUNT`. One element for `T024` and `T037` |
| Flag | `CHAR 1` | `X` is true, blank is false. Each flag has its own specific element |
| Remark | `CHAR 255` | One shared element |
| Amount | `CURR 21,2` | Needs a `CUKY` field in the same table (`CURRENCY`, `WAERS`) |
| Date | `DATS 8` | One element per meaning |
| Time | `TIMS 6` | One element per meaning |
| Long timestamp | `DEC 21,7` | UTC. Matches `TIMESTAMPL` |
| Dropdown code | `CHAR 2` | Values in `T038` |
| Rates | `DEC`, as defined per field | Unification of rate lengths is pending (section 10) |

## 6. ID model

Each business object has an internal ID, generated from an SAP number range, and an optional SAP counterpart for objects SAP itself posts or tracks.

| Object | Internal ID | Type | SAP counterpart | SAP type |
| --- | --- | --- | --- | --- |
| Customer | `CUSTOMER_ID` | `CHAR 10` | `PARTNER` | `BU_PARTNER` |
| Sanction | `SANCTION_ID` | `CHAR 13` | `SANCTION_RFHA` | `TB_RFHA` (`VTBFHA-RFHA`) |
| Drawdown | `DRAWDOWN_ID` | `CHAR 13` | `DRAWDOWN_RFHA` | `TB_RFHA` |
| Fee | `FEE_ID` | `NUMC 10` | none | |
| Due | `DUE_ID` | `NUMC 10` | none | |
| Invoice | `INVOICE_ID` | `NUMC 10` | none | |
| Prepayment | `PREPAY_ID` | `NUMC 10` | none | |
| Receipt | `RECEIPT_ID` | `NUMC 10` | none | |
| Allocation | `ALLOC_ID` | `NUMC 10` | none | |

- `CUSTOMER_ID`, `SANCTION_ID` and `DRAWDOWN_ID` each use one data element in every table. Do not type them as `TB_RFHA`, `RANL`, `KUNNR` or a technical type.
- The internal ID is the key. The SAP counterpart is an attribute, never a key. It lives only in `T025` (`SANCTION_RFHA`), `T026` (`DRAWDOWN_RFHA`) and `T028` (`DRAWDOWN_RFHA`, supplied by TPM).
- Each internal ID needs its own number range object. Nine objects are needed. They are not created yet.
- `REQUEST_ID` is not used as a business identifier. It remains only in `T017` as the idempotency key.
- `SECURITY_ID` and `COLLATERAL_ID` use `RANL` (Securities Class ID). They are for future product types and for collateral tracking. There is no collateral table yet.
- `LOT_ID` is the lot assigned to flows, a grouping strategy for flow types in SAP.

## 7. Table design rules

- Keys: `CLIENT`, then `BUKRS` where the object is company-code scoped, then the object's internal ID. A child key adds its own ID (for example `T031` is `INVOICE_ID` plus `DUE_ID`, see `.docs/design/LOANS_DATA_MODEL.md`).
- Normalised children. A child table carries `BUKRS` and its parent's internal ID. It does not copy `PARTNER`, `CUSTOMER_ID` or `PRODUCT_TYPE` from the parent. Where a sanction link is useful on a drawdown-level table, `SANCTION_ID` stays as a plain foreign key.
- Receipts attach to the customer first (`T033.CUSTOMER_ID`). They attach to a sanction and a drawdown only when allocated, and only in `T034`.
- Fees attach to a drawdown or a sanction (`T027`): populate `SANCTION_ID` alone for a sanction-level fee, or `DRAWDOWN_ID` for a drawdown-level fee.
- An allocation is never deleted or negated. A reversal is marked with `IS_CANCELLED` on the `T034` row.
- Include `ZFS_LMSW_ST001` (logs) in every table. Include `ZFS_LMSW_ST002` (approval logs) in maker-checker tables. Do not add your own approval fields beside `ST002`.
- Business rules (status transitions, maker-checker, allocation, interest, posting) live in SAP, not in the DDIC design. Tables store state. Do not add fields only to let React or FastAPI reimplement a rule.
- One set of tables for every solution. The staff web app and the customer portal (a separate solution, not in this repository) share the same SAP tables. Do not create per-solution copies or a `SOURCE` field. The solution that acted is recorded by the origin fields in `ST001` (`XTRNL_CREATED_ORIGIN`, `XTRNL_CHANGED_ORIGIN`).
- Statuses come from `T005`, for staff and customers alike. Do not add table-specific status fields or flags (portal status, draft flag). A table that needs a workflow status carries one `STATUS`, typed as the `T005.STATUS_CODE` data element. Codes: 1 Draft, 2 Submitted, 3 Pushed back, 4 Approved, 5 Rejected, 6 Cancelled, 7 Customer submitted, 8 Returned to customer.
- Customer portal login and verification data (password hash, registration and verification timestamps) lives in `T022`, keyed by `CUSTOMER_ID`, not in the customer master `T021`.
- A pushback round is derived from the pushback record (`T037`), which carries `TURN_COUNT`, the same element `T024` uses to keep one document version per round. The customer master holds no round counter and no submit or return timestamps. Those are history, kept in the status history (`T051`).
- Origin fields are in `ST001` (create and change) and `ST002` (approval), so any action is traceable to the solution that performed it.

## 8. Reused structures and tables

| Object | Use |
| --- | --- |
| `ZFS_LMSW_ST001` | Logs: external-system created/changed by, date, time and origin system, plus SAP created/changed by and timestamp |
| `ZFS_LMSW_T022` | Customer portal account: login and verification data, one row per customer with a portal account |
| `ZFS_LMSW_ST002` | Approval logs: external approved by, date, time and origin system, plus SAP approved by, date and time |
| `ZFS_LMSW_T038` | Generic key/value store for dropdowns, keyed by `CONTEXT_KEY` and `CODE` |
| `ZFS_LMSW_T017` | Idempotency tracking for mutating calls, keyed by process, request, customer and object |
| `ZFS_LMSW_T024`, `T037` | Generic by `PROCESS_KEY`, `BASEKEY` (customer ID) and `SUBKEY` (sanction / drawdown / receipt / invoice ID) |

## 9. Current coverage

`T001`-`T007`, `T017`, `T021`-`T029`, `T031`-`T034`, `T037`, `T038`, `ST001`, `ST002` have a defined field list. `T030` has none yet. `T035`, `T036` and `T051` are planned and have no fields yet.

## 10. Not decided yet

Do not implement these until the product owner confirms. Each is flagged "to resolve" or "to review" in the design note of the field.

- Values and lengths of the origin fields in `ST001` and `ST002` (`CHAR 5`) against `T038.CODE` (`NUMC 3`), and which solutions exist.
- `T037` has no key yet (`TURN_COUNT` is meant to be part of it) and no field to name the pushed-back field. Keys for `T023` and `T038` are also open.
- Lengths that conflict with the standard element: `R_COUNTRY`, `R_STATE_NAME`, `T023.MOBILE`, `T027.FISCAL_MONTH`, `T027.FI_AC_DOC`.
- Same-name fields with different lengths: `DISTRICT`, Aadhaar, `PARTNER_TYPE`, `T024.DOCUMENT_TYPE` vs `T006.DOC_ID`, `T029` calc methods (`CHAR15`) vs `SZBMETH` (`CHAR1`).
- Quantities typed as `CURR` (`T032` unit fields) and the `NUMC2` refund flag.
- Whether one rate element at `DEC 10,7` replaces the separate rate elements.
- Workflow `STATUS_CODE` on `T023`, `T025`-`T029`, `T034`, and `T005` transition columns.
- Duplicate approval fields in `T033`, overlapping `T031` status fields, `T028.FLOW_TYPE` holding a flow number.
- Renames: `TYPE`, `TIME`, `DATE`, `IS_SECURED`, and the typo fields in section 2.
- Check tables and foreign key definitions, and domain names.
- Header/item split for invoices (see `.docs/design/LOANS_DATA_MODEL.md`).
- A collateral table, and the content of `T030`, `T035`, `T036`, `T051`.
- A file store for `T024` (the table has no field pointing at the stored file).

## 11. Changelog

- 2026-12-16: Table numbers re-sequenced to match the table list: customer portal account `T038` became `T022`, and `T022`-`T036` moved up by one (`T023` key individuals, `T024` documents, `T025` sanctions, `T026` drawdowns, `T027` fees, `T028` dues, `T029` rates, `T030` accrual, `T031` invoicing, `T032` prepayment, `T033` receipt, `T034` allocation, `T035` EOD, `T036` statements, `T037` pushback). The generic key/value store is now `T038`. Added the initial reference link.
- 2026-12-16: Dropped `SUBMISSION_ROUND`, `SUBMITTED_AT` and `RETURNED_AT` from `T021`. `T037` now carries `TURN_COUNT`. `ST002` gets an origin field. `T005` codes 7 and 8 assigned to the customer-portal statuses. Added the rule that design material (spreadsheets, workbooks) is never referenced from code or documentation. Dropped element numbers `DE0065`, `DE0071`, `DE0072` stay unused.
- 2026-12-16: Added the shared-tables rule (origin fields in `ST001`), the statuses-from-`T005` rule and `T022` for portal login data. Removed `PORTAL_STATUS`, `IS_DRAFT` and `SOURCE` from `T021`. Data element numbers that are dropped before creation stay unused (`DE0063`, `DE0064`, `DE0066`, `DE0067`).
- 2026-12-16: Added the "reuse first" rule and the scope rule for this spec (only recurring decisions are rules; one-offs stay in the field's design note).
- 2026-12-16: First version. Encodes naming, field definition conventions, data element rules, common types, the ID model, normalisation, receipt/fee/allocation rules, and the not-decided list.

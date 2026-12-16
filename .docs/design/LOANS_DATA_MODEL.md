# Loans Data Model

How the loan entities of the Loans Management System (LMS) relate: customer, sanction, drawdown, fees, dues, rates, invoices, prepayments, receipts and allocations. It is the design view of the loan tables. Field-level rules and naming are in `.docs/specs/DDIC_SPEC.md`.

The model reflects decisions confirmed by the product owner. Items still open are listed in section 9.

## 1. Where the data lives

- The tables below are SAP tables (`ZFS_LMSW_T###`). The backend stores no business data (see `AGENTS.md`).
- Business rules belong in SAP: status transitions, maker-checker, interest, charges, allocation and posting. These tables store the state those rules produce. React and FastAPI do not recompute it.
- Dues are pulled from SAP Treasury and Risk Management (TPM) and stored in `T028`. Interest and flow postings happen in SAP.

## 2. Identifiers

Each object has an internal ID from its own number range. SAP objects also keep the SAP number next to it.

| Object | Internal ID | SAP number | Table |
| --- | --- | --- | --- |
| Customer | `CUSTOMER_ID` (`CHAR10`) | `PARTNER` (Business Partner) | `T021` |
| Sanction | `SANCTION_ID` (`CHAR13`) | `SANCTION_RFHA` (`TB_RFHA`) | `T025` |
| Drawdown | `DRAWDOWN_ID` (`CHAR13`) | `DRAWDOWN_RFHA` (`TB_RFHA`) | `T026` |
| Fee | `FEE_ID` (`NUMC10`) | none | `T027` |
| Due | `DUE_ID` (`NUMC10`) | none | `T028` |
| Invoice | `INVOICE_ID` (`NUMC10`) | none | `T031` |
| Prepayment | `PREPAY_ID` (`NUMC10`) | none | `T032` |
| Receipt | `RECEIPT_ID` (`NUMC10`) | none | `T033` |
| Allocation | `ALLOC_ID` (`NUMC10`) | none | `T034` |

The internal ID is the key. The SAP number is an attribute, held in `T025`, `T026` and `T028` only.

## 3. Entity relationships

```mermaid
erDiagram
    CUSTOMER_T021 ||--o{ KEY_INDIVIDUAL_T023 : "has"
    CUSTOMER_T021 ||--o{ SANCTION_T025 : "holds"
    CUSTOMER_T021 ||--o{ RECEIPT_T033 : "pays"
    SANCTION_T025 ||--o{ DRAWDOWN_T026 : "is drawn as"
    SANCTION_T025 |o--o{ FEE_T027 : "sanction-level fee"
    DRAWDOWN_T026 |o--o{ FEE_T027 : "drawdown-level fee"
    DRAWDOWN_T026 ||--o{ DUE_T028 : "generates"
    DRAWDOWN_T026 ||--o{ RATE_CHANGE_T029 : "rate history"
    DRAWDOWN_T026 ||--o{ PREPAYMENT_T032 : "is prepaid by"
    DUE_T028 ||--o{ INVOICE_LINE_T031 : "is invoiced in"
    RECEIPT_T033 ||--o{ ALLOCATION_T034 : "is split into"
    DUE_T028 ||--o{ ALLOCATION_T034 : "is settled by"
```

Reading the diagram:

- A customer holds many sanctions. A sanction is drawn down many times. Everything that accrues against a loan hangs off the drawdown.
- A fee attaches to a drawdown or to a sanction. A sanction-level fee leaves `DRAWDOWN_ID` blank.
- A receipt belongs to the customer. It is linked to a sanction and a drawdown only when it is allocated, and only in `T034`.
- `T031` has one row per due. An invoice normally holds one due, and occasionally groups several. All rows of one invoice share `INVOICE_ID`.
- `T034` is the join between receipts and dues. Its rows also carry `SANCTION_ID` and `DRAWDOWN_ID`, set at allocation.

## 4. Table inventory

| Table | Role | Key (after `CLIENT`) | Parent links |
| --- | --- | --- | --- |
| `T021` Customer / Business Partner | Master | `CUSTOMER_ID` | `PARTNER` is the SAP BP number |
| `T023` Key individuals | Master | `SERIAL` (key pending) | `CUSTOMER_ID` |
| `T025` Sanctions | Transaction | `BUKRS`, `SANCTION_ID` | `CUSTOMER_ID` |
| `T026` Drawdowns | Transaction | `BUKRS`, `DRAWDOWN_ID` | `SANCTION_ID` |
| `T027` Fees and arrears | Transaction | `BUKRS`, `FEE_ID` | `SANCTION_ID` or `DRAWDOWN_ID` |
| `T028` Dues | Transaction, pulled from TPM | `BUKRS`, `DRAWDOWN_ID`, `DUE_ID` | `SANCTION_ID` |
| `T029` Rates history | Master | `BUKRS`, `DRAWDOWN_ID`, `CHANGE_ID` | `SANCTION_ID` |
| `T031` Invoicing | Transaction | `BUKRS`, `INVOICE_ID`, `DUE_ID` | `DRAWDOWN_ID`, `SANCTION_ID`, `DUE_ID` |
| `T032` Prepayment | Transaction | `BUKRS`, `PREPAY_ID` | `DRAWDOWN_ID` |
| `T033` Receipt | Transaction | `BUKRS`, `RECEIPT_ID` | `CUSTOMER_ID` |
| `T034` Receipt allocation | Transaction | `BUKRS`, `ALLOC_ID` | `RECEIPT_ID`, `DUE_ID`, `SANCTION_ID`, `DRAWDOWN_ID` |

Cross-cutting tables:

| Table | Role |
| --- | --- |
| `T001` to `T004` | Users, roles, permission matrix, user-role-company assignment |
| `T005` | Status and transition master, keyed by process and status code |
| `T006`, `T007` | Document type and product type masters |
| `T017` | Idempotency tracking for mutating calls |
| `T022` | Customer portal account (login and verification data), keyed by customer |
| `T024` | Document uploads, keyed by process, base key (customer ID) and sub key (object ID) |
| `T037` | Field-based pushback, same base key and sub key |
| `T038` | Key/value store for dropdown values |
| `ST001`, `ST002` | Included logs and approval logs |

## 5. Lifecycle of a loan

1. **Customer.** A customer is created in `T021`, with `CUSTOMER_ID` and the SAP `PARTNER`. Key individuals of an organisation go in `T023`.
2. **Sanction.** A sanction is recorded in `T025` for the customer, with its SAP transaction number in `SANCTION_RFHA`.
3. **Drawdown.** Each disbursement against the sanction is a drawdown in `T026`. `DRAWDOWN_ID` tracks it internally, and `DRAWDOWN_RFHA` is the SAP transaction. Rate, frequency, repayment and day-count terms live here. `T029` records each later change to rates, frequency, method, benchmark or spread.
4. **Fees.** Fees and charges are recorded in `T027` against a drawdown or a sanction.
5. **Dues.** The amounts that fall due are pulled from TPM into `T028`, one row per due, per flow.
6. **Invoices.** When a due is posted, it is tracked in `T031`. Each due gets a row. Dues that are invoiced together share an `INVOICE_ID`.
7. **Receipts.** Money received is recorded in `T033` against the customer.
8. **Allocation.** Each allocation run records, in `T034`, which part of which receipt settled which due. Rows are kept for every run over time.
9. **Prepayment.** A prepayment against a drawdown is tracked in `T032`.

## 6. Receipt allocation

`T034` records each allocation as its own row, so the full history of how money settled dues can be rebuilt.

Illustrative example (amounts taken from the product owner's description):

| Table | Row | Relevant fields |
| --- | --- | --- |
| `T033` | Receipt `R1` | `AMOUNT` 500 |
| `T028` | Due `D1`, interest | `AMOUNT` 80 |
| `T034` | Allocation `A1` | `RECEIPT_ID` `R1`, `DUE_ID` `D1`, `FLOW` interest, `ALLOCATED_AMOUNT` 50, `ALLOC_RUN_DATE` the run date |

After this run, 50 of the receipt is allocated (450 remains) and 30 of the due remains (80 less 50). A later run adds another `T034` row.

- The roll-up fields on `T033` and `T028` (`ALLOCATED_AMOUNT`, `BALANCE_AMOUNT`, `IS_FULLY_ALLOCATED`, and on `T028` the latest-allocation fields) summarise the `T034` rows. SAP maintains them. They are not recomputed in React or FastAPI.
- A reversed allocation is marked by `IS_CANCELLED` on its `T034` row. It is neither deleted nor posted as a negative row.

## 7. Approval and status

- The workflow statuses are held in `T005`, for staff and customers alike. Maker-checker: Draft (1), Submitted (2), Pushed back (3), Approved (4), Rejected (5), Cancelled (6). Customer portal: Customer submitted (7), Returned to customer (8). Transitions, roles and remark rules are held with the statuses.
- A pushback is recorded in `T037` with a round (`TURN_COUNT`). A customer resubmission starts the next round, and `T024` keeps one document version per round. The customer master carries no round counter.
- After approval, each object has a lifecycle status: sanction (active, expired, closed), drawdown (active, closed, reversed), receipt (unallocated, partial, allocated, reversed), and charge, prepayment, customer and rate (active, closed).
- Tables that go through maker-checker include `ST002`. Like `ST001`, it records the origin system of the action.

## 8. What is deliberately not in the model

- Collateral. `T033.COLLATERAL_ID` and `SECURITY_ID` are placeholders for future securities-class (`RANL`) based tracking. There is no collateral table.
- Interest accrual (`T030`), EOD runs (`T035`), statements (`T036`) and field-level audit history (`T051`) are listed but empty.
- A customer-facing portal. It is a separate solution, not part of this repository. It shares these tables with the staff web app, and the origin fields in `ST001` tell which solution created or changed a row.

## 9. Open points

- Invoices: `T031` repeats invoice-level fields (invoice number, date) on every due row. A separate invoice header table with a line table is the alternative if that becomes a problem.
- `T028` is pulled from TPM by drawdown. Whether sanction-level dues exist is not confirmed.
- `T034` does not store the due's flow type snapshot beyond `FLOW`. Whether it needs the due balance before and after each run is not decided.
- Workflow `STATUS_CODE` is missing from `T023`, `T025` to `T029` and `T034`, and `T005` has no transition columns yet.
- Check tables and foreign key definitions, and the nine number range objects, are not yet defined.
- The remaining open items are tracked in section 10 of `.docs/specs/DDIC_SPEC.md`.

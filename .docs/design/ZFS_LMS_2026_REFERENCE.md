# ZFS_LMS_2026 reference inventory (agent instructions)

Read-only inventory of the SAP package ZFS_LMS_2026 ("Demo for LMS Process"), read through ADT on 16 December 2026. It is the reference for building the OData layer. It lists what exists in SAP, not the logic. Business rules stay in SAP, read them from the source when building the service.

Counts: 508 objects. Transactions 28, programs 30, includes 56, data dictionary tables 25 and structures 6, table types 4, domains 121, data elements 194, function groups 4, number ranges 9, Adobe forms 7, form interfaces 6, lock object 1, auth objects 3, tables.

## Transactions and their programs (the "pages")

| Transaction | Description | Program |
| --- | --- | --- |
| ZFS_LMSDEMO_R001 | customer creation | ZFS_LMSDEMO_R001 |
| ZFS_LMSDEMO_R002 | Sanction Creation | ZFS_LMSDEMO_R002 |
| ZFS_LMSDEMO_R003 | Tcode for Sanction Approval | ZFS_LMSDEMO_R003 |
| ZFS_LMSDEMO_R004 | T-CODE FOR DRAWDOWN CREATION | ZFS_LMSDEMO_R004 |
| ZFS_LMSDEMO_R005 | T-CODE FOR Drawdown approval | ZFS_LMSDEMO_R005 |
| ZFS_LMSDEMO_R006 | T-CODE FOR RECEIPT CREATION | ZFS_LMSDEMO_R006 |
| ZFS_LMSDEMO_R007 | Tcode for Receipt Allocation | ZFS_LMSDEMO_R007 |
| ZFS_LMSDEMO_R008 | DPD / Ageing Report | ZFS_LMSDEMO_R008 |
| ZFS_LMSDEMO_R009 | fees and charges posting report | ZFS_LMSDEMO_R009 |
| ZFS_LMSDEMO_R010 | T-CODE FOR RECEIPT APPROVAL | ZFS_LMSDEMO_R010 |
| ZFS_LMSDEMO_R012 | Tcode for Loan Account StatementS | ZFS_LMSDEMO_R012 |
| ZFS_LMSDEMO_R013 | Adjustment of Loan Fees Interest | ZFS_LMSDEMO_R013 |
| ZFS_LMSDEMO_R014 | MakerAdjustment of Loan Fees Interes | ZFS_LMSDEMO_R014 |
| ZFS_LMSDEMO_R015 | CheckerAdjustmentof LoanFees Interes | ZFS_LMSDEMO_R015 |
| ZFS_LMSDEMO_R016 | CHANGE IN INTEREST RATE | ZFS_LMSDEMO_R016 |
| ZFS_LMSDEMO_R017 | CHANGE IN INTEREST RATE APPROVAL | ZFS_LMSDEMO_R017 |
| ZFS_LMSDEMO_R018 | Penal Charges | ZFS_LMSDEMO_R018 |
| ZFS_LMSDEMO_R019 | Tcode for invoice report | ZFS_LMSDEMO_R019 |
| ZFS_LMSDEMO_R020 | Checker Penal Charges | ZFS_LMSDEMO_R020 |
| ZFS_LMSDEMO_R021 | Tcode for Prepayment | ZFS_LMSDEMO_R021 |
| ZFS_LMSDEMO_R022 | Tcode for prepayment checker | ZFS_LMSDEMO_R022 |
| ZFS_LMSDEMO_R023 | Exposure Report Dashboard | ZFS_LMSDEMO_R023 |
| ZFS_LMSDEMO_R024 | ROI on Portfolio Dashboard | ZFS_LMSDEMO_R024 |
| ZFS_LMSDEMO_R025 | Income for a Period Report | ZFS_LMSDEMO_R025 |

Transactions with no matching program of the same name (menu path, DS4 receipt and report codes, Y_DS4_*, ZFS_LMSDEMO_T010) need a check before use.

## Tables (data the screens read and write)

| Table | Description |
| --- | --- |
| ZFS_LMSDEMO_E007 | Table for fetching data from TPM13 |
| ZFS_LMSDEMO_T001 | Customer Master - BP Data (Modern UI Customer Creation) |
| ZFS_LMSDEMO_T002 | Customer Master - Email IDs (Modern UI Customer Creation) |
| ZFS_LMSDEMO_T003 | Customer Master - GST Registrations (Modern UI Cust. Cr.) |
| ZFS_LMSDEMO_T004 | LMS Sanction Creation Data |
| ZFS_LMSDEMO_T005 | LMSDEMO Drawdown Requests |
| ZFS_LMSDEMO_T006 | LMSDEMO Drawdown Cash-Flow Snapshot |
| ZFS_LMSDEMO_T007 | Table for fetching data from TPM13 |
| ZFS_LMSDEMO_T008 | Receipt Creation Table |
| ZFS_LMSDEMO_T009 | Receipt allocation table |
| ZFS_LMSDEMO_T010 | Maintain Asset Classification |
| ZFS_LMSDEMO_T011 | Fee/Charge GL Account Mapping |
| ZFS_LMSDEMO_T012 | DPD Data |
| ZFS_LMSDEMO_T013 | DPD Data for each Day |
| ZFS_LMSDEMO_T014 | Loan Fees and charges |
| ZFS_LMSDEMO_T015 | Repayment Schedule Details |
| ZFS_LMSDEMO_T016 | Penal Charges table |
| ZFS_LMSDEMO_T017 | Interest Rate Adjustment |
| ZFS_LMSDEMO_T018 | Invoice Details |
| ZFS_LMSDEMO_T019 | Table for Dropdown |
| ZFS_LMSDEMO_T020 | Prepayment Data Table |
| ZFS_LMSDEMO_T021 | Flow Types Priority Table |
| ZFS_LMSDEMO_T022 | Custom Allocation Prepayment Method |
| ZFS_LMSDEMO_T023 | DMS for Sanction and Disbursement |
| ZFS_LMSDEMO_T024 | LMS demo: product types |

## Adobe forms

| Form | Description |
| --- | --- |
| ZFS_LMSDEMO_FORM1 | PDF form for disbursement approval |
| ZFS_LMSDEMO_FORM2 | LMS Sanction Adobe Form |
| ZFS_LMSDEMO_FORM3 | PDF form for loan account statement |
| ZFS_LMSDEMO_FORM4 | PDF form for loan account statement |
| ZFS_LMSDEMO_FORM5 | PDF form for Invoice report |
| ZFS_LMSDEMO_FORM6 | PDF form for Invoice report fees |
| ZFS_LMSDEMO_FORM8 | PDF form for loan account statement SOA part 2 |

## Next steps

1. For each transaction, read its program source and the selection and output fields.
2. Map each program to one OData entity set or function import in SAP Gateway.
3. Backend: route, controller and service only pass through to the OData service. No rule is written in Python.

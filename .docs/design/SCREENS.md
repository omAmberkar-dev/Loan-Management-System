# Screens (design)

The route map of the signed-in app, taken from the stage flow in `.docs/specs/ARCHITECTURE.md` section 7. Every screen below exists as a page and a sidebar link. Except Customers and Users & Roles, which are real, all of them are **shells**: layout, columns and wording are in place, and none is connected to SAP yet.

## Layouts

| Layout | Where | Use |
| --- | --- | --- |
| `MainLayout` | `components/MainLayout/` | The signed-in frame: top bar, sidebar, page area. Redirects to `/login` when not signed in. |
| `ListScreen` | `components/ListScreen/` | A list page: page header above a searchable, sortable, paged table with an empty state. A page only supplies its columns and wording. |
| `PageHeader`, `StatCard`, `Card`, `EmptyState`, `Table` | `components/` | The pieces a custom page is built from (the Dashboard and Reports pages use them directly). |

## Routes

| Route | Page | Stage | Layout | Notes |
| --- | --- | --- | --- | --- |
| `/` | `Dashboard` | n/a | custom | KPI cards show a dash until SAP supplies figures. Backend status badge. |
| `/customers` | `Customers` | 1 | custom | Customer onboarding, behind the `customer:view` grant. Reads and writes through `/api/customers`, which answers 503 until SAP's CUSTOMER service is published |
| `/admin/users` | `Users` | n/a | custom | Users and roles, behind the `users:manage` grant |
| `/sanctions` | `Sanctions` | 2 | `ListScreen` | New sanction (disabled) |
| `/drawdowns` | `Drawdowns` | 4 | `ListScreen` | New drawdown (disabled) |
| `/approvals` | `Approvals` | 3, 5, 8 | `ListScreen` | One queue for the approval stages |
| `/invoices` | `Invoices` | 6 | `ListScreen` | Read-only |
| `/receipts` | `Receipts` | 7 | `ListScreen` | New receipt (disabled) |
| `/charges` | `Charges` | 10, 11 | `ListScreen` | Fees and penal interest |
| `/prepayments` | `Prepayments` | 12 | `ListScreen` | New prepayment (disabled) |
| `/statements` | `Statements` | 13 | `ListScreen` | Read-only |
| `/reports` | `Reports` | 14 | custom | Cards for days past due, exposure, rate, trend; each marked "Not connected" |
| `/rates` | `Rates` | 15 (open) | `ListScreen` | Whether this is its own stage is an open decision |
| `/profile` | `Profile` | n/a | custom | Name, user id, roles |
| `/ui-kit` | `UiKit` | n/a | custom | Reference page of the building blocks |
| `/login` | `Login` | n/a | outside `MainLayout` | Sign-in |

Not built: receipt allocation (`/receipts/{no}/allocate`) and the audit screen. They need the receipt and audit services first.

## Rules for these shells

- The row types in each page are **drafts**. Replace them with the backend's response models when the SAP service for that screen exists.
- No sample rows and no invented figures. A list with no data shows its empty state, and a KPI with no data shows a dash. The UI kit page is the one exception, and it labels its rows as sample data.
- Action buttons stay disabled until the matching service exists.
- Sidebar entries are defined in `components/SideBar/navigation.ts`, routes in `routes/AppRoutes.tsx`. Add both together.
- Role-based visibility (viewer, maker, checker, auditor, admin) is not built. Every signed-in user sees every link.
- Status labels and colours should come from `GET /api/status/codes` once it exists. The shells print status as plain text.

## Customers: what the screen expects from the backend

The screen holds no customer data. Each call goes to the backend, which calls SAP's CUSTOMER service. Answers the screen reads:

| Call | Answer |
| --- | --- |
| `GET /api/customers` | `{ customers: [CustomerView] }` |
| `GET /api/customers/{no}` | one `CustomerView` |
| `GET /api/customers/{no}/history` | `{ history: [HistoryEntry] }` |
| `POST /api/customers` | the new draft as a `CustomerView` |
| `PATCH /api/customers/{no}` | the changed `CustomerView`. Body carries `version`, SAP's ETag |
| `POST /api/customers/{no}/actions/{action}` | the changed `CustomerView`. Body carries `remark` and `version` |

A `CustomerView` is the record plus `allowedActions` and `canEdit` for the signed-in user. Both come from SAP. The field names are drafts (`frontend/src/types/customer.ts`) until the CUSTOMER entity is published.

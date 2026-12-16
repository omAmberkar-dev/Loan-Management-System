# AGENTS.md

Rules for any AI agent working in this repository. Read this file and `.docs/specs/ARCHITECTURE.md` before changing code.

## Stay scoped to the issue

- Change only the files the task needs. Name the files you expect to touch before editing, if the task is not already specific about them.
- Do not refactor, rename, reformat or "tidy" code outside the task. Note unrelated problems in your final message instead.
- Do not change another flow to make your change work. If the fix needs it, stop and ask.
- Do not change shared pieces (`frontend/src/utils/apiClient.ts`, `frontend/src/index.css` tokens, `backend/app/main.py`, `backend/app/api/router.py`, `backend/app/middleware/error_handlers.py`, `requirements.txt`, root and frontend `package.json`) unless the task names them or cannot be done without them. If one must change, say why and keep the change minimal.
- Do not add dependencies unless the task needs them. State each new dependency and why.
- One task, one change set. Do not bundle unrelated fixes.

## Respect the architecture

- Call path is fixed: frontend → backend → SAP. Screens never call SAP or the backend directly; they go through `frontend/src/services/`, which go through `utils/apiClient.ts`.
- Backend layers: route → controller → service. Controllers do not call SAP. Services do not store data.
- The backend stores no business data and no business cache. Do not add a database, file store, or local cache for business records.
- Business rules (status transitions, maker-checker, drawing power, interest, charges, allocation, posting) belong in SAP. Do not reimplement them in React or FastAPI. If a task seems to need a rule in the frontend or backend, stop and ask.
- Use the design tokens in `frontend/src/index.css`. Do not hard-code colours, radii or sizes that the tokens already define.
- Follow the SAP conventions in `.docs/specs/ARCHITECTURE.md`.
- Model schema, statuses and rules conceptually, by name and meaning. Never refer to a spreadsheet, workbook, tab, row, column or file ID in code, tests, comments, configuration or documentation. The one exception is the initial reference link in `.docs/specs/DDIC_SPEC.md`.
- Before creating or changing any SAP object, read `.docs/specs/SAP_OBJECT_CREATION.md` (package and transport). For DDIC objects (table, structure, data element, domain), also read `.docs/specs/DDIC_SPEC.md`. For how the loan entities relate to each other, read `.docs/design/LOANS_DATA_MODEL.md`.

## Data Store Guide

All data storage, caching, file storage must be done solely on SAP.

For data storage and caching tables must be created on SAP. For file storage, both temporary and permanent SAP's DMS must be used(track via SAP Tables).

Do not cache/store data in any other forms of storage, be it files, sqlite style databases, or any remote database technologies.

## Where documentation goes

All generated documentation must be stored within the '.docs' directory.
Generated documentation cn be classified as one of two types:
1. Agent Instructions: Must be stored in ".docs/specs/*.md". Agent instructions are anything that must be used by future agents when building/fixing.
2. Design Document: Must be stored in ".docs/design/*.md".
3. Decisions Log: Must be stored in ".docs/decisions/*.md".

## Where code goes

| Need | Put it in |
| --- | --- |
| New screen | `frontend/src/pages/<Name>/` (`<name>.tsx` and `index.ts`) plus a route in `routes/AppRoutes.tsx` |
| Reusable UI | `frontend/src/components/<Name>/` (`<name>.tsx` and `index.ts`; form fields under `components/Fields/`) |
| Layout or navigation | `frontend/src/components/TopBar/`, `SideBar/`, `MainLayout/` |
| New backend call | `frontend/src/services/<area>Service.ts` |
| Shared types, hooks | `frontend/src/types/index.ts`, `frontend/src/hooks/` |
| New backend endpoint | `backend/app/api/routes/<area>.py` (router), `app/controllers/<area>_controller.py`, `app/services/<area>_service.py`, `app/schemas/<area>.py` (models). Include the router in `app/api/router.py`. Add a test in `backend/tests/` |
| Error type | `backend/app/utils/errors.py` |

## Verify before you report

- Frontend change: `npm --prefix frontend run build` must pass (it typechecks first). Run `npm run lint` when you touch frontend code, and `npm --prefix frontend test` when you touch services, utils or validation.
- Backend change: `npm test` (pytest) must pass. Add or update a test for the changed route, including a bad input where relevant. Then `npm run backend` and call the route, or use `/docs`.
- Full run: `npm run dev` from the root starts both apps.
- If you cannot run a check, say so. Do not claim it passed.

## Git

- Commit only when the user asks. Use a short message that says what changed and why.
- Whenever pushing changes, always pull( using --autostash to attempt to auto merge via git), and if any merge conflicts exist, offer the user the choice of allowing them to resolve the conflict, or whether to handle it yourself. When resolving conflicts yourself, always comment out the lines that are to be rejected instead of discarding them, so that they can be recovered in case of an incorrect merge resolution.
- Do not push unless the user asks.
- Never commit `.env` files, `node_modules`, `dist`.
- Do not rewrite history, force-push, or change branches without asking.

## Agents and subagents

- Do not spawn subagents unless the user asks. If you think one would help, ask first, and propose the model and reasoning level.

## Technology Stack

- For the Frontend we will stick to Vite + React(TypeScript).
- For the Backend we will stick to Python
- Data Store(caching included) would be SAP HANA(interfaced via OData's)

## Asking the user

- Do not ask questions in the middle of a paragraph. Put questions at the end of the message, in a Question & Answer list with recommended options and an "Other" choice.
- Highlight key decisions you made at the end.
- End each reply with: decisions made, files changed, checks run and their result, and anything waiting on the user.

## Out of scope

- Do not create or change anything in SAP, the Azure configuration database, or the environment's secrets.
- Do not handle real credentials, customer PAN or Aadhaar, or bank data in code, tests, fixtures, or logs.
- Do not add a customer-facing portal or mobile app. Both are out of scope for this release.

## Local Hosting Guide (Development)

Always ensure the repository can be hosted on the Local Network via 0.0.0.0 . So cookies, CORS, everything must be modelled to allow open network hosting. This should be toggleable from the .env file, by setting the host.

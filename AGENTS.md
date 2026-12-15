# AGENTS.md

Rules for any AI agent working in this repository. Read this file and `ARCHITECTURE.md` before changing code.

## 1. Stay scoped to the issue

- Change only the files the task needs. Name the files you expect to touch before editing, if the task is not already specific about them.
- Do not refactor, rename, reformat or "tidy" code outside the task. Note unrelated problems in your final message instead.
- Do not change another flow to make your change work. If the fix needs it, stop and ask.
- Do not change shared pieces (`frontend/src/utils/apiClient.js`, `frontend/src/index.css` tokens, `backend/app/main.py`, `backend/app/api/router.py`, `backend/app/middleware/error_handlers.py`, `requirements.txt`, root and frontend `package.json`) unless the task names them or cannot be done without them. If one must change, say why and keep the change minimal.
- Do not add dependencies unless the task needs them. State each new dependency and why.
- One task, one change set. Do not bundle unrelated fixes.

## 2. Respect the architecture

- Call path is fixed: frontend → backend → SAP. Screens never call SAP or the backend directly; they go through `frontend/src/services/`, which go through `utils/apiClient.js`.
- Backend layers: route → controller → service. Controllers do not call SAP. Services do not store data.
- The backend stores no business data and no business cache. Do not add a database, file store, or local cache for business records.
- Business rules (status transitions, maker-checker, drawing power, interest, charges, allocation, posting) belong in SAP. Do not reimplement them in React or FastAPI. If a task seems to need a rule in the frontend or backend, stop and ask.
- Use the design tokens in `frontend/src/index.css`. Do not hard-code colours, radii or sizes that the tokens already define.
- Follow the SAP conventions in `ARCHITECTURE.md` section 5 for any SAP object: `MANDT` first, audit fields last, `ZFS_WEB_` prefix.

## 3. Where code goes

| Need | Put it in |
| --- | --- |
| New screen | `frontend/src/pages/` plus a route in `routes/AppRoutes.jsx` |
| Reusable UI | `frontend/src/components/ui/` (export from `index.js`) |
| Layout or navigation | `frontend/src/components/layout/` |
| New backend call | `frontend/src/services/<area>Service.js` |
| New backend endpoint | `backend/app/api/routes/<area>.py` (router), `app/controllers/<area>_controller.py`, `app/services/<area>_service.py`, `app/schemas/<area>.py` (models). Include the router in `app/api/router.py`. Add a test in `backend/tests/` |
| Error type | `backend/app/utils/errors.py` |

## 4. Verify before you report

- Frontend change: `npm --prefix frontend run build` must pass. Run `npm run lint` when you touch JS.
- Backend change: `npm test` (pytest) must pass. Add or update a test for the changed route, including a bad input where relevant. Then `npm run backend` and call the route, or use `/docs`.
- Full run: `npm run dev` from the root starts both apps.
- If you cannot run a check, say so. Do not claim it passed.

## 5. Git

- Commit only when the user asks. Use a short message that says what changed and why.
- Do not push unless the user asks.
- Do not commit `.env` files, `node_modules`, `dist`, or the three old architecture drafts unless the user asks.
- Do not rewrite history, force-push, or change branches without asking.

## 6. Agents and subagents

- Do not spawn subagents unless the user asks. If you think one would help, ask first, and propose the model and reasoning level.

## 7. Asking the user

- Do not ask questions in the middle of a paragraph. Put questions at the end of the message, in a Question & Answer list with recommended options and an "Other" choice.
- Highlight key decisions you made at the end.
- End each reply with: decisions made, files changed, checks run and their result, and anything waiting on the user.

## 8. Out of scope

- Do not create or change anything in SAP, the Azure configuration database, or the environment's secrets.
- Do not handle real credentials, customer PAN or Aadhaar, or bank data in code, tests, fixtures, or logs.
- Do not add a customer-facing portal or mobile app. Both are out of scope for this release.

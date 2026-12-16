# Decisions: SAP connection, sign-in, hosting (December 2026)

| # | Decision | Why |
| --- | --- | --- |
| 1 | One setting, `SAP_CONNECTION_MODE`, picks direct, relay or bridge. Services never branch on it. | The same code must run on a developer laptop, on the VPN, and deployed. |
| 2 | The `.env` sits at the project root only. The backend and the Vite dev server both read it. | One file to maintain. The backend is started from the root. |
| 3 | The SAP password is read from `SAP_PASSWORD` in the environment, is a `SecretStr`, and is never logged or documented. | `AGENTS.md`: no real credentials in code, tests, fixtures, logs or documents. |
| 4 | The backend port is 5055 everywhere (`backend/serve.py`, the Vite proxy, `.env.example`, the SAP Bridge URL). | One port to remember. |
| 5 | The sign-in security code is made on the server, case-sensitive, single use, 30 seconds. | A browser-made code can be read from the page by a script. |
| 6 | Sign-in uses the backend's local user store and an HttpOnly session cookie (merged from the customer-onboarding work). It makes no SAP call yet. This replaced the demo user. | SAP-side objects are out of scope for the backend work. Sign-in against the SAP user table comes later. |
| 7 | The "SAP is not accessible" warning does not block sign-in. | Sign-in does not need SAP today. Revisit when it does. |
| 8 | `APP_HOST` in `.env` sets who can reach the app: `127.0.0.1` (this machine) or `0.0.0.0` (the local network). With `0.0.0.0`, CORS also accepts private-network origins. | `AGENTS.md`, local hosting guide. The app uses no cookies yet. When cookies are added they must work over plain HTTP on a network address. |
| 9 | Documentation lives under `.docs/` (specs, design, decisions). | `AGENTS.md`, where documentation goes. |
| 10 | The frontend is TypeScript (`.ts`, `.tsx`). Each component and page is a folder with `<name>.tsx` and `index.ts`. Shared types are in `types/index.ts` and shared hooks in `hooks/`. `npm run build` runs `tsc --noEmit` before Vite. The customer-onboarding screens, their services, utils and tests (`pages/CustomersPage.jsx`, `pages/UsersPage.jsx`, `components/customers/`, `components/ui/Modal|DateInput|Field`, `services/customer*`, `auth/permissions.js`) are still JavaScript; the project allows it (`allowJs`). Moving them to TypeScript is a separate task. | `.docs/specs/ARCHITECTURE.md`, frontend section. |
| 11 | Not adopted yet from that section: shadcn components and a `.module.css` per component. The screens use Tailwind classes with the design tokens in `index.css`. | Both would restyle every screen. Decide separately. |

## Open

- Readable 503 for an unreachable SAP on every route (shared `error_handlers.py`).
- Sign-in attempt limits and lock-out.
- Real session handling when SAP sign-in is built.
- `sap-client` on the status probe.

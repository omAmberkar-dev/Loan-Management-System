# Sign-in page (design)

Route `/login`, outside the signed-in layout. Layout and wording follow the LAS sign-in look, written separately with the LMS design tokens.

## What the user sees

- **Left panel:** brand, headline, three short value tiles, a decorative dashboard preview labelled "Sample preview", and the journey chips (Onboard, Sanction, Drawdown, Service). The page fits the window height at any size: text and spacing shrink first, then the preview crops with a fade. The brand at the top and the chips at the bottom stay visible.
- **Right panel:** a card with the plain Fourth Signal logo, Username, Password (show/hide button), a security code, and the Sign in button.
- **Top right:** the SAP Bridge chip (bridge mode only) and the Day/Night toggle.
- **Above the card:** the "SAP is not accessible" warning when it applies.

## Security code (captcha)

- Made by the backend (`app/services/captcha_service.py`, Pillow): five mixed-case letters with no look-alikes, drawn with tilt, a wave, noise lines and speckle. `GET /api/auth/captcha` returns `{captcha_id, image, expires_in}`. The answer never leaves the server.
- Case-sensitive, single use, valid for 30 seconds (plus a 5-second grace). The page shows a countdown, loads a new code when it runs out, and loads a new code after every sign-in attempt.
- Held in backend memory, so the backend must run as one process.
- The check runs first in `POST /api/auth/login`. A wrong or expired code returns 400 with `details.field = "captcha"`.
- A picture code slows a script down but does not stop a determined one. Attempt limits are still to be built.

## Sign-in

- `POST /api/auth/login` takes `username`, `password`, `captcha_id`, `captcha`. A wrong user or password returns the same message, so it does not say which was wrong. The security code is checked first.
- There is no database. The demo build has one user in code (`demo` / `demo`, Admin role; `DEMO_USER` in `backend/app/services/auth_service.py`). The session is a signed token in the cookie, so the server stores nothing. Failed-attempt counts are kept in memory only. Set `SESSION_SECRET` to keep sessions across restarts. SAP sign-in replaces all of this later.
- The session is an HttpOnly cookie. The browser keeps no user object. `GET /api/auth/me` says who is signed in, `POST /api/auth/logout` ends the session, and `GET /api/users` lists users and roles for an admin.
- A session ends after 8 hours in total (`session_max_hours`) or when the cookie is cleared. There is no idle timer, because the server keeps no session record. The page still asks `/auth/me` about once a minute and shows the sign-in page with a notice as soon as the server ends the session.
- Each user has a role and a list of grants (`area:action`, `*` matches anything). The sign-in answer carries them. `frontend/src/auth/permissions.js` only decides what the UI shows. It is not security: the backend and SAP do the real check.
- `AuthProvider` owns the session, `RequireAuth` sends signed-out visitors to `/login` and back, and `RequireGrant` guards a page that needs one grant. Sidebar links carry a `needs` grant and are hidden without it.
- Still to come: sign-in against the SAP user table, sign-in attempt limits and lock-out.

## SAP warning

`components/SapStatusNotice/` asks the backend every 10 seconds whether SAP can be reached and shows the reason it gets. In bridge mode it also warns when this browser has no SAP Bridge email, or when that email's machine is offline. It clears itself when SAP comes back. It never blocks sign-in, because the current sign-in does not call SAP. Block it once sign-in goes through SAP.

## Theme

Day and Night are two sets of the design tokens in `frontend/src/index.css` (night is the `:root[data-theme="dark"]` block). `utils/theme.ts` stores the choice in the browser and `main.tsx` applies it before the first paint. Screens use tokens only, so both themes work without per-screen code.

## Avatar menu and profile

The avatar in the top bar opens a menu with the user's name and id, Profile and Sign out. Profile (`/profile`) shows name, id and roles. Sign out clears the session and goes to `/login`.

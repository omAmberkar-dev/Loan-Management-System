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

## Sign-in (current, temporary)

- `POST /api/auth/login` takes `username`, `password`, `captcha_id`, `captcha`. A wrong user or password returns the same 401 message, so it does not say which was wrong.
- Only a demo user is accepted, defined in `backend/app/services/auth_service.py` with a `TODO(sap-auth)` marker. The page pre-fills it. No SAP call is made.
- Replace it with sign-in against the SAP user table once that table exists. At the same time move the pre-filled values out of `pages/Login/login.tsx`.
- The session is the user object in the tab's `sessionStorage` (`utils/session.ts`). `MainLayout` sends anyone not signed in to `/login`. A real session replaces this.

## SAP warning

`components/SapStatusNotice/` asks the backend every 10 seconds whether SAP can be reached and shows the reason it gets. In bridge mode it also warns when this browser has no SAP Bridge email, or when that email's machine is offline. It clears itself when SAP comes back. It never blocks sign-in, because the demo sign-in does not need SAP. Block it once real SAP sign-in exists.

## Theme

Day and Night are two sets of the design tokens in `frontend/src/index.css` (night is the `:root[data-theme="dark"]` block). `utils/theme.ts` stores the choice in the browser and `main.tsx` applies it before the first paint. Screens use tokens only, so both themes work without per-screen code.

## Avatar menu and profile

The avatar in the top bar opens a menu with the user's name and id, Profile and Sign out. Profile (`/profile`) shows name, id and roles. Sign out clears the session and goes to `/login`.

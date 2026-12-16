# SAP connection (agent instructions)

How the backend reaches SAP. Read this before adding any SAP call. The path is fixed: frontend → backend → SAP. The browser never calls SAP.

## The three roads

One setting, `SAP_CONNECTION_MODE`, chooses the road. Services never know which one is in use: they call `SapTransport.send(...)` and the transport does the rest.

| Mode | Road | Use when |
| --- | --- | --- |
| `direct` (default, also when blank) | backend → HTTPS → SAP | the backend runs inside SAP's network, or on the VPN |
| `relay` | backend → HTTP → `sap-relay.exe` on the same machine → VPN → SAP | a developer laptop on the VPN. `SAP_RELAY_URL` must be an origin (default `http://localhost:3001`). The path and query are kept, only the origin is swapped |
| `bridge` | the SAP Bridge desktop app on a VPN laptop opens a WebSocket to the backend; calls travel back through it | the backend is deployed and cannot reach SAP itself |

A value that is not one of the three stops the backend at start-up with a message naming the allowed values.

## Settings (root `.env`, read in `app/core/config.py`)

| Setting | Meaning |
| --- | --- |
| `SAP_CONNECTION_MODE` | `direct`, `relay` or `bridge` |
| `SAP_BASE_URL` | the real SAP address in every mode (relay uses only its path and query) |
| `SAP_RELAY_URL` | relay mode only |
| `SAP_BRIDGE_USER` | bridge mode only: the machine for calls that have no user. Empty means the longest-connected machine |
| `SAP_USERNAME`, `SAP_PASSWORD` | the SAP service login. The password is a `SecretStr`. It lives in the environment only and is never logged, committed or put in a document |
| `SAP_CLIENT` | SAP client, default `100` |
| `SAP_TIMEOUT_SECONDS`, `SAP_VERIFY_SSL` | call timeout; TLS verification (turn off for development only) |

The `.env` lives at the project root and the backend is started from the root, so one file serves both apps.

## Where the code is

| Piece | File |
| --- | --- |
| The three roads, `SapTransport`, `SapUnreachable`, `BridgeRegistry` | `backend/app/integrations/sap/transport.py` |
| Bridge WebSocket, `WS /bridge/connect` (mounted only in bridge mode) | `backend/app/api/routes/sap_bridge.py` |
| `GET /api/sap/connection` and `GET /api/sap/bridge-status` | `api/routes/sap.py` → `controllers/sap_controller.py` → `services/sap_service.py` |
| Browser side | `frontend/src/services/sapService.ts`, `components/SapBridgeChip/`, `components/SapStatusNotice/`, `utils/bridge.ts` |

## Rules

- A service calls SAP only through `SapTransport.send(method, url, headers, content, timeout, user_email)`. Never open a connection to SAP anywhere else.
- Errors name the road and what to fix (VPN, relay app, SAP Bridge). They never contain the SAP host name.
- Bridge mode needs **one** backend process. Two processes would each hold their own list of connected machines. The sign-in security codes also live in process memory, so the same limit applies.
- In bridge mode a user's call goes to the machine signed in to SAP Bridge with that user's email. The browser sends it as the `X-Bridge-User` header. A call with no user goes to `SAP_BRIDGE_USER`, or else the longest-connected machine.
- SAP Bridge allows only the SAP hosts listed in its own settings. Add both the host name and the IP if either may be used.

## Status endpoints

- `GET /api/sap/connection` returns `{mode, reachable, reason}`. In direct and relay mode it makes one real call with a 5-second timeout. Any answer from SAP, even a refusal, counts as reachable. In bridge mode it only checks that a machine is connected. It reads `X-Bridge-User` to ask about that user's own machine.
- `GET /api/sap/bridge-status?email=` returns `{mode, connected}`. `connected` is `null` outside bridge mode. It makes no SAP call.

## Not built yet

- Turning `SapUnreachable` into a readable 503 for every route (needs `middleware/error_handlers.py`). Until then a future SAP call that cannot reach SAP fails as a plain 500.
- `sap-client` is not yet sent with the status probe.
- Business calls (customers, sanction, drawdown, receipt). They will use the same transport.

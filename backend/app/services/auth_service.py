"""Sign-in. Business data and users live in SAP; this is a stand-in until the SAP user check is built.

TODO(sap-auth): replace the demo check with the SAP user table once it exists. Demo credentials move to backend
config (env) then, and are removed from code.
"""

import hmac

from app.schemas.auth import AuthUser
from app.utils.errors import UnauthorizedError

DEMO_USERNAME = "admin"
DEMO_PASSWORD = "Admin@123"
DEMO_USER = AuthUser(username=DEMO_USERNAME, name="Demo Administrator", roles=["ADMIN"])


def authenticate(username: str, password: str) -> AuthUser:
    # compare_digest keeps the answer time the same whether or not the username is right.
    name_ok = hmac.compare_digest(username.strip().encode(), DEMO_USERNAME.encode())
    password_ok = hmac.compare_digest(password.encode(), DEMO_PASSWORD.encode())
    if not (name_ok and password_ok):
        raise UnauthorizedError("Wrong user id or password. Check Caps Lock and try again.")
    return DEMO_USER

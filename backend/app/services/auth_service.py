"""Sign-in. Business data and users live in SAP; this is a stand-in until the SAP user check is built.

TODO(sap-auth): replace the demo check with the SAP user table once it exists. Demo credentials move to backend
config (env) then, and are removed from code.
"""

import hmac

from app.schemas.auth import AuthUser, CaptchaResponse
from app.services import captcha_service
from app.utils.errors import BadRequestError, UnauthorizedError

DEMO_USERNAME = "admin"
DEMO_PASSWORD = "Admin@123"
DEMO_USER = AuthUser(username=DEMO_USERNAME, name="Demo Administrator", roles=["ADMIN"])


def new_captcha() -> CaptchaResponse:
    return CaptchaResponse(**captcha_service.issue())


def authenticate(username: str, password: str, captcha_id: str, captcha: str) -> AuthUser:
    # The security code is checked first and is used up whether or not it was right.
    if not captcha_service.verify(captcha_id, captcha):
        raise BadRequestError(
            "The security code is wrong or has expired. Enter the new code.", {"field": "captcha"}
        )
    # compare_digest keeps the answer time the same whether or not the username is right.
    name_ok = hmac.compare_digest(username.strip().encode(), DEMO_USERNAME.encode())
    password_ok = hmac.compare_digest(password.encode(), DEMO_PASSWORD.encode())
    if not (name_ok and password_ok):
        raise UnauthorizedError("Wrong user id or password. Check Caps Lock and try again.")
    return DEMO_USER

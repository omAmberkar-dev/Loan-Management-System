"""Application errors. Raise these from services or controllers; the error middleware turns them into JSON."""


class ApiError(Exception):
    """An error with an HTTP status code and a message safe to show the client."""

    status_code: int = 500

    def __init__(self, message: str, details: object | None = None) -> None:
        super().__init__(message)
        self.message = message
        self.details = details


class BadRequestError(ApiError):
    status_code = 400


class NotFoundError(ApiError):
    status_code = 404


class ConflictError(ApiError):
    """Optimistic-lock or duplicate conflicts (used once business writes exist)."""

    status_code = 409


class UnauthorizedError(ApiError):
    """No valid session, or wrong credentials."""

    status_code = 401


class ForbiddenError(ApiError):
    """Signed in, but not allowed to do this."""

    status_code = 403


class TooManyAttemptsError(ApiError):
    status_code = 429


class UpstreamUnavailableError(ApiError):
    """A service the backend calls (such as FS TPI) did not answer, or answered something unusable."""

    status_code = 502


class ServiceUnavailableError(ApiError):
    """A SAP service the call needs is not published yet, or SAP cannot be reached."""

    status_code = 503

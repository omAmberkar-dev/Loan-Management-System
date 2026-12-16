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


class UnauthorizedError(ApiError):
    """Wrong or missing sign-in details."""

    status_code = 401


class ConflictError(ApiError):
    """Optimistic-lock or duplicate conflicts (used once business writes exist)."""

    status_code = 409

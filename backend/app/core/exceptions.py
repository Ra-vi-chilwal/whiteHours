"""Saare API errors yahin. Node mein jaise ek `AppError extends Error` class hoti hai.

Route/service mein bas `raise SomeError()` karo; app/main.py ka handler use
{"error": {"code", "message"}} JSON mein badal deta hai.
"""


class AppError(Exception):
    status_code = 400
    code = "error"
    message = "Something went wrong."

    # Seedha use: raise AppError(404, "not_found", "...")
    # Ya subclass banao jisme defaults pehle se set hon (neeche dekho)
    def __init__(self, status_code: int | None = None, code: str | None = None, message: str | None = None):
        if status_code is not None:
            self.status_code = status_code
        if code is not None:
            self.code = code
        if message is not None:
            self.message = message
        super().__init__(self.message)


# ---------- Auth errors ----------


class EmailAlreadyExists(AppError):
    status_code = 409
    code = "email_taken"
    message = "An account with this email already exists."


class InvalidCredentials(AppError):
    status_code = 401
    code = "invalid_credentials"
    message = "Email or password is incorrect."


class InvalidRefreshToken(AppError):
    status_code = 401
    code = "invalid_refresh_token"
    message = "Session expired. Please log in again."


class NotAuthenticated(AppError):
    status_code = 401
    code = "not_authenticated"
    message = "Not authenticated."

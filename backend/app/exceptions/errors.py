"""Custom application exceptions."""


class YatraGoError(Exception):
    def __init__(self, message: str, code: str | None = None):
        self.message = message
        self.code = code
        super().__init__(message)


class NotFoundError(YatraGoError):
    pass


class UnauthorizedError(YatraGoError):
    pass


class ForbiddenError(YatraGoError):
    pass


class BadRequestError(YatraGoError):
    pass


class ConflictError(YatraGoError):
    pass

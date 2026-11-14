from pydantic import BaseModel, ConfigDict, Field, field_validator


class UserOut(BaseModel):
    uid: str
    email: str
    role: str
    display_name: str = ""
    phone: str | None = None
    is_active: bool = True


class ProfileUpdate(BaseModel):
    """Name and phone only. Role and email are rejected if a client sends them."""

    model_config = ConfigDict(extra="forbid")

    display_name: str | None = Field(default=None, max_length=80)
    phone: str | None = Field(default=None, max_length=20)

    @field_validator("display_name")
    @classmethod
    def strip_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        text = value.strip()
        if not text:
            raise ValueError("display_name must not be blank")
        return text

    @field_validator("phone")
    @classmethod
    def strip_phone(cls, value: str | None) -> str | None:
        if value is None:
            return None
        text = value.strip()
        if text and not all(char.isdigit() or char in "+-() " for char in text):
            raise ValueError("phone contains unsupported characters")
        return text or None


class CheckUserStatusRequest(BaseModel):
    email: str


class CheckUserStatusResponse(BaseModel):
    status: str  # "verified", "unverified", "not_found"
    email: str
    message: str | None = None


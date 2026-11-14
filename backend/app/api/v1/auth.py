"""Auth endpoints — status checking and auth lifecycle helpers."""

from fastapi import APIRouter, Depends

from app.api.deps import get_user_service
from app.schemas.user import CheckUserStatusRequest, CheckUserStatusResponse
from app.services.user_service import UserService

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/check-status", response_model=CheckUserStatusResponse)
async def check_user_status(
    payload: CheckUserStatusRequest,
    user_service: UserService = Depends(get_user_service),
) -> CheckUserStatusResponse:
    """
    Check if a user exists in auth.users and whether their email is verified.
    Returns:
      - status: "verified" | "unverified" | "not_found"
      - message: Context-specific message for the frontend
    """
    status = user_service.check_user_status(payload.email)

    message = None
    if status == "verified":
        message = "User already exists, please log in to your account."
    elif status == "unverified":
        message = "Confirmation email already sent, please check your inbox."

    return CheckUserStatusResponse(
        status=status,
        email=payload.email,
        message=message,
    )


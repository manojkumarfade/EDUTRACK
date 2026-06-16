from typing import Optional

from fastapi import Depends, Header, HTTPException, status

from config import db


def _extract_metadata(user) -> dict:
    metadata = getattr(user, "user_metadata", None) or {}
    if isinstance(metadata, dict):
        return metadata
    return {}


def _fetch_profile(user_id: str) -> dict | None:
    result = db.table("profiles").select("*").eq("id", user_id).limit(1).execute()
    data = result.data or []
    return data[0] if data else None


async def get_current_user(authorization: Optional[str] = Header(None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authorization header",
        )

    token = authorization.replace("Bearer ", "", 1).strip()
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing token")

    try:
        response = db.auth.get_user(token)
        user = response.user
    except Exception:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")

    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")

    metadata = _extract_metadata(user)
    profile = None
    try:
        profile = _fetch_profile(user.id)
    except Exception:
        profile = None

    name = (
        metadata.get("full_name")
        or metadata.get("name")
        or metadata.get("display_name")
        or (profile or {}).get("name")
        or ""
    )

    return {
        "id": user.id,
        "email": user.email,
        "name": name,
        "role": (profile or {}).get("role", "student"),
        "status": (profile or {}).get("status", "active"),
        "auth_provider": (profile or {}).get("auth_provider", "email"),
        "last_login_at": (profile or {}).get("last_login_at"),
        "created_at": (profile or {}).get("created_at"),
    }


async def require_admin(current_user: dict = Depends(get_current_user)) -> dict:
    if current_user.get("role") not in {"admin", "teacher"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin or Teacher access required",
        )
    return current_user

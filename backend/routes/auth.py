from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status

from config import BOOTSTRAP_ADMIN_EMAILS, db
from dependencies import get_current_user
from models import SyncUserRequest
from notifications import send_welcome_email


router = APIRouter(tags=["auth"])


def _profile_by_id(user_id: str) -> dict | None:
    result = db.table("profiles").select("*").eq("id", user_id).limit(1).execute()
    data = result.data or []
    return data[0] if data else None


def _safe_profile(profile: dict) -> dict:
    return {
        "id": profile.get("id"),
        "name": profile.get("name") or "",
        "email": profile.get("email") or "",
        "role": profile.get("role") or "student",
        "status": profile.get("status") or "active",
        "auth_provider": profile.get("auth_provider") or "email",
        "last_login_at": profile.get("last_login_at"),
        "welcome_email_sent": profile.get("welcome_email_sent") or False,
        "created_at": profile.get("created_at"),
    }


def _sync_error_detail(error: Exception) -> str:
    message = str(error).lower()
    if "profiles" in message and ("does not exist" in message or "relation" in message):
        return "Supabase profiles table does not exist. Run database/schema.sql in the Supabase SQL editor."
    if "schema cache" in message or "could not find" in message and "column" in message:
        return "Supabase profiles table is missing required columns. Run database/schema.sql again."
    if "row-level security" in message or "permission denied" in message or "rls" in message:
        return "Profile sync is blocked by RLS. Put the Supabase service_role key in backend/.env as SUPABASE_SERVICE_ROLE_KEY."
    if "invalid api key" in message or "api key" in message:
        return "Invalid Supabase backend key. Check SUPABASE_SERVICE_ROLE_KEY in backend/.env."
    return "Could not sync user profile. Check the backend terminal for the Supabase error."


@router.post("/sync-user")
async def sync_user(
    payload: SyncUserRequest | None = None,
    current_user: dict = Depends(get_current_user),
):
    auth_provider = (payload.auth_provider if payload else "email") or "email"
    now = datetime.now(timezone.utc).isoformat()

    try:
        existing = _profile_by_id(current_user["id"])
        is_new_profile = existing is None
        existing_role = (existing or {}).get("role") or "student"
        role = "admin" if current_user.get("email", "").lower() in BOOTSTRAP_ADMIN_EMAILS else existing_role
        status_value = (existing or {}).get("status") or "active"

        profile_payload = {
            "id": current_user["id"],
            "name": current_user.get("name") or (existing or {}).get("name") or "",
            "email": current_user.get("email"),
            "role": role,
            "status": status_value,
            "auth_provider": auth_provider,
            "last_login_at": now,
        }

        result = db.table("profiles").upsert(profile_payload).execute()
        profile = (result.data or [None])[0] or _profile_by_id(current_user["id"])
        if not profile:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Profile sync failed")
        should_send_welcome = role == "student" and not (existing or {}).get("welcome_email_sent")
        if should_send_welcome:
            email_sent = send_welcome_email(profile.get("email"), profile.get("name") or "")
            if email_sent:
                try:
                    db.table("profiles").update({"welcome_email_sent": True}).eq("id", current_user["id"]).execute()
                    profile["welcome_email_sent"] = True
                except Exception as exc:
                    print(f"[EduTrack] welcome_email_sent flag update skipped: {exc!r}")
        return _safe_profile(profile)
    except HTTPException:
        raise
    except Exception as exc:
        print(f"[EduTrack] /api/sync-user failed: {exc!r}")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=_sync_error_detail(exc))


@router.get("/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    try:
        profile = _profile_by_id(current_user["id"])
        if profile:
            return _safe_profile(profile)
        return _safe_profile(current_user)
    except Exception:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Could not load profile")

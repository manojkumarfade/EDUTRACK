from fastapi import APIRouter, Depends, HTTPException, status
import httpx

from config import SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL, db
from dependencies import require_admin
from notifications import send_account_removed_email


router = APIRouter(tags=["users"])


@router.get("/users")
async def list_users(_admin: dict = Depends(require_admin)):
    try:
        result = (
            db.table("profiles")
            .select("id,name,email,role,status,auth_provider,last_login_at,created_at")
            .order("created_at", desc=True)
            .execute()
        )
        users = result.data or []
        return {"users": users, "count": len(users)}
    except Exception:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Could not load users")


def _profile_by_id(user_id: str) -> dict | None:
    result = db.table("profiles").select("*").eq("id", user_id).limit(1).execute()
    data = result.data or []
    return data[0] if data else None


def _delete_auth_user(user_id: str) -> None:
    url = f"{SUPABASE_URL.rstrip('/')}/auth/v1/admin/users/{user_id}"
    headers = {
        "apikey": SUPABASE_SERVICE_ROLE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
    }
    response = httpx.delete(url, headers=headers, timeout=20)
    if response.status_code not in {200, 204, 404}:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Supabase Auth user could not be removed",
        )


@router.delete("/users/{user_id}")
async def delete_user(user_id: str, admin: dict = Depends(require_admin)):
    if user_id == admin["id"]:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot remove your own active admin account")

    try:
        profile = _profile_by_id(user_id)
        if not profile:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User profile not found")

        if profile.get("role") in {"admin", "teacher"}:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only student accounts can be removed from this dashboard")

        email = profile.get("email")
        email_sent = send_account_removed_email(email, profile.get("name") or "")

        if email:
            db.table("students").delete().eq("email", email).execute()

        db.table("profiles").delete().eq("id", user_id).execute()
        _delete_auth_user(user_id)

        return {
            "message": f"{email or 'User'} was removed from EduTrack",
            "email_sent": email_sent,
        }
    except HTTPException:
        raise
    except Exception as exc:
        print(f"[EduTrack] /api/users/{user_id} delete failed: {exc!r}")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="User could not be removed")

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status

from config import db
from dependencies import require_admin
from models import StudentCreate, StudentUpdate


router = APIRouter(tags=["students"])


def _sanitize_student(student: dict) -> dict:
    return {
        "id": student.get("id"),
        "name": student.get("name"),
        "email": student.get("email"),
        "class": student.get("class"),
        "subject": student.get("subject"),
        "marks": student.get("marks"),
        "resume_url": student.get("resume_url"),
        "document_url": student.get("document_url"),
        "caste_certificate_url": student.get("caste_certificate_url"),
        "income_certificate_url": student.get("income_certificate_url"),
        "marks_memo_url": student.get("marks_memo_url"),
        "other_document_url": student.get("other_document_url"),
        "created_at": student.get("created_at"),
        "updated_at": student.get("updated_at"),
    }


def _db_error_detail(error: Exception) -> str:
    text = str(error).lower()
    if "duplicate" in text or "unique" in text:
        return "A student with this email already exists"
    return "Database operation failed"


@router.get("/students")
async def list_students(
    name: Optional[str] = None,
    class_filter: Optional[str] = Query(None, alias="class"),
    _admin: dict = Depends(require_admin),
):
    try:
        query = db.table("students").select("*")
        if name:
            query = query.ilike("name", f"%{name.strip()}%")
        if class_filter:
            query = query.eq("class", class_filter.strip())
        result = query.order("created_at", desc=True).execute()
        students = [_sanitize_student(student) for student in (result.data or [])]
        return {"students": students, "count": len(students)}
    except Exception:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Could not load students")


@router.post("/students", status_code=status.HTTP_201_CREATED)
async def create_student(student: StudentCreate, _admin: dict = Depends(require_admin)):
    data = student.model_dump(by_alias=True)
    try:
        result = db.table("students").insert(data).execute()
        if not result.data:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Student could not be created")
        return {
            "student": _sanitize_student(result.data[0]),
            "message": "Student created successfully",
        }
    except HTTPException:
        raise
    except Exception as exc:
        detail = _db_error_detail(exc)
        code = status.HTTP_400_BAD_REQUEST if "already exists" in detail else status.HTTP_500_INTERNAL_SERVER_ERROR
        raise HTTPException(status_code=code, detail=detail)


@router.put("/students/{student_id}")
async def update_student(
    student_id: str,
    student: StudentUpdate,
    _admin: dict = Depends(require_admin),
):
    data = student.model_dump(by_alias=True, exclude_none=True)
    if not data:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No update fields provided")

    try:
        result = db.table("students").update(data).eq("id", student_id).execute()
        if not result.data:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found")
        return {
            "student": _sanitize_student(result.data[0]),
            "message": "Student updated successfully",
        }
    except HTTPException:
        raise
    except Exception as exc:
        detail = _db_error_detail(exc)
        code = status.HTTP_400_BAD_REQUEST if "already exists" in detail else status.HTTP_500_INTERNAL_SERVER_ERROR
        raise HTTPException(status_code=code, detail=detail)


@router.delete("/students/{student_id}")
async def delete_student(student_id: str, _admin: dict = Depends(require_admin)):
    try:
        result = db.table("students").delete().eq("id", student_id).execute()
        if not result.data:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found")
        return {"message": "Student deleted successfully", "id": student_id}
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Student could not be deleted")

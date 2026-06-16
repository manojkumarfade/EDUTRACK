from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status

from config import API_BASE_URL, UPLOAD_DIR, db
from dependencies import get_current_user


router = APIRouter(tags=["student portal"])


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


def _required_text(value: str, field_name: str) -> str:
    cleaned = value.strip() if value else ""
    if not cleaned:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"{field_name} is required")
    return cleaned


def _valid_marks(marks: int) -> int:
    if marks < 0 or marks > 100:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Marks must be between 0 and 100")
    return marks


async def _save_pdf(file: UploadFile | None, user_id: str, kind: str) -> str | None:
    if not file or not file.filename:
        return None

    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"{kind.title()} must be a PDF file")

    content = await file.read()
    if not content:
        return None
    if len(content) > 8 * 1024 * 1024:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"{kind.title()} PDF must be 8MB or smaller")

    user_dir = UPLOAD_DIR / user_id
    user_dir.mkdir(parents=True, exist_ok=True)
    filename = f"{kind}_{uuid4().hex}.pdf"
    destination = user_dir / filename
    destination.write_bytes(content)
    return f"{API_BASE_URL}/uploads/{user_id}/{filename}"


@router.get("/student/me")
async def get_my_student_record(current_user: dict = Depends(get_current_user)):
    try:
        result = (
            db.table("students")
            .select("*")
            .eq("email", current_user["email"])
            .limit(1)
            .execute()
        )
        data = result.data or []
        if not data:
            return {
                "student": None,
                "message": "No academic record is linked to this account yet",
            }
        return {"student": _sanitize_student(data[0])}
    except Exception:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Could not load student record")


@router.post("/student/me")
async def upsert_my_student_record(
    name: str = Form(...),
    class_: str = Form(..., alias="class"),
    subject: str = Form(...),
    marks: int = Form(...),
    resume: UploadFile | None = File(None),
    document: UploadFile | None = File(None),
    caste_certificate: UploadFile | None = File(None),
    income_certificate: UploadFile | None = File(None),
    marks_memo: UploadFile | None = File(None),
    other_document: UploadFile | None = File(None),
    current_user: dict = Depends(get_current_user),
):
    payload = {
        "name": _required_text(name, "Name"),
        "email": current_user["email"],
        "class": _required_text(class_, "Class"),
        "subject": _required_text(subject, "Subject"),
        "marks": _valid_marks(marks),
    }

    resume_url = await _save_pdf(resume, current_user["id"], "resume")
    document_url = await _save_pdf(document, current_user["id"], "document")
    extra_files = {
        "resume_url": resume_url,
        "document_url": document_url,
        "caste_certificate_url": await _save_pdf(caste_certificate, current_user["id"], "caste_certificate"),
        "income_certificate_url": await _save_pdf(income_certificate, current_user["id"], "income_certificate"),
        "marks_memo_url": await _save_pdf(marks_memo, current_user["id"], "marks_memo"),
        "other_document_url": await _save_pdf(other_document, current_user["id"], "other_document"),
    }
    for key, value in extra_files.items():
        if value:
            payload[key] = value

    try:
        existing_result = (
            db.table("students")
            .select("*")
            .eq("email", current_user["email"])
            .limit(1)
            .execute()
        )
        existing = (existing_result.data or [None])[0]

        if existing:
            result = db.table("students").update(payload).eq("id", existing["id"]).execute()
            message = "Student details updated successfully"
        else:
            result = db.table("students").insert({**payload, "password": "self-submitted"}).execute()
            message = "Student details submitted successfully"

        saved = (result.data or [None])[0]
        if not saved:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Student record could not be saved")

        return {"student": _sanitize_student(saved), "message": message}
    except HTTPException:
        raise
    except Exception as exc:
        print(f"[EduTrack] /api/student/me upsert failed: {exc!r}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not save student details. Run the latest database repair SQL so students has resume_url and document_url.",
        )

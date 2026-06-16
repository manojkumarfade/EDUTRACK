from fastapi import APIRouter, Depends, HTTPException, status

from config import db
from dependencies import require_admin


router = APIRouter(tags=["stats"])


@router.get("/stats")
async def get_stats(_admin: dict = Depends(require_admin)):
    try:
        students_result = db.table("students").select("name,email,class,subject,marks").execute()
        students = students_result.data or []

        users_result = db.table("profiles").select("id").execute()
        total_users = len(users_result.data or [])

        total_students = len(students)
        classes = {student.get("class") for student in students if student.get("class")}
        marks = [int(student.get("marks") or 0) for student in students]
        average_marks = round(sum(marks) / total_students, 1) if total_students else 0
        failed_students = sum(1 for mark in marks if mark < 40)

        top_performer = None
        if students:
            top = max(students, key=lambda student: int(student.get("marks") or 0))
            top_performer = {
                "name": top.get("name"),
                "class": top.get("class"),
                "subject": top.get("subject"),
                "marks": top.get("marks"),
            }

        return {
            "total_users": total_users,
            "total_students": total_students,
            "total_classes": len(classes),
            "average_marks": average_marks,
            "failed_students": failed_students,
            "top_performer": top_performer,
        }
    except Exception:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Could not load dashboard stats")


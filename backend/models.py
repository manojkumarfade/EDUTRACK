from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class SyncUserRequest(BaseModel):
    auth_provider: Literal["google", "email"] = "email"


class StudentCreate(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    name: str
    email: EmailStr
    password: str
    class_: str = Field(alias="class")
    subject: str
    marks: int

    @field_validator("name", "password", "class_", "subject")
    @classmethod
    def required_text(cls, value: str) -> str:
        cleaned = value.strip() if value else ""
        if not cleaned:
            raise ValueError("Field cannot be empty")
        return cleaned

    @field_validator("marks")
    @classmethod
    def marks_range(cls, value: int) -> int:
        if value < 0 or value > 100:
            raise ValueError("marks must be between 0 and 100")
        return value


class StudentUpdate(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    name: Optional[str] = None
    email: Optional[EmailStr] = None
    password: Optional[str] = None
    class_: Optional[str] = Field(default=None, alias="class")
    subject: Optional[str] = None
    marks: Optional[int] = None

    @field_validator("name", "password", "class_", "subject")
    @classmethod
    def optional_text(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty")
        return cleaned

    @field_validator("marks")
    @classmethod
    def optional_marks_range(cls, value: Optional[int]) -> Optional[int]:
        if value is None:
            return None
        if value < 0 or value > 100:
            raise ValueError("marks must be between 0 and 100")
        return value


class StudentResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    name: str
    email: EmailStr
    class_: str = Field(alias="class")
    subject: str
    marks: int
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


class ProfileResponse(BaseModel):
    id: str
    name: Optional[str] = None
    email: EmailStr
    role: str = "student"
    status: str = "active"
    auth_provider: str = "email"
    last_login_at: Optional[datetime] = None
    created_at: Optional[datetime] = None


class UserListResponse(BaseModel):
    name: Optional[str] = None
    email: EmailStr
    role: str
    status: str
    auth_provider: str
    last_login_at: Optional[datetime] = None
    created_at: Optional[datetime] = None


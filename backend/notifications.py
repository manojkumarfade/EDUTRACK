from email.message import EmailMessage
import smtplib

from config import SMTP_FROM_EMAIL, SMTP_FROM_NAME, SMTP_HOST, SMTP_PASSWORD, SMTP_PORT, SMTP_USERNAME


def _smtp_ready() -> bool:
    return bool(SMTP_HOST and SMTP_PORT and SMTP_USERNAME and SMTP_PASSWORD and SMTP_FROM_EMAIL)


def send_email(to_email: str, subject: str, body: str) -> bool:
    if not to_email:
        return False

    if not _smtp_ready():
        print(
            "[EduTrack email skipped] SMTP is not configured. "
            f"To: {to_email} | Subject: {subject}"
        )
        return False

    message = EmailMessage()
    message["From"] = f"{SMTP_FROM_NAME} <{SMTP_FROM_EMAIL}>"
    message["To"] = to_email
    message["Subject"] = subject
    message.set_content(body)

    with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=20) as server:
        server.starttls()
        server.login(SMTP_USERNAME, SMTP_PASSWORD)
        server.send_message(message)

    return True


def send_welcome_email(to_email: str, name: str = "") -> bool:
    display_name = name or "Student"
    return send_email(
        to_email,
        "Welcome to EduTrack",
        (
            f"Hi {display_name},\n\n"
            "Thank you for registering in EduTrack.\n\n"
            "You can now manage your academic profile, submit marks, upload resume and documents, "
            "track announcements, view schedules, and monitor your progress from the student portal.\n\n"
            "Regards,\n"
            "EduTrack Team"
        ),
    )


def send_account_removed_email(to_email: str, name: str = "") -> bool:
    display_name = name or "Student"
    return send_email(
        to_email,
        "Your EduTrack account registration was removed",
        (
            f"Hi {display_name},\n\n"
            "Your EduTrack registration has been removed by the institute administrator.\n\n"
            "If this was expected, no action is needed. If you need access again, you can register "
            "or sign in again with the same email and EduTrack will create a fresh account profile.\n\n"
            "Regards,\n"
            "EduTrack Team"
        ),
    )

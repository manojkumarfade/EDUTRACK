# EduTrack

EduTrack is an institute portal built around two login experiences: an admin/institute dashboard and a student portal. It uses Supabase authentication, a FastAPI backend, and a static frontend to let users sign in, sign out, manage profiles, view student records, and keep academic data in sync.

## What This Project Does

The app is centered on role-based access:

- Institute/admin users can log in, view a live dashboard, manage student records, browse synced user profiles, and remove student accounts.
- Student users can log in to a read-only portal, view their own academic record, and submit or update their details with supporting PDF uploads.
- Authentication supports Google sign-in, email/password login, and magic-link login through Supabase.

## Screenshots

### Homepage

![EduTrack homepage](assets/Homepage.png)

The homepage introduces EduTrack as the institute command center and links directly to the two login paths.

### Login page

![EduTrack login page](assets/Loginpage.png)

The login screen lets users choose between institute/admin and student access, then sign in with Google, email, or magic link.

### Admin portal

![EduTrack admin portal](assets/Admin_Portal.png)

This view highlights the admin dashboard used to review institute metrics and manage student data.

### User dashboard

![EduTrack user dashboard](assets/User's_Dashboard.png)

This screen shows the logged-in user area with the same portal style and account-focused navigation.

### Student portal

![EduTrack student portal](assets/Student_Portal.png)

The student portal presents the signed-in student profile and record overview.

### Student portal details

![EduTrack student portal details](assets/Student_portal_2.png)

This additional student view shows more of the portal layout and record interaction area.

### Student management

![EduTrack student management](assets/Student_Management.png)

This section shows the admin workflow for adding, editing, filtering, and removing student records.

## Main Features

- Student and institute/admin login flows with role-aware redirects
- Supabase-backed authentication and profile sync
- Admin dashboard with live statistics
- Student management with create, edit, filter, and delete actions
- User management for synced profiles
- Student self-service portal for viewing and updating records
- PDF upload support for student documents, limited to 8 MB per file
- Toasts, loading states, and protected route handling in the frontend

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Vanilla JavaScript, HTML5, CSS3 |
| Backend | Python, FastAPI |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| Validation | Pydantic 2, email-validator |
| File Uploads | FastAPI multipart handling |

## How It Works

### Public pages

- [frontend/index.html](frontend/index.html) is the marketing and entry page.
- [frontend/login.html](frontend/login.html) contains the institute/admin and student login switcher.

### Admin dashboard

- [frontend/dashboard.html](frontend/dashboard.html) shows institute overview stats, student management, and user management.
- [backend/routes/stats.py](backend/routes/stats.py) computes totals, averages, failed students, and the top performer.
- [backend/routes/students.py](backend/routes/students.py) handles student CRUD for admin and teacher roles.
- [backend/routes/users.py](backend/routes/users.py) lists synced user profiles and removes student accounts.

### Student portal

- [frontend/student.html](frontend/student.html) shows the signed-in student identity and record area.
- [backend/routes/student.py](backend/routes/student.py) returns the current student's record and supports multipart updates with uploaded PDFs.

### Authentication and access control

- [backend/routes/auth.py](backend/routes/auth.py) syncs the current Supabase user into the profiles table.
- [backend/dependencies.py](backend/dependencies.py) validates bearer tokens and enforces role access.
- [frontend/js/auth.js](frontend/js/auth.js) stores the session token, role, email, and name in localStorage and sends users to the correct portal.

## Data Model

The database schema in [database/schema.sql](database/schema.sql) creates two main tables:

- `profiles` stores synced auth users, role, status, provider, and login metadata.
- `students` stores academic details like name, email, class, subject, marks, and uploaded document URLs.

## Local Setup

### 1. Prerequisites

- Python 3.13+
- A Supabase project

### 2. Configure the database

Run the SQL in Supabase SQL Editor:

1. Use [database/schema.sql](database/schema.sql) for a fresh setup.
2. Use [database/repair_existing_supabase_schema.sql](database/repair_existing_supabase_schema.sql) if your project already has an older `students` table.

### 3. Configure the backend

```powershell
cd backend
copy .env.example .env
```

Set these values in [backend/.env](backend/.env) before starting the server:

| Variable | Purpose |
|---|---|
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Backend service role key |
| `SUPABASE_ANON_KEY` | Public anon key used by the frontend |
| `BOOTSTRAP_ADMIN_EMAILS` | Emails that should become admin on first sync |
| `API_BASE_URL` | Backend base URL, default `http://localhost:8000` |
| `SMTP_*` | Optional email notification settings |

### 4. Run the backend

```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

The API will be available at `http://localhost:8000`, and the docs at `http://localhost:8000/docs`.

### 5. Run the frontend

Serve the static frontend from the `frontend` folder:

```powershell
cd frontend
python -m http.server 5500
```

Then open `http://localhost:5500/index.html`.

## API Overview

| Method | Endpoint | Role | Purpose |
|---|---|---|---|
| POST | `/api/sync-user` | Authenticated | Sync the current Supabase user to profiles |
| GET | `/api/me` | Authenticated | Get the current user profile |
| GET | `/api/users` | Admin/Teacher | List synced users |
| DELETE | `/api/users/{id}` | Admin/Teacher | Remove a student account |
| GET | `/api/students` | Admin/Teacher | List students with filters |
| POST | `/api/students` | Admin/Teacher | Create a student record |
| PUT | `/api/students/{id}` | Admin/Teacher | Update a student record |
| DELETE | `/api/students/{id}` | Admin/Teacher | Delete a student record |
| GET | `/api/student/me` | Authenticated | Get the logged-in student record |
| POST | `/api/student/me` | Authenticated | Upsert the logged-in student record and uploads |
| GET | `/api/stats` | Admin/Teacher | Dashboard statistics |
| GET | `/api/health` | Public | Health check |

## Project Structure

```text
EduTrack/
├── assets/
├── backend/
├── database/
├── frontend/
└── README.md
```

## License

MIT

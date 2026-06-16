# EduTrack

A full-stack student academic record management system with role-based access control, file uploads, and Supabase-powered authentication.

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Python 3.13, [FastAPI](https://fastapi.tiangolo.com/) |
| Database | [Supabase](https://supabase.com/) (PostgreSQL + RLS) |
| Auth | Supabase Auth (Google OAuth, email/password, magic link) |
| Frontend | Vanilla JavaScript (ES Modules), HTML5, CSS3 |
| Validation | Pydantic 2, email-validator |
| File Uploads | python-multipart (PDF, 8 MB limit) |

## Project Structure

```
EduTrack/
├── backend/               # FastAPI server
│   ├── routes/            # API route handlers
│   │   ├── auth.py        # Authentication sync, user profile
│   │   ├── users.py       # User management (admin)
│   │   ├── students.py    # CRUD for student records (admin/teacher)
│   │   ├── student.py     # Student self-service & file uploads
│   │   └── stats.py       # Aggregate statistics
│   ├── main.py            # App entry point, CORS, router mounts
│   ├── config.py          # Env loading & Supabase client init
│   ├── models.py          # Pydantic request/response models
│   ├── dependencies.py    # Auth & role-checking dependencies
│   ├── notifications.py   # SMTP email utilities
│   └── requirements.txt   # Python dependencies
├── frontend/              # Client-side app
│   ├── css/               # Stylesheets
│   ├── js/                # JavaScript modules
│   ├── index.html         # Landing page
│   ├── login.html         # Authentication page
│   ├── dashboard.html     # Admin/Teacher dashboard
│   └── student.html       # Student portal
├── database/              # SQL schemas
│   ├── schema.sql                    # Fresh schema
│   └── repair_existing_supabase_schema.sql  # Idempotent migration
└── .gitignore
```

## Getting Started

### 1. Prerequisites

- Python 3.13+
- A [Supabase](https://supabase.com/) project (free tier works)

### 2. Database Setup

1. Go to your Supabase project's **SQL Editor**.
2. Run `database/schema.sql` to create the `profiles` and `students` tables.
3. If you already have a conflicting `students` table, run `database/repair_existing_supabase_schema.sql` instead.

### 3. Backend Configuration

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env` with your Supabase project credentials:

| Variable | Description |
|---|---|
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key (admin bypasses RLS) |
| `SUPABASE_ANON_KEY` | Public anon key (used by frontend) |
| `BOOTSTRAP_ADMIN_EMAILS` | Comma-separated emails that auto-assign admin role |
| `API_BASE_URL` | Backend URL (default: `http://localhost:8000`) |
| `SMTP_*` | Optional SMTP credentials for email notifications |

### 4. Run the Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate    # Windows
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

The API is available at `http://localhost:8000`. Interactive docs at `http://localhost:8000/docs`.

### 5. Frontend Configuration

Open the frontend files and ensure the Supabase keys match your project. The login page reads credentials from `window` variables declared in `login.html`.

Serve the frontend with any static file server:

```bash
cd frontend
python -m http.server 5500
```

## API Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/sync-user` | Bearer | Sync authenticated user profile |
| GET | `/api/me` | Bearer | Get current user profile |
| GET | `/api/users` | Admin | List all users |
| DELETE | `/api/users/{id}` | Admin | Delete user |
| GET | `/api/students` | Admin/Teacher | List students (filterable) |
| POST | `/api/students` | Admin/Teacher | Create student record |
| PUT | `/api/students/{id}` | Admin/Teacher | Update student record |
| DELETE | `/api/students/{id}` | Admin/Teacher | Delete student record |
| GET | `/api/student/me` | Bearer | Get own student record by email |
| POST | `/api/student/me` | Bearer | Upsert own record with file uploads |
| GET | `/api/stats` | Admin | Aggregate statistics |
| GET | `/api/health` | None | Health check |

## License

MIT

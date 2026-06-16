-- EduTrack repair schema for an existing Supabase project.
-- Use this when public.profiles or public.students already exists but has the wrong columns.
-- It preserves a non-EduTrack students table by renaming it to public.students_legacy_backup.

-- Ensure gen_random_uuid() is available.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Profiles can be repaired in-place because it belongs to auth users.
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE
);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email TEXT UNIQUE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'student';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS auth_provider TEXT NOT NULL DEFAULT 'email';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS welcome_email_sent BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- If students exists but is not the EduTrack academic-record table, keep a backup
-- and recreate the expected table shape.
DO $$
DECLARE
  has_students_table BOOLEAN;
  has_edutrack_shape BOOLEAN;
  backup_name TEXT;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'students'
  ) INTO has_students_table;

  IF has_students_table THEN
    SELECT NOT EXISTS (
      SELECT required.column_name
      FROM (
        VALUES
          ('id'), ('name'), ('email'), ('password'), ('class'),
          ('subject'), ('marks'), ('created_at'), ('updated_at')
      ) AS required(column_name)
      WHERE NOT EXISTS (
        SELECT 1
        FROM information_schema.columns c
        WHERE c.table_schema = 'public'
          AND c.table_name = 'students'
          AND c.column_name = required.column_name
      )
    ) INTO has_edutrack_shape;

    IF NOT has_edutrack_shape THEN
      backup_name := 'students_legacy_backup_' || to_char(clock_timestamp(), 'YYYYMMDD_HH24MISS');
      EXECUTE format('ALTER TABLE public.students RENAME TO %I', backup_name);
    END IF;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password TEXT,
  class TEXT NOT NULL,
  subject TEXT NOT NULL,
  marks INTEGER NOT NULL CHECK (marks >= 0 AND marks <= 100),
  resume_url TEXT,
  document_url TEXT,
  caste_certificate_url TEXT,
  income_certificate_url TEXT,
  marks_memo_url TEXT,
  other_document_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.students ADD COLUMN IF NOT EXISTS resume_url TEXT;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS document_url TEXT;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS caste_certificate_url TEXT;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS income_certificate_url TEXT;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS marks_memo_url TEXT;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS other_document_url TEXT;

ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_students_updated_at ON public.students;

CREATE TRIGGER update_students_updated_at
BEFORE UPDATE ON public.students
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_students_email ON public.students(email);
CREATE INDEX IF NOT EXISTS idx_students_class ON public.students(class);
CREATE INDEX IF NOT EXISTS idx_students_name ON public.students(name);

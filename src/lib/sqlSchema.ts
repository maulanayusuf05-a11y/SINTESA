/**
 * SQL Schema DDL SINTESA / EduUjian SD
 * Dilengkapi dengan UUID, Foreign Key, Row Level Security (RLS), Migrasi Kolom Aman,
 * Tabel Koleksi Operasional (app_collections), Realtime Publication, dan Isolasi Multi-Tenant.
 */

export const SUPABASE_SQL_SCHEMA = `-- ============================================================================
-- SINTESA / EduUjian SD - Skema Database Multi-Tenant PostgreSQL (Supabase)
-- Jalankan seluruh skrip ini di Supabase SQL Editor (idempoten & aman dijalankan ulang)
-- ============================================================================

-- 0. Ekstensi UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. TABEL: schools (Master Data Sekolah Dasar)
CREATE TABLE IF NOT EXISTS public.schools (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    npsn VARCHAR(20) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    education_level VARCHAR(20) DEFAULT 'SD' NOT NULL,
    school_type VARCHAR(20) CHECK (school_type IN ('negeri', 'swasta')) NOT NULL,
    address TEXT NOT NULL,
    province VARCHAR(100) DEFAULT '-' NOT NULL,
    city_regency VARCHAR(100) DEFAULT '-' NOT NULL,
    district VARCHAR(100) DEFAULT '-' NOT NULL,
    postal_code VARCHAR(15),
    phone VARCHAR(50),
    email VARCHAR(150) NOT NULL,
    principal_name VARCHAR(200) NOT NULL,
    principal_nip VARCHAR(50),
    academic_year VARCHAR(30) DEFAULT '2025/2026',
    logo_url TEXT,
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'pending')),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Migrasi aman jika tabel schools sudah pernah dibuat sebelumnya
ALTER TABLE public.schools ALTER COLUMN npsn TYPE VARCHAR(20);
ALTER TABLE public.schools ALTER COLUMN phone TYPE VARCHAR(50);
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS principal_nip VARCHAR(50);
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS academic_year VARCHAR(30) DEFAULT '2025/2026';
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS logo_url TEXT;
ALTER TABLE public.schools ALTER COLUMN province SET DEFAULT '-';
ALTER TABLE public.schools ALTER COLUMN city_regency SET DEFAULT '-';
ALTER TABLE public.schools ALTER COLUMN district SET DEFAULT '-';

-- 2. TABEL: profiles (Profil & Akun Pengguna Multi-Peran)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(150) NOT NULL,
    phone VARCHAR(50),
    avatar_url TEXT,
    role VARCHAR(30) DEFAULT 'student' CHECK (role IN ('super_admin', 'school_admin', 'proctor', 'student')) NOT NULL,
    password VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Migrasi aman jika profiles sebelumnya memakai FK ketat ke auth.users
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_id_fkey;
ALTER TABLE public.profiles ALTER COLUMN phone TYPE VARCHAR(50);
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role VARCHAR(30) DEFAULT 'student';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS password VARCHAR(255);
ALTER TABLE public.profiles ALTER COLUMN password DROP DEFAULT;

-- 3. TABEL: user_roles (Hak Akses 4 Peran Utama)
CREATE TABLE IF NOT EXISTS public.user_roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role VARCHAR(30) CHECK (role IN ('super_admin', 'school_admin', 'proctor', 'student')) NOT NULL,
    school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    CONSTRAINT unique_user_role UNIQUE (user_id, role)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_roles_user_role_unique ON public.user_roles(user_id, role);

-- 4. TABEL: academic_years (Tahun Ajaran)
CREATE TABLE IF NOT EXISTS public.academic_years (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 5. TABEL: semesters (Semester)
CREATE TABLE IF NOT EXISTS public.semesters (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    academic_year_id UUID NOT NULL REFERENCES public.academic_years(id) ON DELETE CASCADE,
    name VARCHAR(20) CHECK (name IN ('Ganjil', 'Genap')) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 6. TABEL: classes (Kelas 1 - 6 SD + Rombel)
CREATE TABLE IF NOT EXISTS public.classes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    academic_year_id UUID REFERENCES public.academic_years(id) ON DELETE SET NULL,
    grade_level SMALLINT CHECK (grade_level BETWEEN 1 AND 6) NOT NULL,
    section VARCHAR(50) NOT NULL,
    name VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 7. TABEL: students (Data Peserta Didik SD)
CREATE TABLE IF NOT EXISTS public.students (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    nisn VARCHAR(20) NOT NULL,
    nis VARCHAR(20),
    full_name VARCHAR(255) NOT NULL,
    gender VARCHAR(10) CHECK (gender IN ('L', 'P')) NOT NULL,
    class_id UUID REFERENCES public.classes(id) ON DELETE SET NULL,
    class_name VARCHAR(100),
    birth_date DATE,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    CONSTRAINT unique_school_nisn UNIQUE (school_id, nisn)
);

ALTER TABLE public.students ADD COLUMN IF NOT EXISTS class_name VARCHAR(100);
ALTER TABLE public.students ALTER COLUMN class_id DROP NOT NULL;

-- 8. TABEL: proctors (Data Guru Pengawas / Proktor)
CREATE TABLE IF NOT EXISTS public.proctors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    nip VARCHAR(30),
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE public.proctors ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE public.proctors ALTER COLUMN phone TYPE VARCHAR(50);

-- 9. TABEL: subjects (Mata Pelajaran SD)
CREATE TABLE IF NOT EXISTS public.subjects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    code VARCHAR(30) NOT NULL,
    name VARCHAR(150) NOT NULL,
    grade_level SMALLINT,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    CONSTRAINT unique_school_subject_code UNIQUE (school_id, code)
);

-- 10. TABEL: question_banks (Bank Soal)
CREATE TABLE IF NOT EXISTS public.question_banks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    grade_level SMALLINT CHECK (grade_level BETWEEN 1 AND 6) NOT NULL,
    description TEXT,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    total_questions INT DEFAULT 0 NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 11. TABEL: questions (Daftar Butir Soal)
CREATE TABLE IF NOT EXISTS public.questions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    bank_id UUID NOT NULL REFERENCES public.question_banks(id) ON DELETE CASCADE,
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    question_number INT NOT NULL,
    type VARCHAR(30) DEFAULT 'pg_tunggal' CHECK (type IN ('pg_tunggal', 'pg_kompleks', 'pg_kategori', 'survei_karakter', 'survei_lingkungan_belajar', 'multiple_choice', 'true_false', 'short_answer')),
    prompt TEXT NOT NULL,
    image_url TEXT,
    score_weight NUMERIC(5,2) DEFAULT 1.0 NOT NULL,
    explanation TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE public.questions DROP CONSTRAINT IF EXISTS questions_type_check;
ALTER TABLE public.questions ADD CONSTRAINT questions_type_check CHECK (type IN ('pg_tunggal', 'pg_kompleks', 'pg_kategori', 'survei_karakter', 'survei_lingkungan_belajar', 'multiple_choice', 'true_false', 'short_answer'));
ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

-- 12. TABEL: question_options (Pilihan Jawaban A, B, C, D, E...)
CREATE TABLE IF NOT EXISTS public.question_options (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
    option_key VARCHAR(10) NOT NULL,
    option_text TEXT NOT NULL,
    is_correct BOOLEAN DEFAULT FALSE NOT NULL
);

ALTER TABLE public.question_options DROP CONSTRAINT IF EXISTS question_options_option_key_check;
ALTER TABLE public.question_options ALTER COLUMN option_key TYPE VARCHAR(10);

-- 13. TABEL: exams (Paket Ujian)
CREATE TABLE IF NOT EXISTS public.exams (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
    question_bank_id UUID NOT NULL REFERENCES public.question_banks(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    grade_level SMALLINT CHECK (grade_level BETWEEN 1 AND 6) NOT NULL,
    duration_minutes INT DEFAULT 60 NOT NULL,
    passing_grade NUMERIC(5,2) DEFAULT 75.0 NOT NULL,
    status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'ongoing', 'completed', 'archived')),
    randomize_questions BOOLEAN DEFAULT TRUE NOT NULL,
    randomize_options BOOLEAN DEFAULT TRUE NOT NULL,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 14. TABEL: exam_questions (Relasi Soal di Paket Ujian)
CREATE TABLE IF NOT EXISTS public.exam_questions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
    question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
    order_number INT NOT NULL,
    CONSTRAINT unique_exam_question UNIQUE (exam_id, question_id)
);

-- 15. TABEL: exam_schedules (Jadwal Pelaksanaan Ujian)
CREATE TABLE IF NOT EXISTS public.exam_schedules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    academic_year_id UUID REFERENCES public.academic_years(id),
    semester_id UUID REFERENCES public.semesters(id),
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 16. TABEL: exam_tokens (Token Keamanan Sesi Ujian)
CREATE TABLE IF NOT EXISTS public.exam_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
    token_code VARCHAR(10) NOT NULL,
    valid_until TIMESTAMPTZ NOT NULL,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 17. TABEL: exam_participants (Penugasan Peserta Ujian)
CREATE TABLE IF NOT EXISTS public.exam_participants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    proctor_id UUID REFERENCES public.proctors(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    CONSTRAINT unique_exam_student UNIQUE (exam_id, student_id)
);

-- 18. TABEL: exam_sessions (Sesi Ujian Siswa)
CREATE TABLE IF NOT EXISTS public.exam_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    proctor_id UUID REFERENCES public.proctors(id) ON DELETE SET NULL,
    status VARCHAR(20) DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'submitted', 'graded')),
    started_at TIMESTAMPTZ,
    finished_at TIMESTAMPTZ,
    remaining_seconds INT NOT NULL,
    ip_address VARCHAR(50),
    browser_info TEXT,
    finished_by_admin BOOLEAN DEFAULT FALSE NOT NULL,
    sub_test_name VARCHAR(255),
    answered_count INT DEFAULT 0,
    total_questions INT DEFAULT 0,
    score NUMERIC(5,2),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE public.exam_sessions ADD COLUMN IF NOT EXISTS finished_by_admin BOOLEAN DEFAULT FALSE;
ALTER TABLE public.exam_sessions ADD COLUMN IF NOT EXISTS sub_test_name VARCHAR(255);
ALTER TABLE public.exam_sessions ADD COLUMN IF NOT EXISTS answered_count INT DEFAULT 0;
ALTER TABLE public.exam_sessions ADD COLUMN IF NOT EXISTS total_questions INT DEFAULT 0;
ALTER TABLE public.exam_sessions ADD COLUMN IF NOT EXISTS score NUMERIC(5,2);

-- 19. TABEL: student_answers (Lembar Jawaban Siswa)
CREATE TABLE IF NOT EXISTS public.student_answers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL REFERENCES public.exam_sessions(id) ON DELETE CASCADE,
    question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
    selected_option_id UUID REFERENCES public.question_options(id) ON DELETE SET NULL,
    answer_text TEXT,
    answer_payload JSONB DEFAULT '{}'::jsonb,
    is_flagged BOOLEAN DEFAULT FALSE NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    CONSTRAINT unique_session_question UNIQUE (session_id, question_id)
);

ALTER TABLE public.student_answers ADD COLUMN IF NOT EXISTS answer_payload JSONB DEFAULT '{}'::jsonb;
CREATE UNIQUE INDEX IF NOT EXISTS idx_student_answers_session_question_unique ON public.student_answers(session_id, question_id);

-- 20. TABEL: exam_results (Rekapitulasi Nilai Ujian)
CREATE TABLE IF NOT EXISTS public.exam_results (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    session_id UUID NOT NULL REFERENCES public.exam_sessions(id) ON DELETE CASCADE,
    exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    total_questions INT NOT NULL,
    correct_count INT DEFAULT 0 NOT NULL,
    wrong_count INT DEFAULT 0 NOT NULL,
    empty_count INT DEFAULT 0 NOT NULL,
    final_score NUMERIC(5,2) DEFAULT 0.00 NOT NULL,
    is_passed BOOLEAN DEFAULT FALSE NOT NULL,
    graded_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_exam_results_session_id ON public.exam_results(session_id);

-- 21. TABEL: audit_logs (Audit Trail Keamanan Multi-Tenant)
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID REFERENCES public.schools(id) ON DELETE SET NULL,
    user_id UUID NOT NULL,
    user_role VARCHAR(30) NOT NULL,
    user_email VARCHAR(150) NOT NULL,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id VARCHAR(100),
    details JSONB,
    ip_address VARCHAR(50),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 22. TABEL: app_collections (Penyimpanan Online Pengaturan, Jadwal, Ruang, Proktor, Tiket, Berita Acara, dll.)
CREATE TABLE IF NOT EXISTS public.app_collections (
    collection_key VARCHAR(200) PRIMARY KEY,
    school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE,
    scope VARCHAR(30) DEFAULT 'global' NOT NULL,
    data JSONB NOT NULL DEFAULT '[]'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================================
-- INDEKS PERFORMA MULTI-TENANT (school_id & query search)
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_schools_npsn ON public.schools(npsn);
CREATE INDEX IF NOT EXISTS idx_profiles_school_id ON public.profiles(school_id);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_classes_school_id ON public.classes(school_id);
CREATE INDEX IF NOT EXISTS idx_students_school_id ON public.students(school_id);
CREATE INDEX IF NOT EXISTS idx_students_class_id ON public.students(class_id);
CREATE INDEX IF NOT EXISTS idx_proctors_school_id ON public.proctors(school_id);
CREATE INDEX IF NOT EXISTS idx_subjects_school_id ON public.subjects(school_id);
CREATE INDEX IF NOT EXISTS idx_question_banks_school_id ON public.question_banks(school_id);
CREATE INDEX IF NOT EXISTS idx_questions_bank_id ON public.questions(bank_id);
CREATE INDEX IF NOT EXISTS idx_question_options_question_id ON public.question_options(question_id);
CREATE INDEX IF NOT EXISTS idx_exams_school_id ON public.exams(school_id);
CREATE INDEX IF NOT EXISTS idx_exam_tokens_school_id ON public.exam_tokens(school_id);
CREATE INDEX IF NOT EXISTS idx_exam_sessions_school_id ON public.exam_sessions(school_id);
CREATE INDEX IF NOT EXISTS idx_exam_sessions_student_id ON public.exam_sessions(student_id);
CREATE INDEX IF NOT EXISTS idx_student_answers_session_id ON public.student_answers(session_id);
CREATE INDEX IF NOT EXISTS idx_exam_results_school_id ON public.exam_results(school_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_school_id ON public.audit_logs(school_id);
CREATE INDEX IF NOT EXISTS idx_app_collections_school_id ON public.app_collections(school_id);
CREATE INDEX IF NOT EXISTS idx_app_collections_scope ON public.app_collections(scope);

-- ============================================================================
-- FUNGSI & TRIGGER OTOMATIS updated_at
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_schools_updated_at ON public.schools;
CREATE TRIGGER trg_schools_updated_at
    BEFORE UPDATE ON public.schools
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_timestamp();

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_timestamp();

DROP TRIGGER IF EXISTS trg_question_banks_updated_at ON public.question_banks;
CREATE TRIGGER trg_question_banks_updated_at
    BEFORE UPDATE ON public.question_banks
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_timestamp();

DROP TRIGGER IF EXISTS trg_app_collections_updated_at ON public.app_collections;
CREATE TRIGGER trg_app_collections_updated_at
    BEFORE UPDATE ON public.app_collections
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_timestamp();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES - CLOUDFLARE WORKERS + SUPABASE ONLINE
-- ============================================================================
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.semesters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proctors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_banks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_collections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS app_schools_all ON public.schools;
CREATE POLICY app_schools_all ON public.schools FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS app_profiles_all ON public.profiles;
CREATE POLICY app_profiles_all ON public.profiles FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS app_user_roles_all ON public.user_roles;
CREATE POLICY app_user_roles_all ON public.user_roles FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS app_academic_years_all ON public.academic_years;
CREATE POLICY app_academic_years_all ON public.academic_years FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS app_semesters_all ON public.semesters;
CREATE POLICY app_semesters_all ON public.semesters FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS app_classes_all ON public.classes;
CREATE POLICY app_classes_all ON public.classes FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS app_students_all ON public.students;
CREATE POLICY app_students_all ON public.students FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS app_proctors_all ON public.proctors;
CREATE POLICY app_proctors_all ON public.proctors FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS app_subjects_all ON public.subjects;
CREATE POLICY app_subjects_all ON public.subjects FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS app_question_banks_all ON public.question_banks;
CREATE POLICY app_question_banks_all ON public.question_banks FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS app_questions_all ON public.questions;
CREATE POLICY app_questions_all ON public.questions FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS app_question_options_all ON public.question_options;
CREATE POLICY app_question_options_all ON public.question_options FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS app_exams_all ON public.exams;
CREATE POLICY app_exams_all ON public.exams FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS app_exam_questions_all ON public.exam_questions;
CREATE POLICY app_exam_questions_all ON public.exam_questions FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS app_exam_schedules_all ON public.exam_schedules;
CREATE POLICY app_exam_schedules_all ON public.exam_schedules FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS app_exam_tokens_all ON public.exam_tokens;
CREATE POLICY app_exam_tokens_all ON public.exam_tokens FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS app_exam_participants_all ON public.exam_participants;
CREATE POLICY app_exam_participants_all ON public.exam_participants FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS app_exam_sessions_all ON public.exam_sessions;
CREATE POLICY app_exam_sessions_all ON public.exam_sessions FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS app_student_answers_all ON public.student_answers;
CREATE POLICY app_student_answers_all ON public.student_answers FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS app_exam_results_all ON public.exam_results;
CREATE POLICY app_exam_results_all ON public.exam_results FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS app_audit_logs_all ON public.audit_logs;
CREATE POLICY app_audit_logs_all ON public.audit_logs FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS app_collections_all ON public.app_collections;
CREATE POLICY app_collections_all ON public.app_collections FOR ALL USING (true) WITH CHECK (true);

-- ============================================================================
-- AKTIFKAN SUPABASE REALTIME UNTUK SINKRONISASI LANGSUNG ANTAR PERANGKAT
-- ============================================================================
DO $$
DECLARE
    tbl TEXT;
    realtime_tables TEXT[] := ARRAY[
        'schools',
        'profiles',
        'user_roles',
        'classes',
        'students',
        'proctors',
        'subjects',
        'question_banks',
        'questions',
        'question_options',
        'exams',
        'exam_tokens',
        'exam_sessions',
        'student_answers',
        'exam_results',
        'app_collections'
    ];
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        FOREACH tbl IN ARRAY realtime_tables LOOP
            IF NOT EXISTS (
                SELECT 1
                FROM pg_publication_tables
                WHERE pubname = 'supabase_realtime'
                  AND schemaname = 'public'
                  AND tablename = tbl
            ) THEN
                EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
            END IF;
        END LOOP;
    END IF;
END $$;

-- ============================================================================
-- CATATAN AKUN SUPER ADMIN PUSAT (Dikelola Sepenuhnya di Supabase)
-- ============================================================================
-- Akun Super Admin tidak disimpan di kode aplikasi. Buat akun Super Admin
-- langsung di Supabase melalui salah satu cara berikut:
-- 1. Supabase Authentication -> Users (Add User), lalu jalankan:
--    INSERT INTO public.profiles (id, school_id, full_name, email, role)
--    VALUES ('<AUTH_USER_UUID>', NULL, 'Super Admin SINTESA', '<EMAIL_ANDA>', 'super_admin')
--    ON CONFLICT (id) DO UPDATE SET role = 'super_admin';
--    INSERT INTO public.user_roles (user_id, role, school_id)
--    VALUES ('<AUTH_USER_UUID>', 'super_admin', NULL)
--    ON CONFLICT (user_id, role) DO NOTHING;
-- ============================================================================
`;

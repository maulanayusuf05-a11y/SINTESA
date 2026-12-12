/**
 * EduUjian SD / SINTESA - Supabase Integration & Multi-Tenant Engine
 * Menyediakan koneksi Supabase Auth & PostgreSQL Database serta sinkronisasi cache lokal
 * dengan isolasi multi-tenant data per school_id.
 */

import { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import {
  School,
  Profile,
  UserRole,
  ClassRoom,
  Student,
  Proctor,
  Subject,
  QuestionBank,
  Question,
  QuestionOption,
  QuestionType,
  Exam,
  ExamToken,
  ExamSession,
  StudentAnswer,
  ExamResult,
  AuditLog,
  SchoolStatus,
} from '../types/database';
import {
  getSupabaseConfig,
  saveCustomSupabaseConfig,
  getSupabaseClient,
  isSupabaseReady,
  getActiveSupabaseUrl,
  ensureSupabaseConfigured as ensureClientConfigured,
  isUuid,
  generateUuid,
  toDbUuid,
  fromDbUuid,
} from './supabaseClient';
import {
  pushKeyToServer,
  syncStoreWithServer,
  hydrateAppCollectionsFromRows,
  deleteSchoolCollectionsFromSupabase,
  flushServerSync,
  pushBatchToServer,
} from './serverSync';
import { safeStorage } from './safeStorage';

export {
  getSupabaseConfig,
  saveCustomSupabaseConfig,
  getSupabaseClient,
  isSupabaseReady,
  getActiveSupabaseUrl,
  isUuid,
  generateUuid,
  toDbUuid,
  fromDbUuid,
};

// ============================================================================
// 1. LIVE BINDINGS SUPABASE CLIENT (Terhubung ke supabaseClient.ts)
// ============================================================================
export let supabase: SupabaseClient | null = getSupabaseClient();
export let isSupabaseConfigured = isSupabaseReady();

function refreshSupabaseBindings() {
  supabase = getSupabaseClient();
  isSupabaseConfigured = isSupabaseReady();
}

export async function ensureSupabaseConfigured(): Promise<boolean> {
  const ready = await ensureClientConfigured();
  refreshSupabaseBindings();
  return ready;
}

// ============================================================================
// KONFIGURASI AWAL KOLEKSI (Seluruh Akun Super Admin & Data Disimpan di Supabase)
// ============================================================================

const INITIAL_SCHOOLS: School[] = [];

const INITIAL_PROFILES: (Profile & { role: UserRole; password?: string })[] = [];

const INITIAL_CLASSES: ClassRoom[] = [];

const INITIAL_STUDENTS: Student[] = [];

const INITIAL_PROCTORS: Proctor[] = [];

const INITIAL_SUBJECTS: Subject[] = [];

const INITIAL_BANKS: QuestionBank[] = [];

const INITIAL_QUESTIONS: Question[] = [];

const INITIAL_EXAMS: Exam[] = [];

const INITIAL_TOKENS: ExamToken[] = [];

const INITIAL_SESSIONS: ExamSession[] = [];

const INITIAL_ANSWERS: StudentAnswer[] = [];

const INITIAL_RESULTS: ExamResult[] = [];

const INITIAL_LOGS: AuditLog[] = [];

// ============================================================================
// MULTI-TENANT STORE (Supabase PostgreSQL Online + Cache Browser Lokal)
// ============================================================================
class MultiTenantStore {
  private activeSyncPromise: Promise<{ ok: boolean; error?: string }> | null = null;

  private get<T>(key: string, defaultValue: T): T {
    try {
      const data = safeStorage.getItem(`edujian_${key}`);
      return data ? JSON.parse(data) : defaultValue;
    } catch {
      return defaultValue;
    }
  }

  private setLocalCacheOnly<T>(key: string, value: T): void {
    try {
      const fullKey = `edujian_${key}`;
      safeStorage.setItem(fullKey, JSON.stringify(value));
    } catch (e) {
      console.error('Storage full or error', e);
    }
  }

  private set<T>(key: string, value: T): void {
    try {
      const fullKey = `edujian_${key}`;
      safeStorage.setItem(fullKey, JSON.stringify(value));
      void pushKeyToServer(fullKey, value);
    } catch (e) {
      console.error('Storage full or error', e);
    }
  }

  private getActiveActor(fallbackId: string): { user_id: string; user_role: UserRole; user_email: string } {
    try {
      const raw = safeStorage.getItem('edujian_active_session');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.id) {
          return {
            user_id: String(parsed.id),
            user_role: (parsed.role as UserRole) || 'super_admin',
            user_email: String(parsed.email || 'system@sintesa'),
          };
        }
      }
    } catch {
      // Ignore parse error
    }
    const existingSuperAdmin = this.getProfiles().find((p) => p.role === 'super_admin');
    if (existingSuperAdmin) {
      return {
        user_id: existingSuperAdmin.id,
        user_role: 'super_admin',
        user_email: existingSuperAdmin.email,
      };
    }
    return {
      user_id: toDbUuid(fallbackId || 'system'),
      user_role: 'super_admin',
      user_email: 'system@sintesa',
    };
  }

  // Helper konversi record ke format tabel PostgreSQL Supabase
  private toDbSchool(school: School) {
    return {
      id: toDbUuid(school.id),
      npsn: school.npsn,
      name: school.name,
      education_level: school.education_level || 'SD',
      school_type: school.school_type || 'negeri',
      address: school.address || '-',
      province: school.province || '-',
      city_regency: school.city_regency || '-',
      district: school.district || '-',
      postal_code: school.postal_code || null,
      phone: school.phone || null,
      email: school.email,
      principal_name: school.principal_name || '-',
      principal_nip: school.principal_nip || null,
      academic_year: school.academic_year || '2025/2026',
      logo_url: school.logo_url || null,
      status: school.status || 'active',
      created_at: school.created_at || new Date().toISOString(),
      updated_at: school.updated_at || new Date().toISOString(),
    };
  }

  private toDbProfile(profile: Profile & { role: UserRole; password?: string }) {
    const row: Record<string, unknown> = {
      id: toDbUuid(profile.id),
      school_id: profile.school_id ? toDbUuid(profile.school_id) : null,
      full_name: profile.full_name,
      email: profile.email,
      phone: profile.phone || null,
      avatar_url: profile.avatar_url || null,
      role: profile.role || 'student',
      created_at: profile.created_at || new Date().toISOString(),
      updated_at: profile.updated_at || new Date().toISOString(),
    };
    if (typeof profile.password === 'string' && profile.password.length > 0) {
      row.password = profile.password;
    }
    return row;
  }

  private toDbClass(c: ClassRoom) {
    return {
      id: toDbUuid(c.id),
      school_id: toDbUuid(c.school_id),
      academic_year_id: isUuid(c.academic_year_id) ? c.academic_year_id : null,
      grade_level: c.grade_level,
      section: c.section || 'A',
      name: c.name,
      created_at: c.created_at || new Date().toISOString(),
    };
  }

  private hasProfile(uid?: string | null): boolean {
    if (!uid || !isUuid(toDbUuid(uid))) return false;
    const dbUid = toDbUuid(uid);
    return this.getProfiles().some((p) => toDbUuid(p.id) === dbUid);
  }

  private hasClass(cid?: string | null): boolean {
    if (!cid || !isUuid(toDbUuid(cid))) return false;
    const dbCid = toDbUuid(cid);
    return this.getClasses().some((c) => toDbUuid(c.id) === dbCid);
  }

  private hasProctor(pid?: string | null): boolean {
    if (!pid || !isUuid(toDbUuid(pid))) return false;
    const dbPid = toDbUuid(pid);
    return this.getProctors().some((p) => toDbUuid(p.id) === dbPid);
  }

  private toDbStudent(s: Student) {
    const validBirthDate =
      typeof s.birth_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.birth_date.trim())
        ? s.birth_date.trim()
        : null;
    return {
      id: toDbUuid(s.id),
      school_id: toDbUuid(s.school_id),
      user_id: s.user_id && this.hasProfile(s.user_id) ? toDbUuid(s.user_id) : null,
      nisn: s.nisn,
      nis: s.nis || null,
      full_name: s.full_name,
      gender: s.gender,
      class_id: s.class_id && this.hasClass(s.class_id) ? toDbUuid(s.class_id) : null,
      class_name: s.class_name || null,
      birth_date: validBirthDate,
      is_active: s.is_active !== false,
      created_at: s.created_at || new Date().toISOString(),
    };
  }

  private toDbProctor(p: Proctor) {
    return {
      id: toDbUuid(p.id),
      school_id: toDbUuid(p.school_id),
      user_id: p.user_id && this.hasProfile(p.user_id) ? toDbUuid(p.user_id) : null,
      nip: p.nip || null,
      full_name: p.full_name,
      phone: p.phone || null,
      is_active: p.is_active !== false,
      created_at: p.created_at || new Date().toISOString(),
    };
  }

  private toDbSubject(sub: Subject) {
    return {
      id: toDbUuid(sub.id),
      school_id: toDbUuid(sub.school_id),
      code: sub.code,
      name: sub.name,
      grade_level: sub.grade_level ?? 6,
      created_at: sub.created_at || new Date().toISOString(),
    };
  }

  private supabaseWriteChain: Promise<void> = Promise.resolve();

  private runBg(
    label: string,
    taskOrPromise: PromiseLike<{ error: any }> | (() => PromiseLike<{ error: any }>)
  ) {
    refreshSupabaseBindings();
    if (!isSupabaseReady() || !getSupabaseClient()) return;
    this.supabaseWriteChain = this.supabaseWriteChain
      .then(async () => {
        const res = typeof taskOrPromise === 'function' ? await taskOrPromise() : await taskOrPromise;
        if (res?.error) {
          console.warn(`[Supabase Sync ${label}]`, res.error.message || res.error);
        }
      })
      .catch((err) => {
        console.warn(`[Supabase Sync ${label}]`, err);
      });
  }

  async flushSupabaseWrites(): Promise<void> {
    await this.supabaseWriteChain;
  }

  private async fetchAllRows(
    client: SupabaseClient,
    table: string,
    columns = '*',
    orderColumn = 'created_at',
    ascending = true,
    maxPages = 20
  ): Promise<{ data: any[] | null; error: any }> {
    const pageSize = 1000;
    const rows: any[] = [];
    for (let page = 0; page < maxPages; page++) {
      const from = page * pageSize;
      const to = from + pageSize - 1;
      const res = await client
        .from(table)
        .select(columns)
        .order(orderColumn, { ascending })
        .range(from, to);
      if (res.error) {
        return { data: null, error: res.error };
      }
      if (!Array.isArray(res.data) || res.data.length === 0) break;
      rows.push(...res.data);
      if (res.data.length < pageSize) break;
    }
    return { data: rows, error: null };
  }

  // Tarik seluruh data multi-tenant (tabel relasional + user_roles + exam_results + app_collections) dari Supabase ke cache lokal
  async syncFromSupabase(): Promise<{ ok: boolean; error?: string }> {
    if (this.activeSyncPromise) {
      return this.activeSyncPromise;
    }

    this.activeSyncPromise = (async () => {
      await ensureSupabaseConfigured();
      const client = getSupabaseClient();

      if (!isSupabaseReady() || !client) {
        return syncStoreWithServer();
      }

      await this.flushSupabaseWrites();
      await flushServerSync();

      try {
        const [
          schoolsRes,
          profilesRes,
          userRolesRes,
          classesRes,
          studentsRes,
          proctorsRes,
          subjectsRes,
          banksRes,
          questionsRes,
          optionsRes,
          examsRes,
          tokensRes,
          sessionsRes,
          answersRes,
          resultsRes,
          logsRes,
          collectionsRes,
        ] = await Promise.all([
          this.fetchAllRows(client, 'schools', '*', 'created_at', true),
          this.fetchAllRows(client, 'profiles', '*', 'created_at', true),
          this.fetchAllRows(client, 'user_roles', '*', 'created_at', true),
          this.fetchAllRows(client, 'classes', '*', 'grade_level', true),
          this.fetchAllRows(client, 'students', '*', 'created_at', true),
          this.fetchAllRows(client, 'proctors', '*', 'created_at', true),
          this.fetchAllRows(client, 'subjects', '*', 'created_at', true),
          this.fetchAllRows(client, 'question_banks', '*', 'created_at', true),
          this.fetchAllRows(client, 'questions', '*', 'question_number', true),
          this.fetchAllRows(client, 'question_options', '*', 'option_key', true),
          this.fetchAllRows(client, 'exams', '*', 'created_at', true),
          this.fetchAllRows(client, 'exam_tokens', '*', 'created_at', true),
          this.fetchAllRows(client, 'exam_sessions', '*', 'created_at', true),
          this.fetchAllRows(client, 'student_answers', '*', 'updated_at', true),
          this.fetchAllRows(client, 'exam_results', '*', 'graded_at', false),
          client.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(200),
          this.fetchAllRows(client, 'app_collections', 'collection_key, data', 'updated_at', true),
        ]);

        if (schoolsRes.error) {
          return { ok: false, error: schoolsRes.error.message };
        }
        if (profilesRes.error) {
          return { ok: false, error: profilesRes.error.message };
        }

        const tableErrors = [
          { name: 'user_roles', err: userRolesRes.error },
          { name: 'classes', err: classesRes.error },
          { name: 'students', err: studentsRes.error },
          { name: 'proctors', err: proctorsRes.error },
          { name: 'subjects', err: subjectsRes.error },
          { name: 'question_banks', err: banksRes.error },
          { name: 'questions', err: questionsRes.error },
          { name: 'question_options', err: optionsRes.error },
          { name: 'exams', err: examsRes.error },
          { name: 'exam_tokens', err: tokensRes.error },
          { name: 'exam_sessions', err: sessionsRes.error },
          { name: 'student_answers', err: answersRes.error },
          { name: 'exam_results', err: resultsRes.error },
          { name: 'app_collections', err: collectionsRes.error },
        ].filter((t) => Boolean(t.err));

        if (tableErrors.length > 0) {
          console.warn(
            '[Supabase Sync Table Warnings]',
            tableErrors.map((t) => `${t.name}: ${t.err.message}`)
          );
          const missingTableErr = tableErrors.find((t) => {
            const msg = String(t.err?.message || '').toLowerCase();
            return (
              msg.includes('does not exist') ||
              msg.includes('could not find the table') ||
              t.err?.code === '42P01' ||
              t.err?.code === 'PGRST205'
            );
          });
          if (missingTableErr) {
            return {
              ok: false,
              error: `Tabel "${missingTableErr.name}" belum tersedia di Supabase (${missingTableErr.err.message}).`,
            };
          }
        }

        if (Array.isArray(schoolsRes.data)) {
          const mappedSchools: School[] = schoolsRes.data.map((r: any) => ({
            id: fromDbUuid(r.id),
            npsn: r.npsn,
            name: r.name,
            education_level: (r.education_level as 'SD' | 'MI') || 'SD',
            school_type: (r.school_type as 'negeri' | 'swasta') || 'negeri',
            address: r.address || '',
            province: r.province || '-',
            city_regency: r.city_regency || '-',
            district: r.district || '-',
            postal_code: r.postal_code || undefined,
            phone: r.phone || '',
            email: r.email || '',
            principal_name: r.principal_name || '',
            principal_nip: r.principal_nip || '',
            academic_year: r.academic_year || '2025/2026',
            logo_url: r.logo_url || '',
            status: (r.status as SchoolStatus) || 'active',
            created_at: r.created_at,
            updated_at: r.updated_at,
          }));
          this.setLocalCacheOnly('schools', mappedSchools);
        }

        if (!profilesRes.error && Array.isArray(profilesRes.data)) {
          const rolesByUserId = new Map<string, UserRole[]>();
          if (!userRolesRes.error && Array.isArray(userRolesRes.data)) {
            userRolesRes.data.forEach((ur: any) => {
              const uid = fromDbUuid(ur.user_id);
              const arr = rolesByUserId.get(uid) || [];
              if (ur.role) arr.push(ur.role as UserRole);
              rolesByUserId.set(uid, arr);
            });
          }

          const mappedProfiles: (Profile & { role: UserRole; password?: string })[] = profilesRes.data.map((r: any) => {
            const pid = fromDbUuid(r.id);
            const assignedRoles = rolesByUserId.get(pid) || [];
            const resolvedRole: UserRole = assignedRoles.includes('super_admin')
              ? 'super_admin'
              : (assignedRoles[0] || (r.role as UserRole) || 'student');
            return {
              id: pid,
              school_id: r.school_id ? fromDbUuid(r.school_id) : null,
              full_name: r.full_name,
              email: r.email,
              phone: r.phone || '',
              avatar_url: r.avatar_url || undefined,
              role: resolvedRole,
              password: typeof r.password === 'string' && r.password.length > 0 ? r.password : undefined,
              created_at: r.created_at,
              updated_at: r.updated_at,
            };
          });
          this.setLocalCacheOnly('profiles', mappedProfiles);
        }

      let syncedClasses = this.get<ClassRoom[]>('classes', INITIAL_CLASSES);
      if (!classesRes.error && Array.isArray(classesRes.data)) {
        syncedClasses = classesRes.data.map((r: any) => ({
          id: fromDbUuid(r.id),
          school_id: fromDbUuid(r.school_id),
          grade_level: r.grade_level as 1 | 2 | 3 | 4 | 5 | 6,
          section: r.section || 'A',
          name: r.name,
          academic_year_id: r.academic_year_id ? fromDbUuid(r.academic_year_id) : 'ay-2025-2026',
          created_at: r.created_at,
        }));
        this.setLocalCacheOnly('classes', syncedClasses);
      }

      let syncedStudents = this.get<Student[]>('students', INITIAL_STUDENTS);
      if (!studentsRes.error && Array.isArray(studentsRes.data)) {
        syncedStudents = studentsRes.data.map((r: any) => {
          const cid = r.class_id ? fromDbUuid(r.class_id) : '';
          const cls = syncedClasses.find((c) => c.id === cid);
          return {
            id: fromDbUuid(r.id),
            school_id: fromDbUuid(r.school_id),
            user_id: r.user_id ? fromDbUuid(r.user_id) : null,
            nisn: r.nisn,
            nis: r.nis || undefined,
            full_name: r.full_name,
            gender: (r.gender as 'L' | 'P') || 'L',
            class_id: cid,
            class_name: r.class_name || cls?.name || 'Kelas 6',
            birth_date: r.birth_date || undefined,
            is_active: r.is_active !== false,
            created_at: r.created_at,
          };
        });
        this.setLocalCacheOnly('students', syncedStudents);
      }

      if (!proctorsRes.error && Array.isArray(proctorsRes.data)) {
        const mappedProctors: Proctor[] = proctorsRes.data.map((r: any) => ({
          id: fromDbUuid(r.id),
          school_id: fromDbUuid(r.school_id),
          user_id: r.user_id ? fromDbUuid(r.user_id) : '',
          nip: r.nip || undefined,
          full_name: r.full_name,
          phone: r.phone || undefined,
          is_active: r.is_active !== false,
          created_at: r.created_at,
        }));
        this.setLocalCacheOnly('proctors', mappedProctors);
      }

      let syncedSubjects = this.get<Subject[]>('subjects', INITIAL_SUBJECTS);
      if (!subjectsRes.error && Array.isArray(subjectsRes.data)) {
        syncedSubjects = subjectsRes.data.map((r: any) => ({
          id: fromDbUuid(r.id),
          school_id: fromDbUuid(r.school_id),
          code: r.code,
          name: r.name,
          grade_level: r.grade_level ?? 6,
          created_at: r.created_at,
        }));
        this.setLocalCacheOnly('subjects', syncedSubjects);
      }

      if (!banksRes.error && Array.isArray(banksRes.data)) {
        const mappedBanks: QuestionBank[] = banksRes.data.map((r: any) => ({
          id: fromDbUuid(r.id),
          school_id: fromDbUuid(r.school_id),
          subject_id: fromDbUuid(r.subject_id),
          subject_name: syncedSubjects.find((sub) => sub.id === fromDbUuid(r.subject_id))?.name,
          title: r.title,
          grade_level: r.grade_level,
          description: r.description || undefined,
          created_by: r.created_by ? fromDbUuid(r.created_by) : '',
          total_questions: r.total_questions || 0,
          created_at: r.created_at,
          updated_at: r.updated_at,
        }));
        this.setLocalCacheOnly('question_banks', mappedBanks);
      }

      if (!questionsRes.error && Array.isArray(questionsRes.data)) {
        const rawOptions: any[] = !optionsRes.error && Array.isArray(optionsRes.data) ? optionsRes.data : [];
        const optionsByQuestion = new Map<string, QuestionOption[]>();
        rawOptions.forEach((opt: any) => {
          const qid = fromDbUuid(opt.question_id);
          const arr = optionsByQuestion.get(qid) || [];
          arr.push({
            id: fromDbUuid(opt.id),
            question_id: qid,
            option_key: opt.option_key,
            option_text: opt.option_text,
            is_correct: Boolean(opt.is_correct),
          });
          optionsByQuestion.set(qid, arr);
        });

        const mappedQuestions: Question[] = questionsRes.data.map((r: any) => {
          const qid = fromDbUuid(r.id);
          const meta = r.metadata && typeof r.metadata === 'object' ? r.metadata : {};
          return {
            id: qid,
            bank_id: fromDbUuid(r.bank_id),
            school_id: fromDbUuid(r.school_id),
            question_number: r.question_number || 1,
            type: (r.type as QuestionType) || 'pg_tunggal',
            prompt: r.prompt,
            image_url: r.image_url || undefined,
            score_weight: Number(r.score_weight) || 1,
            explanation: r.explanation || undefined,
            options: optionsByQuestion.get(qid) || [],
            category_labels: Array.isArray(meta.category_labels) ? meta.category_labels : undefined,
            category_statements: Array.isArray(meta.category_statements) ? meta.category_statements : undefined,
            complex_scoring: meta.complex_scoring || undefined,
            created_at: r.created_at,
          };
        });
        this.setLocalCacheOnly('questions', mappedQuestions);
      }

      let syncedExams = this.get<Exam[]>('exams', INITIAL_EXAMS);
      if (!examsRes.error && Array.isArray(examsRes.data)) {
        syncedExams = examsRes.data.map((r: any) => ({
          id: fromDbUuid(r.id),
          school_id: fromDbUuid(r.school_id),
          subject_id: fromDbUuid(r.subject_id),
          subject_name: syncedSubjects.find((sub) => sub.id === fromDbUuid(r.subject_id))?.name,
          question_bank_id: fromDbUuid(r.question_bank_id),
          title: r.title,
          grade_level: r.grade_level,
          duration_minutes: r.duration_minutes,
          passing_grade: Number(r.passing_grade) || 75,
          status: r.status,
          randomize_questions: r.randomize_questions !== false,
          randomize_options: r.randomize_options !== false,
          created_by: r.created_by ? fromDbUuid(r.created_by) : '',
          created_at: r.created_at,
        }));
        this.setLocalCacheOnly('exams', syncedExams);
      }

      if (!tokensRes.error && Array.isArray(tokensRes.data)) {
        const mappedTokens: ExamToken[] = tokensRes.data.map((r: any) => ({
          id: fromDbUuid(r.id),
          school_id: fromDbUuid(r.school_id),
          exam_id: fromDbUuid(r.exam_id),
          token_code: r.token_code,
          valid_until: r.valid_until,
          created_by: r.created_by ? fromDbUuid(r.created_by) : '',
          is_active: r.is_active !== false,
        }));
        this.setLocalCacheOnly('tokens', mappedTokens);
      }

      if (!sessionsRes.error && Array.isArray(sessionsRes.data)) {
        const mappedSessions: ExamSession[] = sessionsRes.data.map((r: any) => {
          const st = syncedStudents.find((s) => s.id === fromDbUuid(r.student_id));
          return {
            id: fromDbUuid(r.id),
            school_id: fromDbUuid(r.school_id),
            exam_id: fromDbUuid(r.exam_id),
            student_id: fromDbUuid(r.student_id),
            student_name: st?.full_name,
            student_nisn: st?.nisn,
            class_name: st?.class_name,
            proctor_id: r.proctor_id ? fromDbUuid(r.proctor_id) : undefined,
            status: r.status,
            started_at: r.started_at || undefined,
            finished_at: r.finished_at || undefined,
            remaining_seconds: r.remaining_seconds,
            ip_address: r.ip_address || undefined,
            browser_info: r.browser_info || undefined,
            finished_by_admin: Boolean(r.finished_by_admin),
            sub_test_name: r.sub_test_name || undefined,
            answered_count: typeof r.answered_count === 'number' ? r.answered_count : undefined,
            total_questions: typeof r.total_questions === 'number' ? r.total_questions : undefined,
            score: typeof r.score === 'number' ? Number(r.score) : undefined,
            created_at: r.created_at,
          };
        });
        this.setLocalCacheOnly('sessions', mappedSessions);
      }

      if (!answersRes.error && Array.isArray(answersRes.data)) {
        const mappedAnswers: StudentAnswer[] = answersRes.data.map((r: any) => ({
          id: fromDbUuid(r.id),
          session_id: fromDbUuid(r.session_id),
          question_id: fromDbUuid(r.question_id),
          selected_option_id: r.selected_option_id ? fromDbUuid(r.selected_option_id) : undefined,
          answer_text: r.answer_text || undefined,
          answer_payload: r.answer_payload && typeof r.answer_payload === 'object' ? r.answer_payload : undefined,
          is_flagged: Boolean(r.is_flagged),
          updated_at: r.updated_at,
        }));
        this.setLocalCacheOnly('student_answers', mappedAnswers);
      }

        if (!resultsRes.error && Array.isArray(resultsRes.data)) {
          const mappedResults: ExamResult[] = resultsRes.data.map((r: any) => ({
            id: fromDbUuid(r.id),
            school_id: fromDbUuid(r.school_id),
            session_id: fromDbUuid(r.session_id),
            exam_id: fromDbUuid(r.exam_id),
            student_id: fromDbUuid(r.student_id),
            total_questions: Number(r.total_questions) || 0,
            correct_count: Number(r.correct_count) || 0,
            wrong_count: Number(r.wrong_count) || 0,
            empty_count: Number(r.empty_count) || 0,
            final_score: Number(r.final_score) || 0,
            is_passed: Boolean(r.is_passed),
            graded_at: r.graded_at,
          }));
          this.setLocalCacheOnly('exam_results', mappedResults);
        }

        if (!logsRes.error && Array.isArray(logsRes.data)) {
          const mappedLogs: AuditLog[] = logsRes.data.map((r: any) => ({
            id: fromDbUuid(r.id),
            school_id: r.school_id ? fromDbUuid(r.school_id) : null,
            user_id: fromDbUuid(r.user_id),
            user_role: r.user_role as UserRole,
            user_email: r.user_email,
            action: r.action,
            entity_type: r.entity_type,
            entity_id: r.entity_id || undefined,
            details: r.details || undefined,
            ip_address: r.ip_address || undefined,
            created_at: r.created_at,
          }));
          this.setLocalCacheOnly('audit_logs', mappedLogs);
        }

        if (!collectionsRes.error && Array.isArray(collectionsRes.data)) {
          hydrateAppCollectionsFromRows(
            collectionsRes.data as Array<{ collection_key: string; data: unknown }>,
            true
          );
        } else if (collectionsRes.error) {
          console.warn('[Supabase app_collections]', collectionsRes.error.message);
        }

        return { ok: true };
      } catch (err: any) {
        console.warn('Supabase syncFromSupabase error:', err);
        return { ok: false, error: err?.message || 'Gagal sinkronisasi dengan Supabase' };
      } finally {
        this.activeSyncPromise = null;
      }
    })();

    return this.activeSyncPromise;
  }

  // Registrasi sekolah baru secara atomik ke Supabase (saat Supabase dikonfigurasi)
  async registerSchoolToSupabase(params: {
    school: School;
    profile: Profile & { role: UserRole; password?: string };
    classes: ClassRoom[];
    subjects: Subject[];
  }): Promise<{ ok: boolean; error?: string }> {
    await ensureSupabaseConfigured();
    const client = getSupabaseClient();
    if (!isSupabaseReady() || !client) {
      return { ok: true };
    }

    const { error: schoolErr } = await client
      .from('schools')
      .upsert(this.toDbSchool(params.school), { onConflict: 'id' });
    if (schoolErr) {
      return { ok: false, error: `Gagal menyimpan sekolah ke Supabase: ${schoolErr.message}` };
    }

    const { error: profErr } = await client
      .from('profiles')
      .upsert(this.toDbProfile(params.profile), { onConflict: 'id' });
    if (profErr) {
      return { ok: false, error: `Gagal menyimpan akun admin ke Supabase: ${profErr.message}` };
    }

    await client.from('user_roles').upsert(
      {
        user_id: toDbUuid(params.profile.id),
        role: params.profile.role,
        school_id: toDbUuid(params.school.id),
      },
      { onConflict: 'user_id,role' }
    );

    if (params.classes.length > 0) {
      await client
        .from('classes')
        .upsert(params.classes.map((c) => this.toDbClass(c)), { onConflict: 'id' });
    }

    if (params.subjects.length > 0) {
      await client
        .from('subjects')
        .upsert(params.subjects.map((sub) => this.toDbSubject(sub)), { onConflict: 'id' });
    }

    return { ok: true };
  }

  // Schools
  getSchools(): School[] {
    return this.get<School[]>('schools', INITIAL_SCHOOLS);
  }

  getSchoolById(id?: string | null): School | undefined {
    if (!id) return undefined;
    return this.getSchools().find((s) => s.id === id);
  }

  saveSchool(school: School): void {
    const schools = this.getSchools();
    const existingIndex = schools.findIndex((s) => s.id === school.id);
    const updatedSchool: School =
      existingIndex >= 0
        ? { ...schools[existingIndex], ...school, updated_at: new Date().toISOString() }
        : school;

    if (existingIndex >= 0) {
      schools[existingIndex] = updatedSchool;
    } else {
      schools.push(updatedSchool);
    }
    this.set('schools', schools);

    const sb = getSupabaseClient();
    if (isSupabaseReady() && sb) {
      this.runBg(
        'saveSchool',
        sb.from('schools').upsert(this.toDbSchool(updatedSchool), { onConflict: 'id' })
      );
    }
  }

  updateSchoolStatus(schoolId: string, status: SchoolStatus, note?: string): void {
    const schools = this.getSchools();
    const idx = schools.findIndex((s) => s.id === schoolId);
    if (idx >= 0) {
      const updatedAt = new Date().toISOString();
      schools[idx] = { ...schools[idx], status, updated_at: updatedAt };
      this.set('schools', schools);

      const sb = getSupabaseClient();
      if (isSupabaseReady() && sb) {
        this.runBg(
          'updateSchoolStatus',
          sb
            .from('schools')
            .update({ status, updated_at: updatedAt })
            .eq('id', toDbUuid(schoolId))
        );
      }

      const actor = this.getActiveActor(schoolId);
      this.addAuditLog({
        school_id: schoolId,
        user_id: actor.user_id,
        user_role: actor.user_role,
        user_email: actor.user_email,
        action: 'UPDATE_SCHOOL_STATUS',
        entity_type: 'SCHOOL',
        entity_id: schoolId,
        details: { new_status: status, note: note || 'Diperbarui oleh Superadmin' },
      });
    }
  }

  deleteSchool(schoolId: string): {
    deletedProfiles: number;
    deletedClasses: number;
    deletedStudents: number;
    deletedProctors: number;
    deletedBanks: number;
    deletedExams: number;
  } {
    const schools = this.getSchools();
    const targetSchool = schools.find((s) => s.id === schoolId);
    this.set(
      'schools',
      schools.filter((s) => s.id !== schoolId)
    );

    // Hapus profil pengguna milik sekolah ini (tetap pertahankan akun Super Admin dengan school_id = null)
    const allProfiles = this.getProfiles();
    const deletedProfiles = allProfiles.filter((p) => p.school_id === schoolId).length;
    this.set(
      'profiles',
      allProfiles.filter((p) => p.school_id !== schoolId)
    );

    const allClasses = this.getClasses();
    const deletedClasses = allClasses.filter((c) => c.school_id === schoolId).length;
    this.set(
      'classes',
      allClasses.filter((c) => c.school_id !== schoolId)
    );

    const allStudents = this.getStudents();
    const deletedStudents = allStudents.filter((s) => s.school_id === schoolId).length;
    this.set(
      'students',
      allStudents.filter((s) => s.school_id !== schoolId)
    );

    const allProctors = this.getProctors();
    const deletedProctors = allProctors.filter((p) => p.school_id === schoolId).length;
    this.set(
      'proctors',
      allProctors.filter((p) => p.school_id !== schoolId)
    );

    const allSubjects = this.getSubjects();
    this.set(
      'subjects',
      allSubjects.filter((s) => s.school_id !== schoolId)
    );

    const allBanks = this.getQuestionBanks();
    const deletedBanks = allBanks.filter((b) => b.school_id === schoolId).length;
    this.set(
      'question_banks',
      allBanks.filter((b) => b.school_id !== schoolId)
    );

    const allQuestions = this.get<Question[]>('questions', INITIAL_QUESTIONS);
    this.set(
      'questions',
      allQuestions.filter((q) => q.school_id !== schoolId)
    );

    const allExams = this.getExams();
    const deletedExams = allExams.filter((e) => e.school_id === schoolId).length;
    this.set(
      'exams',
      allExams.filter((e) => e.school_id !== schoolId)
    );

    const allTokens = this.getTokens();
    this.set(
      'tokens',
      allTokens.filter((t) => t.school_id !== schoolId)
    );

    const allSessions = this.getSessions();
    const deletedSessionIds = new Set(
      allSessions.filter((sess) => sess.school_id === schoolId).map((sess) => sess.id)
    );
    this.set(
      'sessions',
      allSessions.filter((sess) => sess.school_id !== schoolId)
    );

    if (deletedSessionIds.size > 0) {
      const allAnswers = this.getStudentAnswers();
      this.set(
        'student_answers',
        allAnswers.filter((ans) => !deletedSessionIds.has(ans.session_id))
      );
    }

    const sb = getSupabaseClient();
    if (isSupabaseReady() && sb) {
      this.runBg(
        'deleteSchool',
        sb.from('schools').delete().eq('id', toDbUuid(schoolId))
      );
      void deleteSchoolCollectionsFromSupabase(schoolId);
    }

    const actor = this.getActiveActor(schoolId);
    this.addAuditLog({
      school_id: null,
      user_id: actor.user_id,
      user_role: actor.user_role,
      user_email: actor.user_email,
      action: 'DELETE_SCHOOL',
      entity_type: 'SCHOOL',
      entity_id: schoolId,
      details: {
        deleted_school_id: schoolId,
        school_name: targetSchool?.name || schoolId,
        npsn: targetSchool?.npsn || '-',
        deleted_students: deletedStudents,
        deleted_classes: deletedClasses,
        deleted_profiles: deletedProfiles,
      },
    });

    return {
      deletedProfiles,
      deletedClasses,
      deletedStudents,
      deletedProctors,
      deletedBanks,
      deletedExams,
    };
  }

  // Profiles & Users
  getProfiles(): (Profile & { role: UserRole; password?: string })[] {
    return this.get('profiles', INITIAL_PROFILES);
  }

  saveProfile(profile: Profile & { role: UserRole; password?: string }): void {
    const list = this.getProfiles();
    const idx = list.findIndex((p) => p.id === profile.id || p.email.toLowerCase() === profile.email.toLowerCase());
    const savedProfile = idx >= 0 ? { ...list[idx], ...profile } : profile;

    if (idx >= 0) {
      list[idx] = savedProfile;
    } else {
      list.push(savedProfile);
    }
    this.set('profiles', list);

    const sb = getSupabaseClient();
    if (isSupabaseReady() && sb) {
      this.runBg('saveProfile', async () => {
        const res = await sb
          .from('profiles')
          .upsert(this.toDbProfile(savedProfile), { onConflict: 'id' });
        if (!res.error) {
          await sb.from('user_roles').upsert(
            {
              user_id: toDbUuid(savedProfile.id),
              role: savedProfile.role,
              school_id: savedProfile.school_id ? toDbUuid(savedProfile.school_id) : null,
            },
            { onConflict: 'user_id,role' }
          );
        }
        return res;
      });
    }
  }

  deleteProfile(profileId: string): void {
    const list = this.getProfiles();
    const filtered = list.filter((p) => p.id !== profileId);
    this.set('profiles', filtered);

    const sb = getSupabaseClient();
    if (isSupabaseReady() && sb) {
      this.runBg(
        'deleteProfile',
        sb.from('profiles').delete().eq('id', toDbUuid(profileId))
      );
    }
  }

  // Classes (Filtered by School ID)
  getClasses(schoolId?: string | null): ClassRoom[] {
    const all = this.get<ClassRoom[]>('classes', INITIAL_CLASSES);
    if (!schoolId) return all;
    return all.filter((c) => c.school_id === schoolId);
  }

  addClass(classroom: ClassRoom): void {
    const list = this.get<ClassRoom[]>('classes', INITIAL_CLASSES);
    list.push(classroom);
    this.set('classes', list);

    const sb = getSupabaseClient();
    if (isSupabaseReady() && sb) {
      this.runBg(
        'addClass',
        sb.from('classes').upsert(this.toDbClass(classroom), { onConflict: 'id' })
      );
    }
  }

  updateClass(classroom: ClassRoom): void {
    const list = this.get<ClassRoom[]>('classes', INITIAL_CLASSES);
    const idx = list.findIndex((c) => c.id === classroom.id);
    if (idx >= 0) {
      const updated = { ...list[idx], ...classroom };
      list[idx] = updated;
      this.set('classes', list);

      const sb = getSupabaseClient();
      if (isSupabaseReady() && sb) {
        this.runBg(
          'updateClass',
          sb.from('classes').upsert(this.toDbClass(updated), { onConflict: 'id' })
        );
      }
    }
  }

  deleteClass(classId: string): { deletedStudentsCount: number } {
    const list = this.get<ClassRoom[]>('classes', INITIAL_CLASSES);
    const filteredClasses = list.filter((c) => c.id !== classId);
    this.set('classes', filteredClasses);

    // Hapus seluruh data siswa yang berada di dalam kelas ini
    const allStudents = this.get<Student[]>('students', INITIAL_STUDENTS);
    const studentsInClass = allStudents.filter((s) => s.class_id === classId);
    const remainingStudents = allStudents.filter((s) => s.class_id !== classId);
    this.set('students', remainingStudents);

    const deletedStudentIds = new Set(studentsInClass.map((s) => s.id));
    let profileIdsToDelete: string[] = [];

    if (deletedStudentIds.size > 0) {
      // Hapus sesi ujian terkait siswa di kelas ini
      const allSessions = this.get<ExamSession[]>('sessions', INITIAL_SESSIONS);
      this.set(
        'sessions',
        allSessions.filter((sess) => !deletedStudentIds.has(sess.student_id))
      );

      // Hapus profil login siswa yang terkait
      const linkedUserIds = new Set(
        studentsInClass.map((s) => s.user_id).filter((uid): uid is string => Boolean(uid))
      );
      const studentKeys = new Set(
        studentsInClass.map((s) => `${s.school_id}:${s.nisn.trim().toLowerCase()}`)
      );
      const allProfiles = this.getProfiles();
      const matchedProfiles = allProfiles.filter(
        (p) =>
          p.role === 'student' &&
          (linkedUserIds.has(p.id) ||
            (p.school_id &&
              studentKeys.has(
                `${p.school_id}:${(p.email || '').split('@')[0].trim().toLowerCase()}`
              )))
      );
      profileIdsToDelete = matchedProfiles.map((p) => p.id);
      if (profileIdsToDelete.length > 0) {
        const profileSet = new Set(profileIdsToDelete);
        this.set(
          'profiles',
          allProfiles.filter((p) => !profileSet.has(p.id))
        );
      }
    }

    const sbClient = getSupabaseClient();
    if (isSupabaseReady() && sbClient) {
      const client = sbClient;
      const dbClassId = toDbUuid(classId);
      const dbStudentIds = studentsInClass.map((s) => toDbUuid(s.id));
      const dbProfileIds = profileIdsToDelete.map((id) => toDbUuid(id));

      this.runBg(
        'deleteClass',
        (async () => {
          // Hapus siswa terlebih dahulu sebelum kelas karena FK students.class_id memakai ON DELETE SET NULL
          const delStuByClass = await client.from('students').delete().eq('class_id', dbClassId);
          if (dbStudentIds.length > 0) {
            await client.from('students').delete().in('id', dbStudentIds);
          }
          if (dbProfileIds.length > 0) {
            await client.from('profiles').delete().in('id', dbProfileIds);
          }
          const delCls = await client.from('classes').delete().eq('id', dbClassId);
          return delCls.error ? delCls : delStuByClass;
        })()
      );
    }

    return { deletedStudentsCount: studentsInClass.length };
  }

  deleteAllClasses(schoolId: string): { deletedClassesCount: number; deletedStudentsCount: number } {
    const allClasses = this.get<ClassRoom[]>('classes', INITIAL_CLASSES);
    const schoolClasses = allClasses.filter((c) => c.school_id === schoolId);
    const schoolClassIds = new Set(schoolClasses.map((c) => c.id));
    this.set(
      'classes',
      allClasses.filter((c) => c.school_id !== schoolId)
    );

    const allStudents = this.get<Student[]>('students', INITIAL_STUDENTS);
    const studentsInSchoolClasses = allStudents.filter(
      (s) => s.school_id === schoolId && schoolClassIds.has(s.class_id)
    );
    const deletedStudentIds = new Set(studentsInSchoolClasses.map((s) => s.id));
    if (deletedStudentIds.size > 0) {
      this.set(
        'students',
        allStudents.filter((s) => !deletedStudentIds.has(s.id))
      );

      const allSessions = this.get<ExamSession[]>('sessions', INITIAL_SESSIONS);
      this.set(
        'sessions',
        allSessions.filter((sess) => !deletedStudentIds.has(sess.student_id))
      );

      const linkedUserIds = new Set(
        studentsInSchoolClasses.map((s) => s.user_id).filter((uid): uid is string => Boolean(uid))
      );
      const studentKeys = new Set(
        studentsInSchoolClasses.map((s) => `${s.school_id}:${s.nisn.trim().toLowerCase()}`)
      );
      const allProfiles = this.getProfiles();
      const matchedProfiles = allProfiles.filter(
        (p) =>
          p.role === 'student' &&
          (linkedUserIds.has(p.id) ||
            (p.school_id &&
              studentKeys.has(
                `${p.school_id}:${(p.email || '').split('@')[0].trim().toLowerCase()}`
              )))
      );
      const profileIdsToDelete = matchedProfiles.map((p) => p.id);
      if (profileIdsToDelete.length > 0) {
        const profileSet = new Set(profileIdsToDelete);
        this.set(
          'profiles',
          allProfiles.filter((p) => !profileSet.has(p.id))
        );
      }

      const sbClient = getSupabaseClient();
      if (isSupabaseReady() && sbClient) {
        const client = sbClient;
        const dbSchoolId = toDbUuid(schoolId);
        const dbStudentIds = studentsInSchoolClasses.map((s) => toDbUuid(s.id));
        const dbProfileIds = profileIdsToDelete.map((id) => toDbUuid(id));
        this.runBg(
          'deleteAllClasses',
          (async () => {
            if (dbStudentIds.length > 0) {
              await client.from('students').delete().in('id', dbStudentIds);
            }
            if (dbProfileIds.length > 0) {
              await client.from('profiles').delete().in('id', dbProfileIds);
            }
            return client.from('classes').delete().eq('school_id', dbSchoolId);
          })()
        );
      }
    } else {
      const sbClient = getSupabaseClient();
      if (isSupabaseReady() && sbClient && schoolClasses.length > 0) {
        const dbSchoolId = toDbUuid(schoolId);
        this.runBg(
          'deleteAllClasses',
          sbClient.from('classes').delete().eq('school_id', dbSchoolId)
        );
      }
    }

    return {
      deletedClassesCount: schoolClasses.length,
      deletedStudentsCount: studentsInSchoolClasses.length,
    };
  }

  // Students
  getStudents(schoolId?: string | null): Student[] {
    const all = this.get<Student[]>('students', INITIAL_STUDENTS);
    if (!schoolId) return all;
    return all.filter((s) => s.school_id === schoolId);
  }

  addStudent(student: Student): void {
    const list = this.get<Student[]>('students', INITIAL_STUDENTS);
    list.push(student);
    this.set('students', list);

    const sb = getSupabaseClient();
    if (isSupabaseReady() && sb) {
      this.runBg(
        'addStudent',
        sb.from('students').upsert(this.toDbStudent(student), { onConflict: 'id' })
      );
    }
  }

  updateStudent(student: Student): void {
    const list = this.get<Student[]>('students', INITIAL_STUDENTS);
    const idx = list.findIndex((s) => s.id === student.id);
    if (idx >= 0) {
      const updated = { ...list[idx], ...student };
      list[idx] = updated;
      this.set('students', list);

      const sb = getSupabaseClient();
      if (isSupabaseReady() && sb) {
        this.runBg(
          'updateStudent',
          sb.from('students').upsert(this.toDbStudent(updated), { onConflict: 'id' })
        );
      }
    }
  }

  deleteStudent(studentId: string): void {
    const list = this.get<Student[]>('students', INITIAL_STUDENTS);
    const target = list.find((s) => s.id === studentId);
    const filtered = list.filter((s) => s.id !== studentId);
    this.set('students', filtered);

    if (target) {
      const profiles = this.getProfiles();
      const nisnLower = target.nisn.trim().toLowerCase();
      const linked = profiles.filter(
        (p) =>
          p.role === 'student' &&
          ((target.user_id && p.id === target.user_id) ||
            p.id === target.id ||
            (p.school_id === target.school_id &&
              (p.email.toLowerCase() === nisnLower ||
                p.email.toLowerCase().startsWith(nisnLower + '@'))))
      );
      linked.forEach((p) => this.deleteProfile(p.id));
    }

    const sb = getSupabaseClient();
    if (isSupabaseReady() && sb) {
      this.runBg(
        'deleteStudent',
        sb.from('students').delete().eq('id', toDbUuid(studentId))
      );
    }
  }

  // Proctors
  getProctors(schoolId?: string | null): Proctor[] {
    const all = this.get<Proctor[]>('proctors', INITIAL_PROCTORS);
    if (!schoolId) return all;
    return all.filter((p) => p.school_id === schoolId);
  }

  addProctor(proctor: Proctor): void {
    const list = this.get<Proctor[]>('proctors', INITIAL_PROCTORS);
    list.push(proctor);
    this.set('proctors', list);

    const sb = getSupabaseClient();
    if (isSupabaseReady() && sb) {
      this.runBg(
        'addProctor',
        sb.from('proctors').upsert(this.toDbProctor(proctor), { onConflict: 'id' })
      );
    }
  }

  updateProctor(proctor: Proctor): void {
    const list = this.get<Proctor[]>('proctors', INITIAL_PROCTORS);
    const idx = list.findIndex((p) => p.id === proctor.id);
    if (idx >= 0) {
      const updated = { ...list[idx], ...proctor };
      list[idx] = updated;
      this.set('proctors', list);

      const sb = getSupabaseClient();
      if (isSupabaseReady() && sb) {
        this.runBg(
          'updateProctor',
          sb.from('proctors').upsert(this.toDbProctor(updated), { onConflict: 'id' })
        );
      }
    }
  }

  deleteProctor(proctorId: string): void {
    const list = this.get<Proctor[]>('proctors', INITIAL_PROCTORS);
    const target = list.find((p) => p.id === proctorId);
    const filtered = list.filter((p) => p.id !== proctorId);
    this.set('proctors', filtered);

    if (target?.user_id) {
      this.deleteProfile(target.user_id);
    }

    const sb = getSupabaseClient();
    if (isSupabaseReady() && sb) {
      this.runBg(
        'deleteProctor',
        sb.from('proctors').delete().eq('id', toDbUuid(proctorId))
      );
    }
  }

  // Subjects
  getSubjects(schoolId?: string | null): Subject[] {
    const all = this.get<Subject[]>('subjects', INITIAL_SUBJECTS);
    if (!schoolId) return all;
    return all.filter((s) => s.school_id === schoolId);
  }

  addSubject(subject: Subject): void {
    const list = this.get<Subject[]>('subjects', INITIAL_SUBJECTS);
    list.push(subject);
    this.set('subjects', list);

    const sb = getSupabaseClient();
    if (isSupabaseReady() && sb) {
      this.runBg(
        'addSubject',
        sb.from('subjects').upsert(this.toDbSubject(subject), { onConflict: 'id' })
      );
    }
  }

  // Question Banks
  getQuestionBanks(schoolId?: string | null): QuestionBank[] {
    const all = this.get<QuestionBank[]>('question_banks', INITIAL_BANKS);
    if (!schoolId) return all;
    return all.filter((qb) => qb.school_id === schoolId);
  }

  addQuestionBank(qb: QuestionBank): void {
    this.saveQuestionBank(qb);
  }

  saveQuestionBank(qb: QuestionBank): void {
    const list = this.get<QuestionBank[]>('question_banks', INITIAL_BANKS);
    const idx = list.findIndex((b) => b.id === qb.id);
    const saved = { ...qb, updated_at: new Date().toISOString() };
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...saved };
    } else {
      list.push(saved);
    }
    this.set('question_banks', list);

    const sb = getSupabaseClient();
    if (isSupabaseReady() && sb) {
      this.runBg(
        'saveQuestionBank',
        sb.from('question_banks').upsert(
          {
            id: toDbUuid(saved.id),
            school_id: toDbUuid(saved.school_id),
            subject_id: toDbUuid(saved.subject_id),
            title: saved.title,
            grade_level: saved.grade_level,
            description: saved.description || null,
            created_by:
              saved.created_by && this.hasProfile(saved.created_by)
                ? toDbUuid(saved.created_by)
                : null,
            total_questions: saved.total_questions,
            created_at: saved.created_at,
            updated_at: saved.updated_at,
          },
          { onConflict: 'id' }
        )
      );
    }
  }

  deleteQuestionBank(bankId: string): void {
    const list = this.get<QuestionBank[]>('question_banks', INITIAL_BANKS);
    this.set('question_banks', list.filter((b) => b.id !== bankId));

    const allQuestions = this.get<Question[]>('questions', INITIAL_QUESTIONS);
    this.set('questions', allQuestions.filter((q) => q.bank_id !== bankId));

    const sb = getSupabaseClient();
    if (isSupabaseReady() && sb) {
      this.runBg(
        'deleteQuestionBank',
        sb.from('question_banks').delete().eq('id', toDbUuid(bankId))
      );
    }
  }

  private syncBankQuestionCount(bankId: string): void {
    const allQuestions = this.get<Question[]>('questions', INITIAL_QUESTIONS);
    const count = allQuestions.filter((q) => q.bank_id === bankId).length;
    const banks = this.get<QuestionBank[]>('question_banks', INITIAL_BANKS);
    const idx = banks.findIndex((b) => b.id === bankId);
    if (idx >= 0) {
      const updated = { ...banks[idx], total_questions: count, updated_at: new Date().toISOString() };
      banks[idx] = updated;
      this.set('question_banks', banks);
      const sb = getSupabaseClient();
      if (isSupabaseReady() && sb) {
        this.runBg(
          'updateBankCount',
          sb
            .from('question_banks')
            .update({ total_questions: count, updated_at: updated.updated_at })
            .eq('id', toDbUuid(bankId))
        );
      }
    }
  }

  // Questions (Butir Soal: PG Tunggal, PG Kompleks, PG Kategori)
  getQuestions(bankId?: string | null, schoolId?: string | null): Question[] {
    let all = this.get<Question[]>('questions', INITIAL_QUESTIONS);
    if (schoolId) {
      all = all.filter((q) => q.school_id === schoolId);
    }
    if (bankId) {
      all = all.filter((q) => q.bank_id === bankId);
    }
    return [...all].sort((a, b) => (a.question_number || 0) - (b.question_number || 0));
  }

  saveQuestion(question: Question): void {
    const list = this.get<Question[]>('questions', INITIAL_QUESTIONS);
    const idx = list.findIndex((q) => q.id === question.id);
    const saved: Question = {
      ...question,
      updated_at: new Date().toISOString(),
    };
    if (idx >= 0) {
      list[idx] = saved;
    } else {
      list.push(saved);
    }
    this.set('questions', list);
    this.syncBankQuestionCount(saved.bank_id);

    const sbSaveQ = getSupabaseClient();
    if (isSupabaseReady() && sbSaveQ) {
      const client = sbSaveQ;
      const dbQuestionId = toDbUuid(saved.id);
      const metadata = {
        category_labels: saved.category_labels || null,
        category_statements: saved.category_statements || null,
        complex_scoring: saved.complex_scoring || null,
      };
      this.runBg(
        'saveQuestion',
        (async () => {
          const qRes = await client.from('questions').upsert(
            {
              id: dbQuestionId,
              bank_id: toDbUuid(saved.bank_id),
              school_id: toDbUuid(saved.school_id),
              question_number: saved.question_number,
              type: saved.type,
              prompt: saved.prompt,
              image_url: saved.image_url || null,
              score_weight: saved.score_weight ?? 1,
              explanation: saved.explanation || null,
              metadata,
              created_at: saved.created_at,
            },
            { onConflict: 'id' }
          );
          if (qRes.error) return qRes;

          await client.from('question_options').delete().eq('question_id', dbQuestionId);
          if (saved.options && saved.options.length > 0) {
            return client.from('question_options').insert(
              saved.options.map((opt) => ({
                id: toDbUuid(opt.id),
                question_id: dbQuestionId,
                option_key: opt.option_key,
                option_text: opt.option_text,
                is_correct: Boolean(opt.is_correct),
              }))
            );
          }
          return qRes;
        })()
      );
    }
  }

  saveQuestionsBatch(bankId: string, newQuestions: Question[]): void {
    const list = this.get<Question[]>('questions', INITIAL_QUESTIONS);
    const byId = new Map<string, Question>(list.map((q) => [q.id, q]));
    const now = new Date().toISOString();

    newQuestions.forEach((q) => {
      byId.set(q.id, { ...q, updated_at: now });
    });

    const merged = Array.from(byId.values());
    this.set('questions', merged);
    this.syncBankQuestionCount(bankId);

    const sbBatchQ = getSupabaseClient();
    if (isSupabaseReady() && sbBatchQ && newQuestions.length > 0) {
      const client = sbBatchQ;
      this.runBg(
        'saveQuestionsBatch',
        (async () => {
          const qRows = newQuestions.map((saved) => ({
            id: toDbUuid(saved.id),
            bank_id: toDbUuid(saved.bank_id),
            school_id: toDbUuid(saved.school_id),
            question_number: saved.question_number,
            type: saved.type,
            prompt: saved.prompt,
            image_url: saved.image_url || null,
            score_weight: saved.score_weight ?? 1,
            explanation: saved.explanation || null,
            metadata: {
              category_labels: saved.category_labels || null,
              category_statements: saved.category_statements || null,
              complex_scoring: saved.complex_scoring || null,
            },
            created_at: saved.created_at,
          }));
          const qRes = await client.from('questions').upsert(qRows, { onConflict: 'id' });
          if (qRes.error) return qRes;

          const optRows: any[] = [];
          const qIds = newQuestions.map((q) => toDbUuid(q.id));
          await client.from('question_options').delete().in('question_id', qIds);
          newQuestions.forEach((saved) => {
            (saved.options || []).forEach((opt) => {
              optRows.push({
                id: toDbUuid(opt.id),
                question_id: toDbUuid(saved.id),
                option_key: opt.option_key,
                option_text: opt.option_text,
                is_correct: Boolean(opt.is_correct),
              });
            });
          });
          if (optRows.length > 0) {
            return client.from('question_options').insert(optRows);
          }
          return qRes;
        })()
      );
    }
  }

  deleteQuestion(questionId: string): void {
    const list = this.get<Question[]>('questions', INITIAL_QUESTIONS);
    const target = list.find((q) => q.id === questionId);
    const filtered = list.filter((q) => q.id !== questionId);

    let renumberedSameBank: Question[] = [];
    if (target) {
      // Rapikan penomoran soal dalam bank yang sama
      let num = 1;
      const renumbered = filtered.map((q) =>
        q.bank_id === target.bank_id ? { ...q, question_number: num++ } : q
      );
      renumberedSameBank = renumbered.filter((q) => q.bank_id === target.bank_id);
      this.set('questions', renumbered);
      this.syncBankQuestionCount(target.bank_id);
    } else {
      this.set('questions', filtered);
    }

    const sbDelQ = getSupabaseClient();
    if (isSupabaseReady() && sbDelQ) {
      const client = sbDelQ;
      this.runBg('deleteQuestion', async () => {
        const delRes = await client.from('questions').delete().eq('id', toDbUuid(questionId));
        if (!delRes.error && renumberedSameBank.length > 0) {
          await Promise.all(
            renumberedSameBank.map((q) =>
              client
                .from('questions')
                .update({ question_number: q.question_number })
                .eq('id', toDbUuid(q.id))
            )
          );
        }
        return delRes;
      });
    }
  }

  // Exams
  getExams(schoolId?: string | null): Exam[] {
    const all = this.get<Exam[]>('exams', INITIAL_EXAMS);
    if (!schoolId) return all;
    return all.filter((e) => e.school_id === schoolId);
  }

  addExam(exam: Exam): void {
    this.saveExam(exam);
  }

  saveExam(exam: Exam): void {
    const list = this.get<Exam[]>('exams', INITIAL_EXAMS);
    const idx = list.findIndex((e) => e.id === exam.id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...exam };
    } else {
      list.push(exam);
    }
    this.set('exams', list);

    const sb = getSupabaseClient();
    if (isSupabaseReady() && sb) {
      this.runBg(
        'saveExam',
        sb.from('exams').upsert(
          {
            id: toDbUuid(exam.id),
            school_id: toDbUuid(exam.school_id),
            subject_id: toDbUuid(exam.subject_id),
            question_bank_id: toDbUuid(exam.question_bank_id),
            title: exam.title,
            grade_level: exam.grade_level,
            duration_minutes: exam.duration_minutes,
            passing_grade: exam.passing_grade,
            status: exam.status,
            randomize_questions: exam.randomize_questions,
            randomize_options: exam.randomize_options,
            created_by:
              exam.created_by && this.hasProfile(exam.created_by)
                ? toDbUuid(exam.created_by)
                : null,
            created_at: exam.created_at,
          },
          { onConflict: 'id' }
        )
      );
    }
  }

  deleteExam(examId: string): void {
    const list = this.get<Exam[]>('exams', INITIAL_EXAMS);
    this.set('exams', list.filter((e) => e.id !== examId));

    const allTokens = this.get<ExamToken[]>('tokens', INITIAL_TOKENS);
    this.set('tokens', allTokens.filter((t) => t.exam_id !== examId));

    const sb = getSupabaseClient();
    if (isSupabaseReady() && sb) {
      this.runBg(
        'deleteExam',
        sb.from('exams').delete().eq('id', toDbUuid(examId))
      );
    }
  }

  // Tokens
  getTokens(schoolId?: string | null): ExamToken[] {
    const all = this.get<ExamToken[]>('tokens', INITIAL_TOKENS);
    if (!schoolId) return all;
    return all.filter((t) => t.school_id === schoolId);
  }

  addToken(token: ExamToken): void {
    this.saveToken(token);
  }

  saveToken(token: ExamToken): void {
    const list = this.get<ExamToken[]>('tokens', INITIAL_TOKENS);
    const idx = list.findIndex((t) => t.id === token.id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...token };
    } else {
      list.push(token);
    }
    this.set('tokens', list);

    const sb = getSupabaseClient();
    if (isSupabaseReady() && sb) {
      this.runBg(
        'saveToken',
        sb.from('exam_tokens').upsert(
          {
            id: toDbUuid(token.id),
            school_id: toDbUuid(token.school_id),
            exam_id: toDbUuid(token.exam_id),
            token_code: token.token_code,
            valid_until: token.valid_until,
            created_by:
              token.created_by && this.hasProfile(token.created_by)
                ? toDbUuid(token.created_by)
                : null,
            is_active: token.is_active,
          },
          { onConflict: 'id' }
        )
      );
    }
  }

  // Exam Sessions
  getSessions(schoolId?: string | null): ExamSession[] {
    const all = this.get<ExamSession[]>('sessions', INITIAL_SESSIONS);
    if (!schoolId) return all;
    return all.filter((s) => s.school_id === schoolId);
  }

  updateSession(session: ExamSession): void {
    const list = this.get<ExamSession[]>('sessions', INITIAL_SESSIONS);
    const idx = list.findIndex((s) => s.id === session.id);
    if (idx >= 0) {
      list[idx] = session;
    } else {
      list.push(session);
    }
    this.set('sessions', list);

    const sb = getSupabaseClient();
    if (isSupabaseReady() && sb) {
      this.runBg(
        'updateSession',
        sb.from('exam_sessions').upsert(
          {
            id: toDbUuid(session.id),
            school_id: toDbUuid(session.school_id),
            exam_id: toDbUuid(session.exam_id),
            student_id: toDbUuid(session.student_id),
            proctor_id:
              session.proctor_id && this.hasProctor(session.proctor_id)
                ? toDbUuid(session.proctor_id)
                : null,
            status: session.status,
            started_at: session.started_at || null,
            finished_at: session.finished_at || null,
            remaining_seconds: session.remaining_seconds,
            ip_address: session.ip_address || null,
            browser_info: session.browser_info || null,
            finished_by_admin: Boolean(session.finished_by_admin),
            sub_test_name: session.sub_test_name || null,
            answered_count: session.answered_count ?? 0,
            total_questions: session.total_questions ?? 0,
            score: session.score ?? null,
            created_at: session.created_at,
          },
          { onConflict: 'id' }
        )
      );
    }
  }

  // Student Answers
  getStudentAnswers(sessionId?: string | null): StudentAnswer[] {
    const all = this.get<StudentAnswer[]>('student_answers', INITIAL_ANSWERS);
    if (!sessionId) return all;
    return all.filter((a) => a.session_id === sessionId);
  }

  saveStudentAnswer(answer: StudentAnswer): void {
    const list = this.get<StudentAnswer[]>('student_answers', INITIAL_ANSWERS);
    const idx = list.findIndex(
      (a) => a.id === answer.id || (a.session_id === answer.session_id && a.question_id === answer.question_id)
    );
    const saved: StudentAnswer = {
      ...answer,
      updated_at: new Date().toISOString(),
    };
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...saved };
    } else {
      list.push(saved);
    }
    this.set('student_answers', list);

    const sb = getSupabaseClient();
    if (isSupabaseReady() && sb) {
      this.runBg(
        'saveStudentAnswer',
        sb.from('student_answers').upsert(
          {
            id: toDbUuid(saved.id),
            session_id: toDbUuid(saved.session_id),
            question_id: toDbUuid(saved.question_id),
            selected_option_id: saved.selected_option_id ? toDbUuid(saved.selected_option_id) : null,
            answer_text: saved.answer_text || null,
            answer_payload: saved.answer_payload || {},
            is_flagged: Boolean(saved.is_flagged),
            updated_at: saved.updated_at,
          },
          { onConflict: 'session_id,question_id' }
        )
      );
    }
  }

  // Exam Results
  getExamResults(schoolId?: string | null): ExamResult[] {
    const all = this.get<ExamResult[]>('exam_results', INITIAL_RESULTS);
    if (!schoolId) return all;
    return all.filter((r) => r.school_id === schoolId);
  }

  saveExamResult(result: ExamResult): void {
    const list = this.get<ExamResult[]>('exam_results', INITIAL_RESULTS);
    const idx = list.findIndex((r) => r.session_id === result.session_id || r.id === result.id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...result };
    } else {
      list.push(result);
    }
    this.setLocalCacheOnly('exam_results', list);

    const sb = getSupabaseClient();
    if (isSupabaseReady() && sb) {
      this.runBg(
        'saveExamResult',
        sb.from('exam_results').upsert(
          {
            id: toDbUuid(result.id),
            school_id: toDbUuid(result.school_id),
            session_id: toDbUuid(result.session_id),
            exam_id: toDbUuid(result.exam_id),
            student_id: toDbUuid(result.student_id),
            total_questions: result.total_questions,
            correct_count: result.correct_count,
            wrong_count: result.wrong_count,
            empty_count: result.empty_count,
            final_score: result.final_score,
            is_passed: Boolean(result.is_passed),
            graded_at: result.graded_at || new Date().toISOString(),
          },
          { onConflict: 'session_id' }
        )
      );
    }
  }

  // Audit Logs
  getAuditLogs(schoolId?: string | null): AuditLog[] {
    const all = this.get<AuditLog[]>('audit_logs', INITIAL_LOGS);
    if (!schoolId) return all;
    return all.filter((l) => l.school_id === schoolId || l.school_id === null);
  }

  addAuditLog(log: Omit<AuditLog, 'id' | 'created_at'>): AuditLog {
    const newLog: AuditLog = {
      ...log,
      id: generateUuid(),
      created_at: new Date().toISOString(),
    };
    const list = this.get<AuditLog[]>('audit_logs', INITIAL_LOGS);
    list.unshift(newLog);
    this.set('audit_logs', list);

    const sb = getSupabaseClient();
    if (isSupabaseReady() && sb) {
      this.runBg(
        'addAuditLog',
        sb.from('audit_logs').insert({
          id: newLog.id,
          school_id: newLog.school_id ? toDbUuid(newLog.school_id) : null,
          user_id: toDbUuid(newLog.user_id),
          user_role: newLog.user_role,
          user_email: newLog.user_email,
          action: newLog.action,
          entity_type: newLog.entity_type,
          entity_id: newLog.entity_id || null,
          details: newLog.details || null,
          ip_address: newLog.ip_address || null,
          created_at: newLog.created_at,
        })
      );
    }

    return newLog;
  }

  // Pemeriksaan status koneksi & kesiapan seluruh tabel SQL di Supabase
  async checkSupabaseHealth(): Promise<{
    configured: boolean;
    connected: boolean;
    tablesReady: boolean;
    missingTables: string[];
    superAdminCount?: number;
    error?: string;
  }> {
    await ensureSupabaseConfigured();
    const client = getSupabaseClient();
    if (!isSupabaseReady() || !client) {
      return {
        configured: false,
        connected: false,
        tablesReady: false,
        missingTables: [],
        error: 'Variabel VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY belum diatur.',
      };
    }

    const requiredTables = [
      'schools',
      'profiles',
      'user_roles',
      'academic_years',
      'semesters',
      'classes',
      'students',
      'proctors',
      'subjects',
      'question_banks',
      'questions',
      'question_options',
      'exams',
      'exam_questions',
      'exam_schedules',
      'exam_tokens',
      'exam_participants',
      'exam_sessions',
      'student_answers',
      'exam_results',
      'audit_logs',
      'app_collections',
    ];

    const missingTables: string[] = [];
    let firstError: string | undefined;

    const checks = await Promise.all(
      requiredTables.map(async (tbl) => {
        const res = await client.from(tbl).select('*', { count: 'exact', head: true });
        return { tbl, error: res.error };
      })
    );

    for (const item of checks) {
      if (item.error) {
        missingTables.push(item.tbl);
        if (!firstError) firstError = item.error.message;
      }
    }

    let superAdminCount: number | undefined;
    if (!missingTables.includes('profiles')) {
      const saRes = await client
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'super_admin');
      if (!saRes.error && typeof saRes.count === 'number') {
        superAdminCount = saRes.count;
      }
    }

    const connected = !firstError || missingTables.length < requiredTables.length;
    return {
      configured: true,
      connected,
      tablesReady: missingTables.length === 0,
      missingTables,
      superAdminCount,
      error: firstError,
    };
  }

  // Restore JSON Backup lengkap langsung ke Supabase (tabel relasional + app_collections)
  async restoreAllToSupabase(dataMap: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
    await ensureSupabaseConfigured();
    const client = getSupabaseClient();
    if (!isSupabaseReady() || !client) {
      await pushBatchToServer(dataMap, false);
      return { ok: true };
    }

    try {
      const asArr = <T,>(k: string): T[] => (Array.isArray(dataMap[k]) ? (dataMap[k] as T[]) : []);

      const schools = asArr<School>('edujian_schools');
      if (schools.length > 0) {
        const { error } = await client.from('schools').upsert(schools.map((s) => this.toDbSchool(s)), { onConflict: 'id' });
        if (error) throw error;
      }

      const profiles = asArr<Profile & { role: UserRole; password?: string }>('edujian_profiles');
      if (profiles.length > 0) {
        const { error } = await client.from('profiles').upsert(profiles.map((p) => this.toDbProfile(p)), { onConflict: 'id' });
        if (error) throw error;
      }

      const classes = asArr<ClassRoom>('edujian_classes');
      if (classes.length > 0) {
        const { error } = await client.from('classes').upsert(classes.map((c) => this.toDbClass(c)), { onConflict: 'id' });
        if (error) throw error;
      }

      const students = asArr<Student>('edujian_students');
      if (students.length > 0) {
        const { error } = await client.from('students').upsert(students.map((s) => this.toDbStudent(s)), { onConflict: 'id' });
        if (error) throw error;
      }

      const proctors = asArr<Proctor>('edujian_proctors');
      if (proctors.length > 0) {
        const { error } = await client.from('proctors').upsert(proctors.map((p) => this.toDbProctor(p)), { onConflict: 'id' });
        if (error) throw error;
      }

      const subjects = asArr<Subject>('edujian_subjects');
      if (subjects.length > 0) {
        const { error } = await client.from('subjects').upsert(subjects.map((sub) => this.toDbSubject(sub)), { onConflict: 'id' });
        if (error) throw error;
      }

      const banks = asArr<QuestionBank>('edujian_question_banks');
      if (banks.length > 0) {
        const { error } = await client.from('question_banks').upsert(
          banks.map((b) => ({
            id: toDbUuid(b.id),
            school_id: toDbUuid(b.school_id),
            subject_id: toDbUuid(b.subject_id),
            title: b.title,
            grade_level: b.grade_level,
            description: b.description || null,
            created_by: b.created_by && isUuid(b.created_by) ? toDbUuid(b.created_by) : null,
            total_questions: b.total_questions || 0,
            created_at: b.created_at,
            updated_at: b.updated_at || new Date().toISOString(),
          })),
          { onConflict: 'id' }
        );
        if (error) throw error;
      }

      const questions = asArr<Question>('edujian_questions');
      if (questions.length > 0) {
        const { error } = await client.from('questions').upsert(
          questions.map((q) => ({
            id: toDbUuid(q.id),
            bank_id: toDbUuid(q.bank_id),
            school_id: toDbUuid(q.school_id),
            question_number: q.question_number,
            type: q.type,
            prompt: q.prompt,
            image_url: q.image_url || null,
            score_weight: q.score_weight ?? 1,
            explanation: q.explanation || null,
            metadata: {
              category_labels: q.category_labels || null,
              category_statements: q.category_statements || null,
              complex_scoring: q.complex_scoring || null,
            },
            created_at: q.created_at,
          })),
          { onConflict: 'id' }
        );
        if (error) throw error;

        const optRows: any[] = [];
        questions.forEach((q) => {
          (q.options || []).forEach((opt) => {
            optRows.push({
              id: toDbUuid(opt.id),
              question_id: toDbUuid(q.id),
              option_key: opt.option_key,
              option_text: opt.option_text,
              is_correct: Boolean(opt.is_correct),
            });
          });
        });
        if (optRows.length > 0) {
          await client.from('question_options').upsert(optRows, { onConflict: 'id' });
        }
      }

      const exams = asArr<Exam>('edujian_exams');
      if (exams.length > 0) {
        const { error } = await client.from('exams').upsert(
          exams.map((ex) => ({
            id: toDbUuid(ex.id),
            school_id: toDbUuid(ex.school_id),
            subject_id: toDbUuid(ex.subject_id),
            question_bank_id: toDbUuid(ex.question_bank_id),
            title: ex.title,
            grade_level: ex.grade_level,
            duration_minutes: ex.duration_minutes,
            passing_grade: ex.passing_grade,
            status: ex.status,
            randomize_questions: ex.randomize_questions,
            randomize_options: ex.randomize_options,
            created_by: ex.created_by && isUuid(ex.created_by) ? toDbUuid(ex.created_by) : null,
            created_at: ex.created_at,
          })),
          { onConflict: 'id' }
        );
        if (error) throw error;
      }

      const tokens = asArr<ExamToken>('edujian_tokens');
      if (tokens.length > 0) {
        const { error } = await client.from('exam_tokens').upsert(
          tokens.map((t) => ({
            id: toDbUuid(t.id),
            school_id: toDbUuid(t.school_id),
            exam_id: toDbUuid(t.exam_id),
            token_code: t.token_code,
            valid_until: t.valid_until,
            created_by: t.created_by && isUuid(t.created_by) ? toDbUuid(t.created_by) : null,
            is_active: t.is_active,
          })),
          { onConflict: 'id' }
        );
        if (error) throw error;
      }

      const sessions = asArr<ExamSession>('edujian_sessions');
      if (sessions.length > 0) {
        const { error } = await client.from('exam_sessions').upsert(
          sessions.map((s) => ({
            id: toDbUuid(s.id),
            school_id: toDbUuid(s.school_id),
            exam_id: toDbUuid(s.exam_id),
            student_id: toDbUuid(s.student_id),
            proctor_id: s.proctor_id ? toDbUuid(s.proctor_id) : null,
            status: s.status,
            started_at: s.started_at || null,
            finished_at: s.finished_at || null,
            remaining_seconds: s.remaining_seconds,
            ip_address: s.ip_address || null,
            browser_info: s.browser_info || null,
            finished_by_admin: Boolean(s.finished_by_admin),
            sub_test_name: s.sub_test_name || null,
            answered_count: s.answered_count ?? 0,
            total_questions: s.total_questions ?? 0,
            score: s.score ?? null,
            created_at: s.created_at,
          })),
          { onConflict: 'id' }
        );
        if (error) throw error;
      }

      const answers = asArr<StudentAnswer>('edujian_student_answers');
      if (answers.length > 0) {
        const { error } = await client.from('student_answers').upsert(
          answers.map((a) => ({
            id: toDbUuid(a.id),
            session_id: toDbUuid(a.session_id),
            question_id: toDbUuid(a.question_id),
            selected_option_id: a.selected_option_id ? toDbUuid(a.selected_option_id) : null,
            answer_text: a.answer_text || null,
            answer_payload: a.answer_payload || {},
            is_flagged: Boolean(a.is_flagged),
            updated_at: a.updated_at || new Date().toISOString(),
          })),
          { onConflict: 'session_id,question_id' }
        );
        if (error) throw error;
      }

      const results = asArr<ExamResult>('edujian_exam_results');
      if (results.length > 0) {
        const { error } = await client.from('exam_results').upsert(
          results.map((r) => ({
            id: toDbUuid(r.id),
            school_id: toDbUuid(r.school_id),
            session_id: toDbUuid(r.session_id),
            exam_id: toDbUuid(r.exam_id),
            student_id: toDbUuid(r.student_id),
            total_questions: r.total_questions,
            correct_count: r.correct_count,
            wrong_count: r.wrong_count,
            empty_count: r.empty_count,
            final_score: r.final_score,
            is_passed: Boolean(r.is_passed),
            graded_at: r.graded_at || new Date().toISOString(),
          })),
          { onConflict: 'session_id' }
        );
        if (error) throw error;
      }

      // Sinkronkan app_collections
      await pushBatchToServer(dataMap, false);
      await flushServerSync();
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Gagal memulihkan data ke Supabase.' };
    }
  }
}

export const tenantStore = new MultiTenantStore();

// Subscription Realtime Supabase untuk sinkronisasi otomatis multi-perangkat
export function subscribeToRealtimeUpdates(onDataChanged: (table: string) => void): () => void {
  const client = getSupabaseClient();
  if (!isSupabaseReady() || !client) {
    return () => {};
  }

  const watchedTables = [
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
    'app_collections',
  ];

  let channel: RealtimeChannel = client.channel('sintesa-realtime-sync');
  for (const tbl of watchedTables) {
    channel = channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: tbl },
      () => {
        onDataChanged(tbl);
      }
    );
  }

  channel.subscribe();

  return () => {
    try {
      void client.removeChannel(channel);
    } catch {
      // ignore cleanup errors
    }
  };
}

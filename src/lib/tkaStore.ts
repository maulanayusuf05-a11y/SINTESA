import { deleteSchoolCollectionsFromSupabase, pushKeyToServer } from './serverSync';
import { tenantStore, generateUuid, toDbUuid } from './supabase';
import { safeStorage } from './safeStorage';
import { schoolAdminStore } from './schoolAdminStore';
import { Question, QuestionBank, Exam, Subject } from '../types/database';
import {
  Announcement,
  HelpdeskTicket,
  ProctorComputer,
  TestGroupAllocation,
  DownloadableFile,
  BlankSpotRequest,
  SchoolPermissionRequest,
  ExamTypeItem,
  ExamConfiguration,
  ExamPeriod,
  AiPolicyConfig,
  AiSchoolOverride,
  AiSchoolUsageRecord,
  QuestionCategoryItem,
  CentralQuestionPackage,
  CentralQuestionItem,
  CentralExamPackage,
  CentralExamSchoolPublication,
  CentralExamSchoolRule,
  AcademicCalendarEvent,
  SecurityPolicyConfig,
  SecurityIncidentItem,
  GuideDocumentItem,
  SystemSettingsConfig,
} from '../types/tka';

const INITIAL_PERMISSION_REQUESTS: SchoolPermissionRequest[] = [];

const INITIAL_BLANK_SPOT_REQUESTS: BlankSpotRequest[] = [];

const INITIAL_ANNOUNCEMENTS: Announcement[] = [];

const INITIAL_TICKETS: HelpdeskTicket[] = [];

const INITIAL_PROCTOR_COMPUTERS: ProctorComputer[] = [];

const INITIAL_EXAM_TYPES: ExamTypeItem[] = [];

const INITIAL_EXAM_CONFIGS: ExamConfiguration[] = [];

const INITIAL_EXAM_PERIODS: ExamPeriod[] = [];

export const DOWNLOAD_FILES: DownloadableFile[] = [];

class TkaStore {
  private get<T>(key: string, def: T): T {
    try {
      const data = safeStorage.getItem(`tka_${key}`);
      return data ? JSON.parse(data) : def;
    } catch {
      return def;
    }
  }

  private set<T>(key: string, val: T, schoolId?: string): void {
    try {
      const fullKey = `tka_${key}`;
      safeStorage.setItem(fullKey, JSON.stringify(val));
      void pushKeyToServer(fullKey, val, schoolId ? { schoolId } : undefined);
    } catch (e) {
      console.error(e);
    }
  }

  // Announcements
  getAnnouncements(): Announcement[] {
    return this.get<Announcement[]>('announcements', INITIAL_ANNOUNCEMENTS);
  }

  addAnnouncement(ann: Omit<Announcement, 'id'>): Announcement {
    const list = this.getAnnouncements();
    const newAnn: Announcement = {
      ...ann,
      id: 'ann-' + Math.random().toString(36).substring(2, 9),
    };
    list.unshift(newAnn);
    this.set('announcements', list);
    return newAnn;
  }

  updateAnnouncement(id: string, updates: Partial<Announcement>): void {
    const list = this.getAnnouncements();
    const idx = list.findIndex((a) => a.id === id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...updates };
      this.set('announcements', list);
    }
  }

  deleteAnnouncement(id: string): void {
    const list = this.getAnnouncements();
    const filtered = list.filter((a) => a.id !== id);
    this.set('announcements', filtered);
  }

  // Tickets
  getTickets(schoolId?: string | null): HelpdeskTicket[] {
    const all = this.get<HelpdeskTicket[]>('tickets', INITIAL_TICKETS);
    if (!schoolId) return all;
    return all.filter((t) => t.school_id === schoolId);
  }

  addTicket(ticket: Omit<HelpdeskTicket, 'id' | 'created_at' | 'updated_at'>): HelpdeskTicket {
    const all = this.getTickets();
    const newTicket: HelpdeskTicket = {
      ...ticket,
      id: `TKT-2026-${String(all.length + 1).padStart(3, '0')}`,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    all.unshift(newTicket);
    this.set('tickets', all, newTicket.school_id);
    return newTicket;
  }

  updateTicket(id: string, updates: Partial<HelpdeskTicket>): void {
    const all = this.getTickets();
    const idx = all.findIndex((t) => t.id === id);
    if (idx >= 0) {
      all[idx] = { ...all[idx], ...updates, updated_at: new Date().toISOString() };
      this.set('tickets', all, all[idx].school_id);
    }
  }

  // Proctor Computers
  getProctorComputers(schoolId?: string | null): ProctorComputer[] {
    const all = this.get<ProctorComputer[]>('proctor_computers', INITIAL_PROCTOR_COMPUTERS);
    if (!schoolId) return all;
    return all.filter((p) => p.school_id === schoolId);
  }

  addProctorComputer(pc: Omit<ProctorComputer, 'id'>): ProctorComputer {
    const all = this.getProctorComputers();
    const newPc: ProctorComputer = {
      ...pc,
      id: 'pc-' + Math.random().toString(36).substring(2, 9),
    };
    all.push(newPc);
    this.set('proctor_computers', all, newPc.school_id);
    return newPc;
  }

  // Active Token & Session
  getActiveToken(): { code: string; testCode: string; validUntil: string; releasedAt: string } {
    return this.get('active_token', {
      code: '',
      testCode: '',
      validUntil: '-',
      releasedAt: '-',
    });
  }

  releaseNewToken(testCode = 'TKA-AKTIF'): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const tokenData = {
      code,
      testCode,
      validUntil: '15:30 WIB',
      releasedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB',
    };
    this.set('active_token', tokenData);
    return code;
  }

  // Blank Spot Requests
  getBlankSpotRequests(schoolId?: string | null): BlankSpotRequest[] {
    const all = this.get<BlankSpotRequest[]>('blank_spot_requests', INITIAL_BLANK_SPOT_REQUESTS);
    if (!schoolId) return all;
    return all.filter((r) => r.school_id === schoolId);
  }

  addBlankSpotRequest(req: Omit<BlankSpotRequest, 'id' | 'submitted_at' | 'status'>): BlankSpotRequest {
    const all = this.getBlankSpotRequests();
    const newReq: BlankSpotRequest = {
      ...req,
      id: 'req-bs-' + Math.random().toString(36).substring(2, 9),
      status: 'pending',
      submitted_at: new Date().toISOString(),
    };
    all.unshift(newReq);
    this.set('blank_spot_requests', all, newReq.school_id);
    return newReq;
  }

  updateBlankSpotRequest(id: string, status: 'approved' | 'rejected', rejection_reason?: string): void {
    const all = this.getBlankSpotRequests();
    const idx = all.findIndex((r) => r.id === id);
    if (idx >= 0) {
      all[idx] = {
        ...all[idx],
        status,
        rejection_reason: status === 'rejected' ? rejection_reason : undefined,
        reviewed_at: new Date().toISOString(),
      };
      this.set('blank_spot_requests', all, all[idx].school_id);
    }
  }

  // School Permission Requests (Sekolah yang Meminta Izin)
  getPermissionRequests(schoolId?: string | null): SchoolPermissionRequest[] {
    const all = this.get<SchoolPermissionRequest[]>('permission_requests', INITIAL_PERMISSION_REQUESTS);
    if (!schoolId) return all;
    return all.filter((r) => r.school_id === schoolId);
  }

  addPermissionRequest(req: Omit<SchoolPermissionRequest, 'id' | 'submitted_at' | 'status'>): SchoolPermissionRequest {
    const all = this.getPermissionRequests();
    const newReq: SchoolPermissionRequest = {
      ...req,
      id: `IZIN-2026-${String(all.length + 1).padStart(3, '0')}`,
      status: 'pending',
      submitted_at: new Date().toISOString(),
    };
    all.unshift(newReq);
    this.set('permission_requests', all, newReq.school_id);
    return newReq;
  }

  updatePermissionRequest(id: string, status: 'approved' | 'rejected', rejection_note?: string): void {
    const all = this.getPermissionRequests();
    const idx = all.findIndex((r) => r.id === id);
    if (idx >= 0) {
      all[idx] = {
        ...all[idx],
        status,
        rejection_note: status === 'rejected' ? rejection_note : undefined,
        reviewed_at: new Date().toISOString(),
      };
      this.set('permission_requests', all, all[idx].school_id);
    }
  }

  // Manajemen Ujian: Jenis Ujian
  getExamTypes(): ExamTypeItem[] {
    return this.get<ExamTypeItem[]>('exam_types', INITIAL_EXAM_TYPES);
  }

  addExamType(item: Omit<ExamTypeItem, 'id' | 'created_at'>): ExamTypeItem {
    const all = this.getExamTypes();
    const created: ExamTypeItem = {
      ...item,
      id: 'etype-' + Math.random().toString(36).substring(2, 9),
      created_at: new Date().toISOString(),
    };
    all.unshift(created);
    this.set('exam_types', all);
    return created;
  }

  updateExamType(id: string, updates: Partial<ExamTypeItem>): void {
    const all = this.getExamTypes();
    const idx = all.findIndex((t) => t.id === id);
    if (idx >= 0) {
      all[idx] = { ...all[idx], ...updates };
      this.set('exam_types', all);
    }
  }

  deleteExamType(id: string): void {
    const all = this.getExamTypes().filter((t) => t.id !== id);
    this.set('exam_types', all);
  }

  // Manajemen Ujian: Konfigurasi Ujian
  getExamConfigs(): ExamConfiguration[] {
    return this.get<ExamConfiguration[]>('exam_configs', INITIAL_EXAM_CONFIGS);
  }

  addExamConfig(item: Omit<ExamConfiguration, 'id' | 'updated_at'>): ExamConfiguration {
    const all = this.getExamConfigs();
    const created: ExamConfiguration = {
      ...item,
      id: 'ecfg-' + Math.random().toString(36).substring(2, 9),
      updated_at: new Date().toISOString(),
    };
    all.unshift(created);
    this.set('exam_configs', all);
    return created;
  }

  updateExamConfig(id: string, updates: Partial<ExamConfiguration>): void {
    const all = this.getExamConfigs();
    const idx = all.findIndex((c) => c.id === id);
    if (idx >= 0) {
      all[idx] = { ...all[idx], ...updates, updated_at: new Date().toISOString() };
      this.set('exam_configs', all);
    }
  }

  deleteExamConfig(id: string): void {
    const all = this.getExamConfigs().filter((c) => c.id !== id);
    this.set('exam_configs', all);
  }

  // Manajemen Ujian: Periode Ujian
  getExamPeriods(): ExamPeriod[] {
    return this.get<ExamPeriod[]>('exam_periods', INITIAL_EXAM_PERIODS);
  }

  addExamPeriod(item: Omit<ExamPeriod, 'id' | 'created_at'>): ExamPeriod {
    const all = this.getExamPeriods();
    const created: ExamPeriod = {
      ...item,
      id: 'eper-' + Math.random().toString(36).substring(2, 9),
      created_at: new Date().toISOString(),
    };
    all.unshift(created);
    this.set('exam_periods', all);
    return created;
  }

  updateExamPeriod(id: string, updates: Partial<ExamPeriod>): void {
    const all = this.getExamPeriods();
    const idx = all.findIndex((p) => p.id === id);
    if (idx >= 0) {
      all[idx] = { ...all[idx], ...updates };
      this.set('exam_periods', all);
    }
  }

  deleteExamPeriod(id: string): void {
    const all = this.getExamPeriods().filter((p) => p.id !== id);
    this.set('exam_periods', all);
  }

  // =========================================================================
  // KONTROL LAYANAN AI & KUOTA HARIAN SEKOLAH
  // =========================================================================
  private getTodayDateKey(): string {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  getAiPolicy(): AiPolicyConfig {
    const def: AiPolicyConfig = {
      globalEnabled: true,
      allowGenerateQuestions: true,
      allowDocumentImport: true,
      dailyQuotaPerSchool: 20,
      preferredProvider: 'auto',
      autoFallback: true,
      schoolOverrides: {},
      updatedAt: new Date().toISOString(),
    };
    const stored = this.get<Partial<AiPolicyConfig>>('ai_policy', def);
    return {
      ...def,
      ...stored,
      preferredProvider: stored.preferredProvider || 'auto',
      autoFallback: stored.autoFallback ?? true,
      schoolOverrides: stored.schoolOverrides || {},
    };
  }

  saveAiPolicy(updates: Partial<AiPolicyConfig>): AiPolicyConfig {
    const current = this.getAiPolicy();
    const next: AiPolicyConfig = {
      ...current,
      ...updates,
      dailyQuotaPerSchool:
        typeof updates.dailyQuotaPerSchool === 'number'
          ? Math.max(0, Math.floor(updates.dailyQuotaPerSchool))
          : current.dailyQuotaPerSchool,
      schoolOverrides: updates.schoolOverrides ?? current.schoolOverrides,
      updatedAt: new Date().toISOString(),
    };
    this.set('ai_policy', next);
    return next;
  }

  setSchoolAiOverride(schoolId: string, override: Partial<AiSchoolOverride>): AiPolicyConfig {
    const current = this.getAiPolicy();
    const prev = current.schoolOverrides[schoolId] || { enabled: true };
    const nextOverride: AiSchoolOverride = {
      enabled: override.enabled ?? prev.enabled,
      customDailyQuota:
        override.customDailyQuota !== undefined ? override.customDailyQuota : prev.customDailyQuota,
    };
    return this.saveAiPolicy({
      schoolOverrides: {
        ...current.schoolOverrides,
        [schoolId]: nextOverride,
      },
    });
  }

  resetSchoolAiOverride(schoolId: string): AiPolicyConfig {
    const current = this.getAiPolicy();
    const nextOverrides = { ...current.schoolOverrides };
    delete nextOverrides[schoolId];
    return this.saveAiPolicy({ schoolOverrides: nextOverrides });
  }

  getAllSchoolsAiUsageToday(): Record<string, AiSchoolUsageRecord> {
    const today = this.getTodayDateKey();
    const raw = this.get<Record<string, AiSchoolUsageRecord>>('ai_usage_daily', {});
    const filtered: Record<string, AiSchoolUsageRecord> = {};
    for (const [sid, rec] of Object.entries(raw)) {
      if (rec && rec.date === today) {
        filtered[sid] = rec;
      }
    }
    return filtered;
  }

  getSchoolAiUsageToday(schoolId: string): number {
    const today = this.getTodayDateKey();
    const raw = this.get<Record<string, AiSchoolUsageRecord>>('ai_usage_daily', {});
    const rec = raw[schoolId];
    return rec && rec.date === today ? rec.count : 0;
  }

  recordSchoolAiUsage(schoolId: string): number {
    const today = this.getTodayDateKey();
    const raw = this.get<Record<string, AiSchoolUsageRecord>>('ai_usage_daily', {});
    const cleaned: Record<string, AiSchoolUsageRecord> = {};
    for (const [sid, rec] of Object.entries(raw)) {
      if (rec && rec.date === today) {
        cleaned[sid] = rec;
      }
    }
    const prevCount = cleaned[schoolId]?.count || 0;
    const nextCount = prevCount + 1;
    cleaned[schoolId] = {
      date: today,
      count: nextCount,
      lastUsedAt: new Date().toISOString(),
    };
    this.set('ai_usage_daily', cleaned, schoolId);
    return nextCount;
  }

  resetSchoolAiUsageToday(schoolId: string): void {
    const today = this.getTodayDateKey();
    const raw = this.get<Record<string, AiSchoolUsageRecord>>('ai_usage_daily', {});
    const cleaned: Record<string, AiSchoolUsageRecord> = {};
    for (const [sid, rec] of Object.entries(raw)) {
      if (rec && rec.date === today && sid !== schoolId) {
        cleaned[sid] = rec;
      }
    }
    this.set('ai_usage_daily', cleaned, schoolId);
  }

  canSchoolUseAi(
    schoolId: string,
    feature: 'generate' | 'import'
  ): {
    allowed: boolean;
    reason?: string;
    usedToday: number;
    limit: number;
    remaining: number | null;
  } {
    const policy = this.getAiPolicy();
    const override = policy.schoolOverrides[schoolId];
    const usedToday = this.getSchoolAiUsageToday(schoolId);
    const limit =
      override && typeof override.customDailyQuota === 'number'
        ? Math.max(0, override.customDailyQuota)
        : policy.dailyQuotaPerSchool;
    const remaining = limit === 0 ? null : Math.max(0, limit - usedToday);

    if (!policy.globalEnabled) {
      return {
        allowed: false,
        reason: 'Layanan AI dinonaktifkan secara global oleh Superadmin Pusat.',
        usedToday,
        limit,
        remaining,
      };
    }

    if (feature === 'generate' && !policy.allowGenerateQuestions) {
      return {
        allowed: false,
        reason: 'Fitur "Buat Soal dengan AI" sedang dinonaktifkan oleh Superadmin Pusat.',
        usedToday,
        limit,
        remaining,
      };
    }

    if (feature === 'import' && !policy.allowDocumentImport) {
      return {
        allowed: false,
        reason: 'Fitur "Import PDF / Word dengan AI" sedang dinonaktifkan oleh Superadmin Pusat.',
        usedToday,
        limit,
        remaining,
      };
    }

    if (override && override.enabled === false) {
      return {
        allowed: false,
        reason: 'Akses AI untuk sekolah Anda sedang dinonaktifkan oleh Superadmin Pusat.',
        usedToday,
        limit,
        remaining,
      };
    }

    if (limit > 0 && usedToday >= limit) {
      return {
        allowed: false,
        reason: `Kuota penggunaan AI harian sekolah (${limit}x/hari) telah habis. Coba lagi besok atau hubungi Superadmin Pusat.`,
        usedToday,
        limit,
        remaining: 0,
      };
    }

    return {
      allowed: true,
      usedToday,
      limit,
      remaining,
    };
  }

  cleanupSchoolData(schoolId: string): void {
    this.set(
      'tickets',
      this.getTickets().filter((t) => t.school_id !== schoolId),
      schoolId
    );
    this.set(
      'proctor_computers',
      this.getProctorComputers().filter((p) => p.school_id !== schoolId),
      schoolId
    );
    this.set(
      'blank_spot_requests',
      this.getBlankSpotRequests().filter((r) => r.school_id !== schoolId),
      schoolId
    );
    this.set(
      'permission_requests',
      this.getPermissionRequests().filter((r) => r.school_id !== schoolId),
      schoolId
    );
    this.resetSchoolAiOverride(schoolId);
    this.resetSchoolAiUsageToday(schoolId);
    void deleteSchoolCollectionsFromSupabase(schoolId);
  }

  // =========================================================================
  // BANK SOAL PUSAT: PAKET SOAL, KATEGORI SOAL & KUMPULAN SOAL
  // =========================================================================
  getCentralQuestionPackages(): CentralQuestionPackage[] {
    return this.get<CentralQuestionPackage[]>('central_question_packages', []);
  }

  saveCentralQuestionPackage(pkg: CentralQuestionPackage): CentralQuestionPackage[] {
    const list = this.getCentralQuestionPackages();
    const idx = list.findIndex((p) => p.id === pkg.id);
    const updated: CentralQuestionPackage = {
      ...pkg,
      updated_at: new Date().toISOString(),
    };
    if (idx >= 0) list[idx] = updated;
    else list.unshift(updated);
    this.set('central_question_packages', list);
    return list;
  }

  deleteCentralQuestionPackage(packageId: string): {
    packages: CentralQuestionPackage[];
    questions: CentralQuestionItem[];
  } {
    const packages = this.getCentralQuestionPackages().filter((p) => p.id !== packageId);
    this.set('central_question_packages', packages);
    const questions = this.getCentralQuestions().filter((q) => q.package_id !== packageId);
    this.set('central_questions', questions);
    return { packages, questions };
  }

  getQuestionCategories(): QuestionCategoryItem[] {
    const def: QuestionCategoryItem[] = [
      {
        id: 'cat-lit',
        code: 'LIT-UMUM',
        name: 'Literasi Membaca',
        default_type: 'pg_tunggal',
        description: 'Pemahaman teks informasi dan sastra tingkat SD/MI.',
        is_active: true,
        created_at: '2026-01-10T00:00:00.000Z',
      },
      {
        id: 'cat-num',
        code: 'NUM-UMUM',
        name: 'Numerasi & Penalaran',
        default_type: 'pg_kompleks',
        description: 'Aplikasi konsep bilangan, geometri, dan data.',
        is_active: true,
        created_at: '2026-01-10T00:00:00.000Z',
      },
      {
        id: 'cat-kat',
        code: 'EVAL-KAT',
        name: 'Evaluasi Pernyataan',
        default_type: 'pg_kategori',
        description: 'Penilaian kesesuaian beberapa pernyataan dalam satu matriks.',
        is_active: true,
        created_at: '2026-01-10T00:00:00.000Z',
      },
      {
        id: 'cat-sk',
        code: 'SK-P5',
        name: 'Survei Karakter (Profil Pelajar Pancasila)',
        default_type: 'survei_karakter',
        description: 'Pengukuran sikap, nilai moral, gotong royong, kemandirian, dan karakter peserta didik standar ANBK.',
        is_active: true,
        created_at: '2026-01-10T00:00:00.000Z',
      },
      {
        id: 'cat-slb',
        code: 'SLB-IKLIM',
        name: 'Survei Lingkungan Belajar (Sulingjar)',
        default_type: 'survei_lingkungan_belajar',
        description: 'Evaluasi iklim keamanan, kebinekaan, kenyamanan belajar, dan kualitas pembelajaran sekolah.',
        is_active: true,
        created_at: '2026-01-10T00:00:00.000Z',
      },
    ];
    return this.get<QuestionCategoryItem[]>('question_categories', def);
  }

  saveQuestionCategory(item: QuestionCategoryItem): QuestionCategoryItem[] {
    const list = this.getQuestionCategories();
    const idx = list.findIndex((c) => c.id === item.id);
    if (idx >= 0) list[idx] = item;
    else list.unshift(item);
    this.set('question_categories', list);
    return list;
  }

  deleteQuestionCategory(id: string): QuestionCategoryItem[] {
    const filtered = this.getQuestionCategories().filter((c) => c.id !== id);
    this.set('question_categories', filtered);
    return filtered;
  }

  getCentralQuestions(packageId?: string): CentralQuestionItem[] {
    const all = this.get<CentralQuestionItem[]>('central_questions', []);
    if (!packageId) return all;
    return all.filter((q) => q.package_id === packageId);
  }

  saveCentralQuestion(item: CentralQuestionItem): CentralQuestionItem[] {
    const list = this.getCentralQuestions();
    const idx = list.findIndex((q) => q.id === item.id);
    if (idx >= 0) list[idx] = item;
    else list.unshift(item);
    this.set('central_questions', list);
    return list;
  }

  saveCentralQuestionsBatch(items: CentralQuestionItem[]): CentralQuestionItem[] {
    const list = this.getCentralQuestions();
    const byId = new Map<string, CentralQuestionItem>(list.map((q) => [q.id, q]));
    items.forEach((item) => byId.set(item.id, item));
    const merged = Array.from(byId.values());
    this.set('central_questions', merged);
    return merged;
  }

  deleteCentralQuestion(id: string): CentralQuestionItem[] {
    const filtered = this.getCentralQuestions().filter((q) => q.id !== id);
    this.set('central_questions', filtered);
    return filtered;
  }

  // =========================================================================
  // PAKET UJIAN PUSAT & DISTRIBUSI KE SEKOLAH
  // =========================================================================
  getCentralExams(): CentralExamPackage[] {
    return this.get<CentralExamPackage[]>('central_exams', []);
  }

  saveCentralExam(pkg: CentralExamPackage): CentralExamPackage[] {
    const list = this.getCentralExams();
    const idx = list.findIndex((e) => e.id === pkg.id);
    const updated: CentralExamPackage = {
      ...pkg,
      updated_at: new Date().toISOString(),
    };
    if (idx >= 0) list[idx] = updated;
    else list.unshift(updated);
    this.set('central_exams', list);
    return list;
  }

  deleteCentralExam(id: string): CentralExamPackage[] {
    const filtered = this.getCentralExams().filter((e) => e.id !== id);
    this.set('central_exams', filtered);
    return filtered;
  }

  getCentralExamRules(): Record<string, CentralExamSchoolRule> {
    return this.get<Record<string, CentralExamSchoolRule>>('central_exam_rules', {});
  }

  getExamRuleByExamId(examId?: string | null): CentralExamSchoolRule | null {
    if (!examId) return null;
    const map = this.getCentralExamRules();
    return map[examId] || null;
  }

  saveCentralExamRule(rule: CentralExamSchoolRule): void {
    const map = this.getCentralExamRules();
    map[rule.exam_id] = rule;
    this.set('central_exam_rules', map);
  }

  publishCentralExamToSchools(params: {
    centralExamId: string;
    schoolIds: string[];
    publishedByUserId?: string;
    publishedByEmail?: string;
  }): { ok: boolean; error?: string; publishedCount: number; updatedExam?: CentralExamPackage } {
    const centralExam = this.getCentralExams().find((e) => e.id === params.centralExamId);
    if (!centralExam) {
      return { ok: false, error: 'Paket ujian pusat tidak ditemukan.', publishedCount: 0 };
    }

    const qPackage = this.getCentralQuestionPackages().find(
      (p) => p.id === centralExam.question_package_id
    );
    const sourceQuestions = this.getCentralQuestions(centralExam.question_package_id);
    if (sourceQuestions.length === 0) {
      return {
        ok: false,
        error: 'Paket soal masih kosong. Tambahkan minimal 1 butir soal sebelum menerbitkan ke sekolah.',
        publishedCount: 0,
      };
    }

    const now = new Date().toISOString();
    const existingPubs = [...(centralExam.published_schools || [])];
    const pubBySchool = new Map<string, CentralExamSchoolPublication>(
      existingPubs.map((p) => [p.school_id, p])
    );

    let publishedCount = 0;

    for (const schoolId of params.schoolIds) {
      const school = tenantStore.getSchoolById(schoolId);
      if (!school) continue;

      // 1. Pastikan Mata Pelajaran tersedia di sekolah target
      const schoolSubjects = tenantStore.getSubjects(schoolId);
      let targetSubject: Subject | undefined = schoolSubjects.find(
        (s) =>
          s.code.toUpperCase() === centralExam.subject_code.toUpperCase() ||
          s.name.toLowerCase() === centralExam.subject_name.toLowerCase()
      );
      if (!targetSubject) {
        targetSubject = {
          id: generateUuid(),
          school_id: schoolId,
          code: centralExam.subject_code || 'UMUM',
          name: centralExam.subject_name || 'Umum',
          grade_level: centralExam.grade_level || 6,
          created_at: now,
        };
        tenantStore.addSubject(targetSubject);
      }

      const prevPub = pubBySchool.get(schoolId);
      const existingSchoolBank = prevPub
        ? tenantStore.getQuestionBanks(schoolId).find((b) => b.id === prevPub.bank_id)
        : undefined;
      const bankId = existingSchoolBank?.id || generateUuid();

      // 2. Buat / perbarui Bank Soal di sekolah target
      const bankRecord: QuestionBank = {
        id: bankId,
        school_id: schoolId,
        subject_id: targetSubject.id,
        subject_name: targetSubject.name,
        title: qPackage?.title || centralExam.question_package_title || centralExam.title,
        grade_level: centralExam.grade_level,
        description: `[Paket Pusat] ${qPackage?.description || centralExam.exam_type_name || 'Asesmen Pusat SINTESA'}`,
        created_by: params.publishedByUserId || '',
        total_questions: sourceQuestions.length,
        created_at: existingSchoolBank?.created_at || now,
        updated_at: now,
      };
      tenantStore.saveQuestionBank(bankRecord);

      // 3. Salin seluruh butir soal paket pusat ke Bank Soal sekolah target
      if (existingSchoolBank) {
        const oldQuestions = tenantStore.getQuestions(bankId, schoolId);
        oldQuestions.forEach((oldQ) => tenantStore.deleteQuestion(oldQ.id));
      }

      const convertedQuestions: Question[] = sourceQuestions.map((sq, idx) => {
        const newQId = generateUuid();
        return {
          id: newQId,
          bank_id: bankId,
          school_id: schoolId,
          question_number: idx + 1,
          type: sq.type,
          prompt: sq.prompt,
          score_weight:
            sq.type === 'pg_tunggal' ||
            sq.type === 'survei_karakter' ||
            sq.type === 'survei_lingkungan_belajar'
              ? 1
              : 2,
          explanation: sq.explanation,
          options:
            sq.type === 'pg_kategori'
              ? []
              : (sq.options || []).map((o) => ({
                  id: generateUuid(),
                  question_id: newQId,
                  option_key: o.key,
                  option_text: o.text,
                  is_correct: Boolean(o.is_correct),
                })),
          category_labels: sq.type === 'pg_kategori' ? sq.category_labels : undefined,
          category_statements:
            sq.type === 'pg_kategori'
              ? (sq.category_statements || []).map((st) => ({
                  id: st.id || generateUuid(),
                  text: st.text,
                  correct_category: st.correct_category,
                }))
              : undefined,
          complex_scoring: sq.type === 'pg_kompleks' ? 'partial' : undefined,
          created_at: now,
          updated_at: now,
        };
      });
      tenantStore.saveQuestionsBatch(bankId, convertedQuestions);

      // 4. Buat / perbarui Paket Ujian (Exam) di sekolah target
      //    Hormati durasi & status yang mungkin sudah disesuaikan Admin Sekolah sebelumnya
      const existingSchoolExam = prevPub
        ? tenantStore.getExams(schoolId).find((ex) => ex.id === prevPub.exam_id)
        : undefined;
      const examId = existingSchoolExam?.id || generateUuid();

      const examRecord: Exam = {
        id: examId,
        school_id: schoolId,
        subject_id: targetSubject.id,
        subject_name: targetSubject.name,
        question_bank_id: bankId,
        title: centralExam.title,
        grade_level: centralExam.grade_level,
        duration_minutes: existingSchoolExam
          ? existingSchoolExam.duration_minutes
          : centralExam.duration_minutes,
        passing_grade: centralExam.passing_grade,
        status: existingSchoolExam ? existingSchoolExam.status : 'ongoing',
        randomize_questions: centralExam.randomize_questions,
        randomize_options: centralExam.randomize_options,
        created_by: params.publishedByUserId || '',
        created_at: existingSchoolExam?.created_at || now,
      };
      tenantStore.saveExam(examRecord);

      // 5. Buat Jadwal Ujian awal di sekolah (hanya jika sekolah belum membuat jadwal khusus untuk exam ini)
      const existingSchedules = schoolAdminStore
        .getExamSchedules(schoolId)
        .filter((sc) => sc.exam_id === examId);
      if (existingSchedules.length === 0) {
        schoolAdminStore.saveExamSchedule({
          school_id: schoolId,
          exam_id: examId,
          exam_title: examRecord.title,
          subject_name: targetSubject.name,
          grade_level: centralExam.grade_level,
          exam_date: centralExam.start_date || now.slice(0, 10),
          start_time: centralExam.start_time || '07:30',
          end_time: centralExam.end_time || '09:30',
          class_ids: [],
          notes: `Paket Ujian Pusat${centralExam.exam_type_name ? ` (${centralExam.exam_type_name})` : ''} — Jadwal & durasi dapat disesuaikan oleh Admin Sekolah.`,
          is_active: true,
        });
      }

      // 6. Simpan aturan pusat per examId (strict_fullscreen, show_result_to_student, require_token)
      this.saveCentralExamRule({
        exam_id: examId,
        central_exam_id: centralExam.id,
        central_package_id: centralExam.question_package_id,
        school_id: schoolId,
        exam_type_name: centralExam.exam_type_name,
        show_result_to_student: centralExam.show_result_to_student,
        strict_fullscreen: centralExam.strict_fullscreen,
        max_violations: centralExam.max_violations,
        require_token: centralExam.require_token,
        published_at: now,
      });

      pubBySchool.set(schoolId, {
        school_id: schoolId,
        school_name: school.name,
        npsn: school.npsn,
        bank_id: bankId,
        exam_id: examId,
        question_count: convertedQuestions.length,
        published_at: now,
      });
      publishedCount += 1;
    }

    const updatedExam: CentralExamPackage = {
      ...centralExam,
      status: 'published',
      published_schools: Array.from(pubBySchool.values()),
      updated_at: now,
    };
    this.saveCentralExam(updatedExam);

    tenantStore.addAuditLog({
      school_id: null,
      user_id: params.publishedByUserId || toDbUuid('system'),
      user_role: 'super_admin',
      user_email: params.publishedByEmail || 'system@sintesa',
      action: 'PUBLISH_CENTRAL_EXAM',
      entity_type: 'CENTRAL_EXAM',
      entity_id: centralExam.id,
      details: {
        title: centralExam.title,
        published_schools_count: publishedCount,
        question_count: sourceQuestions.length,
      },
    });

    return { ok: true, publishedCount, updatedExam };
  }

  // =========================================================================
  // KALENDER AKADEMIK UJIAN
  // =========================================================================
  getAcademicCalendarEvents(): AcademicCalendarEvent[] {
    return this.get<AcademicCalendarEvent[]>('academic_calendar_events', []);
  }

  saveAcademicCalendarEvent(evt: AcademicCalendarEvent): AcademicCalendarEvent[] {
    const list = this.getAcademicCalendarEvents();
    const idx = list.findIndex((e) => e.id === evt.id);
    if (idx >= 0) list[idx] = evt;
    else list.unshift(evt);
    this.set('academic_calendar_events', list);
    return list;
  }

  deleteAcademicCalendarEvent(id: string): AcademicCalendarEvent[] {
    const filtered = this.getAcademicCalendarEvents().filter((e) => e.id !== id);
    this.set('academic_calendar_events', filtered);
    return filtered;
  }

  // =========================================================================
  // KEAMANAN SISTEM: KEBIJAKAN & RIWAYAT INSIDEN
  // =========================================================================
  getSecurityPolicy(): SecurityPolicyConfig {
    const def: SecurityPolicyConfig = {
      enforceFullscreen: true,
      maxTabViolations: 3,
      singleSessionPerStudent: true,
      tokenRotationMinutes: 15,
      minPasswordLength: 6,
      autoSuspendOnRepeatedViolation: false,
      auditRetentionDays: 365,
      updatedAt: new Date().toISOString(),
    };
    return { ...def, ...this.get<Partial<SecurityPolicyConfig>>('security_policy', def) };
  }

  saveSecurityPolicy(updates: Partial<SecurityPolicyConfig>): SecurityPolicyConfig {
    const next: SecurityPolicyConfig = {
      ...this.getSecurityPolicy(),
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this.set('security_policy', next);
    return next;
  }

  getSecurityIncidents(): SecurityIncidentItem[] {
    return this.get<SecurityIncidentItem[]>('security_incidents', []);
  }

  saveSecurityIncident(item: SecurityIncidentItem): SecurityIncidentItem[] {
    const list = this.getSecurityIncidents();
    const idx = list.findIndex((i) => i.id === item.id);
    if (idx >= 0) list[idx] = item;
    else list.unshift(item);
    this.set('security_incidents', list);
    return list;
  }

  // =========================================================================
  // INFORMASI & PANDUAN
  // =========================================================================
  getGuideDocuments(): GuideDocumentItem[] {
    const def: GuideDocumentItem[] = [
      {
        id: 'guide-proktor-1',
        title: 'Prosedur Rilis Token & Aktivasi Sesi Ujian Ruang Lab',
        audience: 'Proktor',
        category: 'Teknis Proktor',
        summary: 'Langkah sinkronisasi peserta, pembacaan token yang dirilis Admin Sekolah, dan reset login peserta terkendala.',
        steps: [
          'Pastikan seluruh komputer klien terhubung ke jaringan dan membuka browser ujian.',
          'Ambil kode token 6 digit terbaru yang dirilis Admin Sekolah pada menu Status Tes Proktor.',
          'Gunakan tombol Reset Login apabila peserta mengalami putus koneksi atau ganti perangkat.',
        ],
        updated_at: '2026-01-15T00:00:00.000Z',
      },
      {
        id: 'guide-admin-2',
        title: 'Penyusunan Bank Soal (PG Tunggal, PG Kompleks, PG Kategori) & AI',
        audience: 'Admin Sekolah',
        category: 'Panduan Soal & AI',
        summary: 'Panduan menyusun soal manual, impor dokumen PDF/Word, serta pemanfaatan generator AI.',
        steps: [
          'Buka menu Bank Soal Sekolah lalu pilih atau buat paket bank soal sesuai mata pelajaran.',
          'Pilih tipe butir soal: PG Tunggal, PG Kompleks (banyak pilihan benar), atau PG Kategori (tabel pernyataan).',
          'Gunakan fitur Buat Soal AI atau Import Dokumen selama kuota harian sekolah tersedia.',
        ],
        updated_at: '2026-01-15T00:00:00.000Z',
      },
    ];
    return this.get<GuideDocumentItem[]>('guide_documents', def);
  }

  saveGuideDocument(doc: GuideDocumentItem): GuideDocumentItem[] {
    const list = this.getGuideDocuments();
    const idx = list.findIndex((d) => d.id === doc.id);
    if (idx >= 0) list[idx] = doc;
    else list.unshift(doc);
    this.set('guide_documents', list);
    return list;
  }

  deleteGuideDocument(id: string): GuideDocumentItem[] {
    const filtered = this.getGuideDocuments().filter((d) => d.id !== id);
    this.set('guide_documents', filtered);
    return filtered;
  }

  // =========================================================================
  // PENGATURAN SISTEM
  // =========================================================================
  getSystemSettings(): SystemSettingsConfig {
    const def: SystemSettingsConfig = {
      identity: {
        appName: 'SINTESA PUSAT',
        appSubtitle: 'Sistem Informasi Tes dan Asesmen',
        institutionName: 'Pusat Asesmen Pendidikan',
        supportEmail: 'posko@sintesa.edujian.id',
        supportPhone: '1500-005',
        academicYear: '2025/2026',
        footerText: 'SINTESA · Platform Asesmen Digital Multi-Tenant',
      },
      general: {
        timezone: 'WIB',
        defaultExamDuration: 90,
        defaultPassingGrade: 75,
        allowSchoolSelfRegistration: true,
        maintenanceMode: false,
      },
      storage: {
        autoBackupEnabled: true,
        backupFrequency: 'daily',
        retentionDays: 90,
        lastBackupAt: null,
      },
      notifications: {
        emailNotifications: true,
        newSchoolRegistrationAlert: true,
        openTicketAlert: true,
        securityIncidentAlert: true,
        aiQuotaWarningPct: 85,
      },
      updatedAt: new Date().toISOString(),
    };
    const stored = this.get<Partial<SystemSettingsConfig>>('system_settings', def);
    return {
      identity: { ...def.identity, ...(stored.identity || {}) },
      general: { ...def.general, ...(stored.general || {}) },
      storage: { ...def.storage, ...(stored.storage || {}) },
      notifications: { ...def.notifications, ...(stored.notifications || {}) },
      updatedAt: stored.updatedAt || def.updatedAt,
    };
  }

  saveSystemSettings(updates: Partial<SystemSettingsConfig>): SystemSettingsConfig {
    const current = this.getSystemSettings();
    const next: SystemSettingsConfig = {
      identity: updates.identity ? { ...current.identity, ...updates.identity } : current.identity,
      general: updates.general ? { ...current.general, ...updates.general } : current.general,
      storage: updates.storage ? { ...current.storage, ...updates.storage } : current.storage,
      notifications: updates.notifications
        ? { ...current.notifications, ...updates.notifications }
        : current.notifications,
      updatedAt: new Date().toISOString(),
    };
    this.set('system_settings', next);
    return next;
  }
}

export const tkaStore = new TkaStore();

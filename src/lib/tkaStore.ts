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
      const data = localStorage.getItem(`tka_${key}`);
      return data ? JSON.parse(data) : def;
    } catch {
      return def;
    }
  }

  private set<T>(key: string, val: T): void {
    try {
      localStorage.setItem(`tka_${key}`, JSON.stringify(val));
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
    this.set('tickets', all);
    return newTicket;
  }

  updateTicket(id: string, updates: Partial<HelpdeskTicket>): void {
    const all = this.getTickets();
    const idx = all.findIndex((t) => t.id === id);
    if (idx >= 0) {
      all[idx] = { ...all[idx], ...updates, updated_at: new Date().toISOString() };
      this.set('tickets', all);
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
    this.set('proctor_computers', all);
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
    this.set('blank_spot_requests', all);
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
      this.set('blank_spot_requests', all);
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
    this.set('permission_requests', all);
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
      this.set('permission_requests', all);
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
    this.set('ai_usage_daily', cleaned);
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
    this.set('ai_usage_daily', cleaned);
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
}

export const tkaStore = new TkaStore();

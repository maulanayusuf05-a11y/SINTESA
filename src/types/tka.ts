export interface Announcement {
  id: string;
  title: string;
  author: string;
  date: string;
  time: string;
  category: 'POSKO' | 'TEKNIS' | 'INFO';
  isImportant?: boolean;
  content: string;
}

export interface HelpdeskTicket {
  id: string;
  school_id: string;
  school_name: string;
  proctor_name: string;
  subject: string;
  category: 'TOKEN' | 'LOGIN_SISWA' | 'JARINGAN' | 'RESET_LOGIN' | 'SERVER_OFFLINE' | 'LAINNYA';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'open' | 'in_progress' | 'resolved';
  description: string;
  response?: string;
  created_at: string;
  updated_at: string;
}

export interface ProctorComputer {
  id: string;
  school_id: string;
  school_name: string;
  proctor_id_code: string; // e.g. P20101001-R01
  room_name: string;
  ip_address: string;
  password_hash: string;
  client_count: number;
  status: 'online' | 'standby' | 'offline';
  last_sync: string;
}

export interface TestGroupAllocation {
  id: string;
  group_number: number;
  test_code: string; // e.g. SIMTKAP26H2
  session_time: string; // e.g. 07.00 - 15.30 WIB
  is_active: boolean;
  token_released: boolean;
  token_code: string;
  assigned_students_count: number;
}

export interface DownloadableFile {
  id: string;
  name: string;
  category: 'folder' | 'pdf' | 'installer';
  size: string;
  description: string;
  date: string;
  version?: string;
}

export interface BlankSpotRequest {
  id: string;
  school_id: string;
  school_name: string;
  npsn: string;
  province: string;
  city_regency: string;
  reason: string;
  internet_speed_mbps: number;
  status: 'pending' | 'approved' | 'rejected';
  rejection_reason?: string;
  submitted_at: string;
  reviewed_at?: string;
}

export interface SchoolPermissionRequest {
  id: string;
  school_id: string;
  school_name: string;
  npsn: string;
  proctor_or_admin: string;
  request_type: 'UJIAN_SUSULAN' | 'SESI_TAMBAHAN' | 'RESET_LOGIN_MASSAL' | 'MODA_ASESMEN' | 'DISPENSASI_LAB' | 'TOKEN_DARURAT';
  title: string;
  reason: string;
  student_count?: number;
  status: 'pending' | 'approved' | 'rejected';
  rejection_note?: string;
  submitted_at: string;
  reviewed_at?: string;
}

export interface ExamTypeItem {
  id: string;
  code: string;
  name: string;
  description?: string;
  default_duration_minutes: number;
  default_passing_grade: number;
  is_active: boolean;
  created_at: string;
}

export interface ExamConfiguration {
  id: string;
  exam_type_id: string;
  exam_type_name?: string;
  title: string;
  duration_minutes: number;
  passing_grade: number;
  randomize_questions: boolean;
  randomize_options: boolean;
  require_token: boolean;
  show_result_to_student: boolean;
  strict_fullscreen: boolean;
  max_violations: number;
  is_active: boolean;
  updated_at: string;
}

export interface ExamPeriod {
  id: string;
  name: string;
  academic_year: string;
  semester: 'Ganjil' | 'Genap';
  exam_type_id: string;
  exam_type_name?: string;
  start_date: string;
  end_date: string;
  status: 'upcoming' | 'active' | 'closed';
  notes?: string;
  created_at: string;
}

export interface AiSchoolOverride {
  enabled: boolean;
  customDailyQuota?: number | null;
}

export type AiProviderChoice = 'auto' | 'gemini' | 'openai' | 'workers_ai';

export interface AiPolicyConfig {
  globalEnabled: boolean;
  allowGenerateQuestions: boolean;
  allowDocumentImport: boolean;
  dailyQuotaPerSchool: number; // 0 = tanpa batas
  preferredProvider: AiProviderChoice;
  autoFallback: boolean;
  schoolOverrides: Record<string, AiSchoolOverride>;
  updatedAt: string;
  updatedBy?: string;
}

export interface AiSchoolUsageRecord {
  date: string;
  count: number;
  lastUsedAt: string;
}

export interface QuestionCategoryItem {
  id: string;
  code: string;
  name: string;
  default_type:
    | 'pg_tunggal'
    | 'pg_kompleks'
    | 'pg_kategori'
    | 'survei_karakter'
    | 'survei_lingkungan_belajar';
  description: string;
  is_active: boolean;
  created_at: string;
}

export interface CentralQuestionPackage {
  id: string;
  title: string;
  subject_code: string;
  subject_name: string;
  grade_level: number;
  description?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CentralQuestionItem {
  id: string;
  package_id?: string;
  subject_code: string;
  subject_name: string;
  category_id: string;
  category_name: string;
  grade_level: number;
  type:
    | 'pg_tunggal'
    | 'pg_kompleks'
    | 'pg_kategori'
    | 'survei_karakter'
    | 'survei_lingkungan_belajar';
  prompt: string;
  options?: { key: string; text: string; is_correct: boolean }[];
  category_labels?: string[];
  category_statements?: { id: string; text: string; correct_category: string }[];
  explanation?: string;
  is_published: boolean;
  created_at: string;
}

export interface CentralExamSchoolPublication {
  school_id: string;
  school_name: string;
  npsn: string;
  bank_id: string;
  exam_id: string;
  question_count: number;
  published_at: string;
}

export interface CentralExamPackage {
  id: string;
  title: string;
  question_package_id: string;
  question_package_title: string;
  subject_code: string;
  subject_name: string;
  grade_level: number;
  exam_type_id?: string;
  exam_type_name?: string;
  duration_minutes: number;
  passing_grade: number;
  randomize_questions: boolean;
  randomize_options: boolean;
  require_token: boolean;
  show_result_to_student: boolean;
  strict_fullscreen: boolean;
  max_violations: number;
  start_date: string;
  end_date: string;
  start_time: string;
  end_time: string;
  status: 'draft' | 'published' | 'closed';
  published_schools: CentralExamSchoolPublication[];
  created_at: string;
  updated_at: string;
}

export interface CentralExamSchoolRule {
  exam_id: string;
  central_exam_id: string;
  central_package_id: string;
  school_id: string;
  exam_type_name?: string;
  show_result_to_student: boolean;
  strict_fullscreen: boolean;
  max_violations: number;
  require_token: boolean;
  published_at: string;
}

export interface AcademicCalendarEvent {
  id: string;
  title: string;
  category: 'UJIAN' | 'SIMULASI' | 'SINKRONISASI' | 'LIBUR' | 'LAINNYA';
  start_date: string;
  end_date: string;
  description?: string;
  created_at: string;
}

export interface SecurityPolicyConfig {
  enforceFullscreen: boolean;
  maxTabViolations: number;
  singleSessionPerStudent: boolean;
  tokenRotationMinutes: number;
  minPasswordLength: number;
  autoSuspendOnRepeatedViolation: boolean;
  auditRetentionDays: number;
  updatedAt: string;
}

export interface SecurityIncidentItem {
  id: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  category: 'TAB_SWITCH' | 'MULTI_LOGIN' | 'SUSPICIOUS_TOKEN' | 'ACCESS_DENIED' | 'SYSTEM';
  school_id?: string | null;
  school_name: string;
  description: string;
  status: 'open' | 'investigating' | 'resolved';
  resolution_note?: string;
  reported_at: string;
  resolved_at?: string;
}

export interface GuideDocumentItem {
  id: string;
  title: string;
  audience: 'Semua' | 'Admin Sekolah' | 'Proktor' | 'Peserta';
  category: 'SOP Ujian' | 'Teknis Proktor' | 'Panduan Soal & AI' | 'Keamanan';
  summary: string;
  steps: string[];
  updated_at: string;
}

export interface SystemSettingsConfig {
  identity: {
    appName: string;
    appSubtitle: string;
    institutionName: string;
    supportEmail: string;
    supportPhone: string;
    academicYear: string;
    footerText: string;
  };
  general: {
    timezone: 'WIB' | 'WITA' | 'WIT';
    defaultExamDuration: number;
    defaultPassingGrade: number;
    allowSchoolSelfRegistration: boolean;
    maintenanceMode: boolean;
  };
  storage: {
    autoBackupEnabled: boolean;
    backupFrequency: 'daily' | 'weekly';
    retentionDays: number;
    lastBackupAt: string | null;
  };
  notifications: {
    emailNotifications: boolean;
    newSchoolRegistrationAlert: boolean;
    openTicketAlert: boolean;
    securityIncidentAlert: boolean;
    aiQuotaWarningPct: number;
  };
  updatedAt: string;
}


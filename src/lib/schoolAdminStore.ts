import { generateUuid, toDbUuid } from './supabase';
import { pushKeyToServer } from './serverSync';
import { safeStorage } from './safeStorage';

export interface SchoolTeacher {
  id: string;
  school_id: string;
  full_name: string;
  nip?: string;
  subject_name?: string;
  phone?: string;
  email?: string;
  is_active: boolean;
  created_at: string;
}

export interface SchoolExamSchedule {
  id: string;
  school_id: string;
  exam_id: string;
  exam_title: string;
  subject_name?: string;
  grade_level: number;
  exam_date: string; // YYYY-MM-DD
  start_time: string; // HH:mm
  end_time: string; // HH:mm
  class_ids: string[];
  notes?: string;
  is_active: boolean;
  created_at: string;
}

export interface SchoolExamSessionSlot {
  id: string;
  school_id: string;
  name: string; // e.g., Sesi 1
  start_time: string; // 07:30
  end_time: string; // 09:30
  notes?: string;
  is_active: boolean;
  created_at: string;
}

export interface SchoolExamRoom {
  id: string;
  school_id: string;
  name: string; // e.g., Ruang Lab Komputer 1
  code: string; // e.g., R-01
  capacity: number;
  computer_count: number;
  location?: string;
  is_active: boolean;
  created_at: string;
}

export interface ProctorAssignment {
  id: string;
  school_id: string;
  proctor_id: string;
  proctor_name: string;
  exam_id: string;
  exam_title: string;
  room_id: string;
  room_name: string;
  session_id: string;
  session_name: string;
  exam_date: string;
  role_in_room: 'Proktor Utama' | 'Pengawas Ruang' | 'Teknisi';
  created_at: string;
}

export interface ParticipantAllocation {
  id: string;
  school_id: string;
  student_id: string;
  student_name: string;
  student_nisn: string;
  class_name: string;
  exam_id: string;
  exam_title: string;
  room_id: string;
  room_name: string;
  session_id: string;
  session_name: string;
  seat_number: string;
  created_at: string;
}

export interface SchoolAnnouncementItem {
  id: string;
  school_id: string;
  title: string;
  category: 'UMUM' | 'JADWAL' | 'TEKNIS';
  target: 'Semua' | 'Pengawas' | 'Peserta Didik';
  content: string;
  author_name: string;
  is_pinned: boolean;
  created_at: string;
}

export interface SchoolOperationalSettings {
  school_id: string;
  default_duration_minutes: number;
  default_passing_grade: number;
  randomize_questions_default: boolean;
  randomize_options_default: boolean;
  strict_fullscreen: boolean;
  max_tab_violations: number;
  allow_student_review_score: boolean;
  token_auto_rotate_minutes: number;
  exam_room_label: string;
  updated_at: string;
}

class SchoolAdminStore {
  private get<T>(key: string, def: T): T {
    try {
      const raw = safeStorage.getItem(`edujian_sa_${key}`);
      return raw ? JSON.parse(raw) : def;
    } catch {
      return def;
    }
  }

  private set<T>(key: string, val: T, schoolId?: string): void {
    try {
      const fullKey = `edujian_sa_${key}`;
      safeStorage.setItem(fullKey, JSON.stringify(val));
      void pushKeyToServer(fullKey, val, schoolId ? { schoolId } : undefined);
    } catch (e) {
      console.error('Failed saving schoolAdminStore:', e);
    }
  }

  // ==================== DATA GURU (OPSIONAL) ====================
  getTeachers(schoolId: string): SchoolTeacher[] {
    return this.get<SchoolTeacher[]>('teachers', []).filter((t) => t.school_id === schoolId);
  }

  saveTeacher(teacher: Omit<SchoolTeacher, 'id' | 'created_at'> & { id?: string }): SchoolTeacher {
    const all = this.get<SchoolTeacher[]>('teachers', []);
    const idx = teacher.id ? all.findIndex((t) => t.id === teacher.id) : -1;
    const saved: SchoolTeacher = {
      id: teacher.id || generateUuid(),
      school_id: teacher.school_id,
      full_name: teacher.full_name,
      nip: teacher.nip,
      subject_name: teacher.subject_name,
      phone: teacher.phone,
      email: teacher.email,
      is_active: teacher.is_active,
      created_at: idx >= 0 ? all[idx].created_at : new Date().toISOString(),
    };
    if (idx >= 0) all[idx] = saved;
    else all.unshift(saved);
    this.set('teachers', all, saved.school_id);
    return saved;
  }

  deleteTeacher(id: string): void {
    const prev = this.get<SchoolTeacher[]>('teachers', []);
    const target = prev.find((t) => t.id === id);
    const all = prev.filter((t) => t.id !== id);
    this.set('teachers', all, target?.school_id);
  }

  // ==================== JADWAL UJIAN ====================
  getExamSchedules(schoolId: string): SchoolExamSchedule[] {
    return this.get<SchoolExamSchedule[]>('schedules', []).filter((s) => s.school_id === schoolId);
  }

  saveExamSchedule(
    item: Omit<SchoolExamSchedule, 'id' | 'created_at'> & { id?: string }
  ): SchoolExamSchedule {
    const all = this.get<SchoolExamSchedule[]>('schedules', []);
    const idx = item.id ? all.findIndex((s) => s.id === item.id) : -1;
    const saved: SchoolExamSchedule = {
      ...item,
      id: item.id || generateUuid(),
      created_at: idx >= 0 ? all[idx].created_at : new Date().toISOString(),
    };
    if (idx >= 0) all[idx] = saved;
    else all.unshift(saved);
    this.set('schedules', all, saved.school_id);
    return saved;
  }

  deleteExamSchedule(id: string): void {
    const prev = this.get<SchoolExamSchedule[]>('schedules', []);
    const target = prev.find((s) => s.id === id);
    const all = prev.filter((s) => s.id !== id);
    this.set('schedules', all, target?.school_id);
  }

  // ==================== SESI UJIAN ====================
  getSessionSlots(schoolId: string): SchoolExamSessionSlot[] {
    const all = this.get<SchoolExamSessionSlot[]>('session_slots', []);
    const filtered = all.filter((s) => s.school_id === schoolId);
    if (filtered.length > 0) return filtered;

    const defaults: SchoolExamSessionSlot[] = [
      {
        id: toDbUuid(`${schoolId}:default-slot-1`),
        school_id: schoolId,
        name: 'Sesi 1 (Pagi)',
        start_time: '07:30',
        end_time: '09:30',
        notes: 'Gelombang pagi',
        is_active: true,
        created_at: new Date().toISOString(),
      },
      {
        id: toDbUuid(`${schoolId}:default-slot-2`),
        school_id: schoolId,
        name: 'Sesi 2 (Siang)',
        start_time: '10:00',
        end_time: '12:00',
        notes: 'Gelombang kedua',
        is_active: true,
        created_at: new Date().toISOString(),
      },
    ];
    if (schoolId) {
      this.set('session_slots', [...all, ...defaults], schoolId);
    }
    return defaults;
  }

  saveSessionSlot(
    item: Omit<SchoolExamSessionSlot, 'id' | 'created_at'> & { id?: string }
  ): SchoolExamSessionSlot {
    const all = this.get<SchoolExamSessionSlot[]>('session_slots', []);
    const idx = item.id ? all.findIndex((s) => s.id === item.id) : -1;
    const saved: SchoolExamSessionSlot = {
      ...item,
      id: item.id || generateUuid(),
      created_at: idx >= 0 ? all[idx].created_at : new Date().toISOString(),
    };
    if (idx >= 0) all[idx] = saved;
    else all.push(saved);
    this.set('session_slots', all, saved.school_id);
    return saved;
  }

  deleteSessionSlot(id: string): void {
    const prev = this.get<SchoolExamSessionSlot[]>('session_slots', []);
    const target = prev.find((s) => s.id === id);
    const all = prev.filter((s) => s.id !== id);
    this.set('session_slots', all, target?.school_id);
  }

  // ==================== RUANG UJIAN ====================
  getExamRooms(schoolId: string): SchoolExamRoom[] {
    const all = this.get<SchoolExamRoom[]>('exam_rooms', []);
    const filtered = all.filter((r) => r.school_id === schoolId);
    if (filtered.length > 0) return filtered;

    const defaults: SchoolExamRoom[] = [
      {
        id: toDbUuid(`${schoolId}:default-room-1`),
        school_id: schoolId,
        name: 'Ruang Lab Komputer 1',
        code: 'R-01',
        capacity: 30,
        computer_count: 30,
        location: 'Gedung Utama Lt. 1',
        is_active: true,
        created_at: new Date().toISOString(),
      },
    ];
    if (schoolId) {
      this.set('exam_rooms', [...all, ...defaults], schoolId);
    }
    return defaults;
  }

  saveExamRoom(item: Omit<SchoolExamRoom, 'id' | 'created_at'> & { id?: string }): SchoolExamRoom {
    const all = this.get<SchoolExamRoom[]>('exam_rooms', []);
    const idx = item.id ? all.findIndex((r) => r.id === item.id) : -1;
    const saved: SchoolExamRoom = {
      ...item,
      id: item.id || generateUuid(),
      created_at: idx >= 0 ? all[idx].created_at : new Date().toISOString(),
    };
    if (idx >= 0) all[idx] = saved;
    else all.push(saved);
    this.set('exam_rooms', all, saved.school_id);
    return saved;
  }

  deleteExamRoom(id: string): void {
    const prev = this.get<SchoolExamRoom[]>('exam_rooms', []);
    const target = prev.find((r) => r.id === id);
    const all = prev.filter((r) => r.id !== id);
    this.set('exam_rooms', all, target?.school_id);
  }

  // ==================== PENUGASAN PENGAWAS ====================
  getProctorAssignments(schoolId: string): ProctorAssignment[] {
    return this.get<ProctorAssignment[]>('proctor_assignments', []).filter(
      (a) => a.school_id === schoolId
    );
  }

  saveProctorAssignment(
    item: Omit<ProctorAssignment, 'id' | 'created_at'> & { id?: string }
  ): ProctorAssignment {
    const all = this.get<ProctorAssignment[]>('proctor_assignments', []);
    const idx = item.id ? all.findIndex((a) => a.id === item.id) : -1;
    const saved: ProctorAssignment = {
      ...item,
      id: item.id || generateUuid(),
      created_at: idx >= 0 ? all[idx].created_at : new Date().toISOString(),
    };
    if (idx >= 0) all[idx] = saved;
    else all.unshift(saved);
    this.set('proctor_assignments', all, saved.school_id);
    return saved;
  }

  deleteProctorAssignment(id: string): void {
    const prev = this.get<ProctorAssignment[]>('proctor_assignments', []);
    const target = prev.find((a) => a.id === id);
    const all = prev.filter((a) => a.id !== id);
    this.set('proctor_assignments', all, target?.school_id);
  }

  // ==================== PEMBAGIAN PESERTA UJIAN ====================
  getParticipantAllocations(schoolId: string): ParticipantAllocation[] {
    return this.get<ParticipantAllocation[]>('participant_allocations', []).filter(
      (a) => a.school_id === schoolId
    );
  }

  saveParticipantAllocationsBatch(
    schoolId: string,
    examId: string,
    allocations: Omit<ParticipantAllocation, 'id' | 'created_at'>[]
  ): ParticipantAllocation[] {
    const existing = this.get<ParticipantAllocation[]>('participant_allocations', []);
    const studentSet = new Set(allocations.map((a) => a.student_id));
    const kept = existing.filter(
      (a) => !(a.school_id === schoolId && a.exam_id === examId && studentSet.has(a.student_id))
    );
    const now = new Date().toISOString();
    const created: ParticipantAllocation[] = allocations.map((a) => ({
      ...a,
      id: generateUuid(),
      created_at: now,
    }));
    this.set('participant_allocations', [...created, ...kept], schoolId);
    return this.getParticipantAllocations(schoolId);
  }

  deleteParticipantAllocation(id: string): void {
    const prev = this.get<ParticipantAllocation[]>('participant_allocations', []);
    const target = prev.find((a) => a.id === id);
    const all = prev.filter((a) => a.id !== id);
    this.set('participant_allocations', all, target?.school_id);
  }

  clearParticipantAllocationsForExam(schoolId: string, examId: string): void {
    const all = this.get<ParticipantAllocation[]>('participant_allocations', []).filter(
      (a) => !(a.school_id === schoolId && a.exam_id === examId)
    );
    this.set('participant_allocations', all, schoolId);
  }

  // ==================== PENGUMUMAN INTERNAL SEKOLAH ====================
  getSchoolAnnouncements(schoolId: string): SchoolAnnouncementItem[] {
    return this.get<SchoolAnnouncementItem[]>('announcements', []).filter(
      (a) => a.school_id === schoolId
    );
  }

  saveSchoolAnnouncement(
    item: Omit<SchoolAnnouncementItem, 'id' | 'created_at'> & { id?: string }
  ): SchoolAnnouncementItem {
    const all = this.get<SchoolAnnouncementItem[]>('announcements', []);
    const idx = item.id ? all.findIndex((a) => a.id === item.id) : -1;
    const saved: SchoolAnnouncementItem = {
      ...item,
      id: item.id || generateUuid(),
      created_at: idx >= 0 ? all[idx].created_at : new Date().toISOString(),
    };
    if (idx >= 0) all[idx] = saved;
    else all.unshift(saved);
    this.set('announcements', all, saved.school_id);
    return saved;
  }

  deleteSchoolAnnouncement(id: string): void {
    const prev = this.get<SchoolAnnouncementItem[]>('announcements', []);
    const target = prev.find((a) => a.id === id);
    const all = prev.filter((a) => a.id !== id);
    this.set('announcements', all, target?.school_id);
  }

  // ==================== PENGATURAN SEKOLAH ====================
  getSchoolSettings(schoolId: string): SchoolOperationalSettings {
    const all = this.get<Record<string, SchoolOperationalSettings>>('school_settings', {});
    const def: SchoolOperationalSettings = {
      school_id: schoolId,
      default_duration_minutes: 60,
      default_passing_grade: 75,
      randomize_questions_default: true,
      randomize_options_default: true,
      strict_fullscreen: true,
      max_tab_violations: 3,
      allow_student_review_score: false,
      token_auto_rotate_minutes: 30,
      exam_room_label: 'Ruang Ujian Sekolah',
      updated_at: new Date().toISOString(),
    };
    return all[schoolId] ? { ...def, ...all[schoolId] } : def;
  }

  saveSchoolSettings(
    schoolId: string,
    updates: Partial<SchoolOperationalSettings>
  ): SchoolOperationalSettings {
    const all = this.get<Record<string, SchoolOperationalSettings>>('school_settings', {});
    const current = this.getSchoolSettings(schoolId);
    const next: SchoolOperationalSettings = {
      ...current,
      ...updates,
      school_id: schoolId,
      updated_at: new Date().toISOString(),
    };
    all[schoolId] = next;
    this.set('school_settings', all, schoolId);
    return next;
  }
}

export const schoolAdminStore = new SchoolAdminStore();

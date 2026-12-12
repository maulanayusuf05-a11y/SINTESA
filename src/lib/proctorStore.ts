import { generateUuid } from './supabase';
import { pushKeyToServer } from './serverSync';
import { safeStorage } from './safeStorage';

export interface ResetLoginRequest {
  id: string;
  school_id: string;
  session_id: string;
  student_id: string;
  student_name: string;
  student_nisn: string;
  class_name: string;
  exam_id: string;
  exam_title: string;
  reason: string;
  requested_by: string;
  status: 'pending' | 'approved' | 'rejected';
  resolved_by?: string;
  resolved_at?: string;
  created_at: string;
}

export interface KelompokActivationState {
  id: string; // `${schoolId}:${examId}:${sessionId}`
  school_id: string;
  exam_id: string;
  session_id: string;
  is_active: boolean;
  updated_at: string;
}

export interface BeritaAcaraRecord {
  id: string;
  school_id: string;
  exam_id: string;
  exam_title: string;
  subject_name: string;
  exam_date: string;
  start_time: string;
  end_time: string;
  room_name: string;
  session_name: string;
  proctor_name: string;
  proctor_nip: string;
  supervisor_name: string;
  registered_count: number;
  present_count: number;
  absent_count: number;
  absent_notes: string;
  incident_notes: string;
  updated_at: string;
  submitted_by: string;
}

class ProctorStore {
  private get<T>(key: string, def: T): T {
    try {
      const raw = safeStorage.getItem(`edujian_proctor_${key}`);
      return raw ? JSON.parse(raw) : def;
    } catch {
      return def;
    }
  }

  private set<T>(key: string, val: T, schoolId?: string): void {
    try {
      const fullKey = `edujian_proctor_${key}`;
      safeStorage.setItem(fullKey, JSON.stringify(val));
      void pushKeyToServer(fullKey, val, schoolId ? { schoolId } : undefined);
    } catch (e) {
      console.error('Failed saving proctorStore:', e);
    }
  }

  // ==================== REQUEST RESET LOGIN ====================
  getResetRequests(schoolId: string): ResetLoginRequest[] {
    return this.get<ResetLoginRequest[]>('reset_requests', []).filter(
      (r) => r.school_id === schoolId
    );
  }

  addResetRequest(
    item: Omit<ResetLoginRequest, 'id' | 'created_at'> & { id?: string }
  ): ResetLoginRequest {
    const all = this.get<ResetLoginRequest[]>('reset_requests', []);
    const saved: ResetLoginRequest = {
      ...item,
      id: item.id || generateUuid(),
      created_at: new Date().toISOString(),
    };
    all.unshift(saved);
    this.set('reset_requests', all, saved.school_id);
    return saved;
  }

  updateResetRequestStatus(
    requestId: string,
    status: ResetLoginRequest['status'],
    resolvedBy: string
  ): void {
    const all = this.get<ResetLoginRequest[]>('reset_requests', []);
    const idx = all.findIndex((r) => r.id === requestId);
    if (idx >= 0) {
      all[idx] = {
        ...all[idx],
        status,
        resolved_by: resolvedBy,
        resolved_at: new Date().toISOString(),
      };
      this.set('reset_requests', all, all[idx].school_id);
    }
  }

  // ==================== KELOMPOK TES AKTIVASI ====================
  getKelompokStates(schoolId: string): KelompokActivationState[] {
    return this.get<KelompokActivationState[]>('kelompok_states', []).filter(
      (k) => k.school_id === schoolId
    );
  }

  isKelompokActive(schoolId: string, examId: string, sessionId: string): boolean {
    const key = `${schoolId}:${examId}:${sessionId}`;
    const found = this.get<KelompokActivationState[]>('kelompok_states', []).find(
      (k) => k.id === key
    );
    return found ? found.is_active : true;
  }

  setKelompokActive(
    schoolId: string,
    examId: string,
    sessionId: string,
    isActive: boolean
  ): KelompokActivationState {
    const key = `${schoolId}:${examId}:${sessionId}`;
    const all = this.get<KelompokActivationState[]>('kelompok_states', []);
    const idx = all.findIndex((k) => k.id === key);
    const saved: KelompokActivationState = {
      id: key,
      school_id: schoolId,
      exam_id: examId,
      session_id: sessionId,
      is_active: isActive,
      updated_at: new Date().toISOString(),
    };
    if (idx >= 0) all[idx] = saved;
    else all.push(saved);
    this.set('kelompok_states', all, schoolId);
    return saved;
  }

  markStatusTesSet(schoolId: string, examId: string, sessionId: string): void {
    const all = this.get<Array<{ school_id: string; exam_id: string; session_id: string; set_at: string }>>(
      'status_tes_set_flags',
      []
    );
    const exists = all.some(
      (item) => item.school_id === schoolId && item.exam_id === examId
    );
    if (!exists) {
      all.push({
        school_id: schoolId,
        exam_id: examId,
        session_id: sessionId,
        set_at: new Date().toISOString(),
      });
      this.set('status_tes_set_flags', all, schoolId);
    }
  }

  isStatusTesSet(schoolId: string, examId?: string): boolean {
    const all = this.get<Array<{ school_id: string; exam_id: string; session_id: string; set_at: string }>>(
      'status_tes_set_flags',
      []
    );
    if (examId) {
      return all.some((item) => item.school_id === schoolId && item.exam_id === examId);
    }
    return all.some((item) => item.school_id === schoolId);
  }

  // ==================== BERITA ACARA / LAPORAN PENGOLAHAN ====================
  getBeritaAcara(schoolId: string, examId: string): BeritaAcaraRecord | null {
    const all = this.get<BeritaAcaraRecord[]>('berita_acara', []);
    return all.find((b) => b.school_id === schoolId && b.exam_id === examId) || null;
  }

  getAllBeritaAcara(schoolId: string): BeritaAcaraRecord[] {
    return this.get<BeritaAcaraRecord[]>('berita_acara', []).filter(
      (b) => b.school_id === schoolId
    );
  }

  saveBeritaAcara(
    record: Omit<BeritaAcaraRecord, 'id' | 'updated_at'> & { id?: string }
  ): BeritaAcaraRecord {
    const all = this.get<BeritaAcaraRecord[]>('berita_acara', []);
    const idx = all.findIndex(
      (b) =>
        (record.id && b.id === record.id) ||
        (b.school_id === record.school_id && b.exam_id === record.exam_id)
    );
    const saved: BeritaAcaraRecord = {
      ...record,
      id: idx >= 0 ? all[idx].id : record.id || generateUuid(),
      updated_at: new Date().toISOString(),
    };
    if (idx >= 0) all[idx] = saved;
    else all.unshift(saved);
    this.set('berita_acara', all, saved.school_id);
    return saved;
  }
}

export const proctorStore = new ProctorStore();

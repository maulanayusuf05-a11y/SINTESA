import React, { useMemo, useState } from 'react';
import { useAuth } from '../../../contexts/AuthContext';
import { tenantStore } from '../../../lib/supabase';
import { findStudentProfile } from '../../../lib/accountUtils';
import { proctorStore, ResetLoginRequest } from '../../../lib/proctorStore';
import { ExamSession, Student } from '../../../types/database';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react';

interface ProctorRequestResetViewProps {
  schoolId: string;
  onRequestsChanged?: () => void;
  onToast: (msg: string) => void;
  onSuccessModal?: (message: string, title?: string) => void;
}

type SortField = 'username' | 'full_name';

interface ResetRow {
  studentId: string;
  username: string;
  fullName: string;
  session: ExamSession | null;
  pendingRequest: ResetLoginRequest | null;
}

export const ProctorRequestResetView: React.FC<ProctorRequestResetViewProps> = ({
  schoolId,
  onRequestsChanged,
  onToast,
  onSuccessModal,
}) => {
  const { user, syncAllFromSupabase } = useAuth();

  const [students, setStudents] = useState<Student[]>(() => tenantStore.getStudents(schoolId));
  const [sessions, setSessions] = useState<ExamSession[]>(() =>
    tenantStore.getSessions(schoolId)
  );
  const [requests, setRequests] = useState<ResetLoginRequest[]>(() =>
    proctorStore.getResetRequests(schoolId)
  );
  const [profilesVersion, setProfilesVersion] = useState<number>(0);

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [displayCount, setDisplayCount] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [isReloading, setIsReloading] = useState<boolean>(false);

  const exams = tenantStore.getExams(schoolId);
  const profiles = useMemo(() => {
    void profilesVersion;
    return tenantStore.getProfiles();
  }, [profilesVersion]);

  const rows = useMemo<ResetRow[]>(() => {
    const result: ResetRow[] = [];
    const seenStudentIds = new Set<string>();

    // 1. Participants with pending reset login requests
    requests
      .filter((r) => r.status === 'pending')
      .forEach((req) => {
        if (seenStudentIds.has(req.student_id)) return;
        const st = students.find((s) => s.id === req.student_id);
        const prof = st ? findStudentProfile(st, profiles) : undefined;
        const linkedSession =
          sessions.find(
            (s) =>
              s.id === req.session_id ||
              (s.student_id === req.student_id && s.exam_id === req.exam_id)
          ) || null;

        seenStudentIds.add(req.student_id);
        result.push({
          studentId: req.student_id,
          username: prof?.email || st?.nisn || req.student_nisn || '-',
          fullName: st?.full_name || req.student_name || 'Peserta',
          session: linkedSession,
          pendingRequest: req,
        });
      });

    // 2. Participants with active/locked or submitted sessions needing login reset
    sessions
      .filter((s) => s.status === 'in_progress' || s.status === 'submitted')
      .forEach((sess) => {
        if (seenStudentIds.has(sess.student_id)) return;
        const st = students.find((s) => s.id === sess.student_id);
        if (st && st.is_active === false) return;
        const prof = st ? findStudentProfile(st, profiles) : undefined;

        seenStudentIds.add(sess.student_id);
        result.push({
          studentId: sess.student_id,
          username: prof?.email || st?.nisn || sess.student_nisn || '-',
          fullName: st?.full_name || sess.student_name || 'Peserta',
          session: sess,
          pendingRequest: null,
        });
      });

    return result;
  }, [requests, sessions, students, profiles]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    const filtered = rows.filter(
      (row) =>
        !q ||
        row.username.toLowerCase().includes(q) ||
        row.fullName.toLowerCase().includes(q)
    );

    if (!sortField) return filtered;

    return [...filtered].sort((a, b) => {
      const valA = sortField === 'username' ? a.username : a.fullName;
      const valB = sortField === 'username' ? b.username : b.fullName;
      const cmp = valA.localeCompare(valB, 'id', { numeric: true });
      return sortAsc ? cmp : -cmp;
    });
  }, [rows, searchTerm, sortField, sortAsc]);

  const safeDisplayCount = Math.max(1, displayCount || 10);
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / safeDisplayCount));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * safeDisplayCount;
    return filteredRows.slice(start, start + safeDisplayCount);
  }, [filteredRows, safePage, safeDisplayCount]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const handleReload = async () => {
    setIsReloading(true);
    try {
      await syncAllFromSupabase();
      setStudents(tenantStore.getStudents(schoolId));
      setSessions(tenantStore.getSessions(schoolId));
      setRequests(proctorStore.getResetRequests(schoolId));
      setProfilesVersion((v) => v + 1);
      setSelectedStudentIds([]);
      setCurrentPage(1);
      onToast('Daftar permintaan reset login berhasil dimuat ulang.');
    } finally {
      setIsReloading(false);
    }
  };

  const toggleSelectAll = () => {
    if (
      paginatedRows.length > 0 &&
      paginatedRows.every((r) => selectedStudentIds.includes(r.studentId))
    ) {
      setSelectedStudentIds((prev) =>
        prev.filter((id) => !paginatedRows.some((r) => r.studentId === id))
      );
    } else {
      const pageIds = paginatedRows.map((r) => r.studentId);
      setSelectedStudentIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const toggleSelectRow = (studentId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId]
    );
  };

  const handleResetSelected = () => {
    if (selectedStudentIds.length === 0) {
      onToast('Centang minimal 1 peserta yang ingin di-reset login.');
      return;
    }

    const targets = rows.filter((r) => selectedStudentIds.includes(r.studentId));
    const allSessions = tenantStore.getSessions(schoolId);
    const defaultExam =
      exams.find((e) => e.status === 'ongoing') ||
      exams.find((e) => e.status === 'scheduled') ||
      exams[0] ||
      null;

    targets.forEach((target) => {
      const matchingSessions = allSessions.filter(
        (s) =>
          s.student_id === target.studentId &&
          (s.status === 'in_progress' ||
            s.status === 'submitted' ||
            (target.session && s.id === target.session.id))
      );

      matchingSessions.forEach((sess) => {
        const linkedExam = exams.find((e) => e.id === sess.exam_id) || defaultExam;
        tenantStore.updateSession({
          ...sess,
          status: 'not_started',
          finished_by_admin: false,
          ip_address: undefined,
          browser_info: undefined,
          remaining_seconds:
            sess.remaining_seconds > 0
              ? sess.remaining_seconds
              : (linkedExam?.duration_minutes || 60) * 60,
        });
      });

      if (target.pendingRequest) {
        proctorStore.updateResetRequestStatus(
          target.pendingRequest.id,
          'approved',
          user?.full_name || 'Proktor'
        );
      } else {
        const sess = target.session || matchingSessions[0];
        const linkedExam = sess
          ? exams.find((e) => e.id === sess.exam_id) || defaultExam
          : defaultExam;
        proctorStore.addResetRequest({
          school_id: schoolId,
          session_id: sess?.id || target.studentId,
          student_id: target.studentId,
          student_name: target.fullName,
          student_nisn: target.username,
          class_name: sess?.class_name || '-',
          exam_id: sess?.exam_id || linkedExam?.id || '',
          exam_title: linkedExam?.title || '-',
          reason: 'Reset Login oleh Proktor',
          requested_by: user?.full_name || 'Proktor',
          status: 'approved',
          resolved_by: user?.full_name || 'Proktor',
          resolved_at: new Date().toISOString(),
        });
      }

      tenantStore.addAuditLog({
        school_id: schoolId,
        user_id: user?.id || 'proctor',
        user_role: 'proctor',
        user_email: user?.email || '',
        action: 'RESET_LOGIN_BATCH',
        entity_type: 'EXAM_SESSION',
        entity_id: target.session?.id || target.studentId,
        details: {
          username: target.username,
          student_name: target.fullName,
        },
      });
    });

    setSessions(tenantStore.getSessions(schoolId));
    setRequests(proctorStore.getResetRequests(schoolId));
    setSelectedStudentIds([]);
    onRequestsChanged?.();

    if (onSuccessModal) {
      onSuccessModal(`${targets.length} peserta berhasil di-reset login.`, 'Success');
    } else {
      onToast(`${targets.length} peserta berhasil di-reset login.`);
    }
  };

  const allOnPageSelected =
    paginatedRows.length > 0 &&
    paginatedRows.every((r) => selectedStudentIds.includes(r.studentId));

  return (
    <div className="bg-white rounded-md border border-slate-200/80 shadow-xs p-5 space-y-4">
      {/* Top Toolbar: Search + Reload + Request Reset Login Selected */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search by Username atau Nama Peserta"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-md text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#0095ff]"
          />
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleReload}
            disabled={isReloading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#0095ff] hover:bg-[#0080e0] text-white text-xs font-semibold shadow-xs transition whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isReloading ? 'animate-spin' : ''}`} />
            <span>Reload</span>
          </button>
          <button
            type="button"
            onClick={handleResetSelected}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#f1416c] hover:bg-[#d9214e] text-white text-xs font-semibold shadow-xs transition whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Request Reset Login Selected</span>
          </button>
        </div>
      </div>

      {/* Table matching uploaded screenshot */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-[#f1f4f8] text-slate-700 font-bold text-[12px]">
              <th className="py-3.5 px-4 rounded-l-md w-14">
                <input
                  type="checkbox"
                  checked={allOnPageSelected}
                  onChange={toggleSelectAll}
                  aria-label="Pilih semua peserta"
                  className="rounded border-slate-300 text-[#0095ff] focus:ring-[#0095ff] cursor-pointer"
                />
              </th>
              <th className="py-3.5 px-4">
                <button
                  type="button"
                  onClick={() => handleSort('username')}
                  className="inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Username</span>
                  <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                </button>
              </th>
              <th className="py-3.5 px-4 rounded-r-md">
                <button
                  type="button"
                  onClick={() => handleSort('full_name')}
                  className="inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Nama Peserta</span>
                  <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                </button>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {paginatedRows.length === 0 ? (
              <tr>
                <td colSpan={3} className="py-10 text-center text-slate-500">
                  Tidak ada peserta yang sedang login atau mengajukan reset login.
                </td>
              </tr>
            ) : (
              paginatedRows.map((row) => {
                const isChecked = selectedStudentIds.includes(row.studentId);
                return (
                  <tr
                    key={row.studentId}
                    className={`transition ${
                      isChecked ? 'bg-[#f5f8fa]' : 'hover:bg-slate-50/70'
                    }`}
                  >
                    <td className="py-3.5 px-4">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleSelectRow(row.studentId)}
                        aria-label={`Pilih ${row.fullName}`}
                        className="rounded border-slate-300 text-[#0095ff] focus:ring-[#0095ff] cursor-pointer"
                      />
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-slate-700">
                      {row.username}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 font-medium">
                      {row.fullName}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Bottom Right Display & Pagination Bar matching screenshot */}
      <div className="flex items-center justify-end gap-2 pt-1 text-xs text-slate-500">
        <span>Display</span>
        <input
          type="number"
          min={1}
          max={200}
          value={displayCount}
          onChange={(e) => {
            const val = Number(e.target.value);
            setDisplayCount(val > 0 ? val : 10);
            setCurrentPage(1);
          }}
          aria-label="Jumlah data per halaman"
          className="w-12 px-2 py-1.5 border border-slate-200 rounded bg-white text-slate-700 text-xs text-center focus:outline-none focus:border-[#0095ff] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        />
        <button
          type="button"
          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
          disabled={safePage <= 1}
          aria-label="Halaman sebelumnya"
          className="w-8 h-8 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition disabled:opacity-40 cursor-pointer disabled:cursor-default"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
          disabled={safePage >= totalPages}
          aria-label="Halaman berikutnya"
          className="w-8 h-8 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition disabled:opacity-40 cursor-pointer disabled:cursor-default"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

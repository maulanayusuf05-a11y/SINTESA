import React, { useMemo, useState } from 'react';
import { useAuth } from '../../../contexts/AuthContext';
import { tenantStore, generateUuid } from '../../../lib/supabase';
import { findStudentProfile } from '../../../lib/accountUtils';
import { proctorStore } from '../../../lib/proctorStore';
import { ExamSession, Student } from '../../../types/database';
import { ArrowUpDown, Search, AlertTriangle } from 'lucide-react';

interface ProctorStatusPesertaViewProps {
  schoolId: string;
  onToast: (msg: string) => void;
  onSuccessModal?: (message: string, title?: string) => void;
}

type StatusTestFilterValue =
  | 'all'
  | 'in_progress'
  | 'submitted'
  | 'login'
  | 'admin_finished';

type SortField = 'username' | 'full_name' | 'sub_test' | 'status';

interface ParticipantStatusRow {
  student: Student;
  username: string;
  subTestName: string;
  session: ExamSession | null;
  statusKey: Exclude<StatusTestFilterValue, 'all'>;
}

export const ProctorStatusPesertaView: React.FC<ProctorStatusPesertaViewProps> = ({
  schoolId,
  onToast,
  onSuccessModal,
}) => {
  const { user } = useAuth();

  const exams = tenantStore.getExams(schoolId);
  const profiles = tenantStore.getProfiles();
  const activeExam =
    exams.find((e) => e.status === 'ongoing') ||
    exams.find((e) => e.status === 'scheduled') ||
    exams[0] ||
    null;

  const [students] = useState<Student[]>(() => tenantStore.getStudents(schoolId));
  const [sessions, setSessions] = useState<ExamSession[]>(() =>
    tenantStore.getSessions(schoolId)
  );

  // Filter state: dropdown selection + Apply button
  const [pendingStatusFilter, setPendingStatusFilter] =
    useState<StatusTestFilterValue>('all');
  const [appliedStatusFilter, setAppliedStatusFilter] =
    useState<StatusTestFilterValue>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Table sort state
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  const [confirmModal, setConfirmModal] = useState<{
    type: 'reset' | 'force_submit';
    row: ParticipantStatusRow;
  } | null>(null);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const handleApplyFilter = () => {
    setAppliedStatusFilter(pendingStatusFilter);
  };

  const rows = useMemo<ParticipantStatusRow[]>(() => {
    return students
      .filter((st) => st.is_active !== false)
      .map((student) => {
        const session =
          sessions.find(
            (s) => s.student_id === student.id && (!activeExam || s.exam_id === activeExam.id)
          ) ||
          sessions.find((s) => s.student_id === student.id) ||
          null;

        const linkedExam = session
          ? exams.find((e) => e.id === session.exam_id) || activeExam
          : activeExam;

        const prof = findStudentProfile(student, profiles);
        const username = prof?.email || student.nisn;
        const subTestName =
          session?.sub_test_name ||
          linkedExam?.subject_name ||
          linkedExam?.title ||
          '-';

        let statusKey: Exclude<StatusTestFilterValue, 'all'> = 'login';
        if (session?.status === 'in_progress') {
          statusKey = 'in_progress';
        } else if (session?.status === 'submitted' || session?.status === 'graded') {
          statusKey = session.finished_by_admin ? 'admin_finished' : 'submitted';
        } else {
          statusKey = 'login';
        }

        return {
          student,
          username,
          subTestName,
          session,
          statusKey,
        };
      });
  }, [students, sessions, exams, activeExam, profiles]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    const filtered = rows.filter((row) => {
      const matchStatus =
        appliedStatusFilter === 'all' || row.statusKey === appliedStatusFilter;
      const matchQuery =
        !q ||
        row.username.toLowerCase().includes(q) ||
        row.student.full_name.toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });

    if (!sortField) return filtered;

    return [...filtered].sort((a, b) => {
      let valA = '';
      let valB = '';
      if (sortField === 'username') {
        valA = a.username;
        valB = b.username;
      } else if (sortField === 'full_name') {
        valA = a.student.full_name;
        valB = b.student.full_name;
      } else if (sortField === 'sub_test') {
        valA = a.subTestName;
        valB = b.subTestName;
      } else {
        valA = a.statusKey;
        valB = b.statusKey;
      }
      const cmp = valA.localeCompare(valB, 'id');
      return sortAsc ? cmp : -cmp;
    });
  }, [rows, appliedStatusFilter, searchTerm, sortField, sortAsc]);

  const handleResetLogin = (row: ParticipantStatusRow) => {
    const examId = row.session?.exam_id || activeExam?.id || '';
    const targetSession: ExamSession = row.session
      ? {
          ...row.session,
          status: 'not_started',
          finished_by_admin: false,
          ip_address: undefined,
          browser_info: undefined,
          remaining_seconds:
            row.session.remaining_seconds > 0
              ? row.session.remaining_seconds
              : (activeExam?.duration_minutes || 60) * 60,
        }
      : {
          id: generateUuid(),
          school_id: schoolId,
          exam_id: examId,
          student_id: row.student.id,
          student_name: row.student.full_name,
          student_nisn: row.student.nisn,
          class_name: row.student.class_name,
          status: 'not_started',
          finished_by_admin: false,
          remaining_seconds: (activeExam?.duration_minutes || 60) * 60,
          created_at: new Date().toISOString(),
        };

    tenantStore.updateSession(targetSession);
    proctorStore.addResetRequest({
      school_id: schoolId,
      session_id: targetSession.id,
      student_id: row.student.id,
      student_name: row.student.full_name,
      student_nisn: row.student.nisn,
      class_name: row.student.class_name || '-',
      exam_id: examId,
      exam_title: activeExam?.title || '-',
      reason: 'Reset langsung oleh Proktor pada Status Peserta',
      requested_by: user?.full_name || 'Proktor',
      status: 'approved',
      resolved_by: user?.full_name || 'Proktor',
      resolved_at: new Date().toISOString(),
    });
    tenantStore.addAuditLog({
      school_id: schoolId,
      user_id: user?.id || 'proctor',
      user_role: 'proctor',
      user_email: user?.email || '',
      action: 'RESET_STUDENT_SESSION',
      entity_type: 'EXAM_SESSION',
      entity_id: targetSession.id,
      details: {
        student_name: row.student.full_name,
        student_nisn: row.student.nisn,
      },
    });

    setSessions(tenantStore.getSessions(schoolId));
    setConfirmModal(null);
    if (onSuccessModal) {
      onSuccessModal(
        `Reset login untuk ${row.student.full_name} berhasil. Peserta dapat login kembali.`
      );
    } else {
      onToast(
        `Reset login untuk ${row.student.full_name} berhasil. Peserta dapat login kembali.`
      );
    }
  };

  const handleForceSubmit = (row: ParticipantStatusRow) => {
    const examId = row.session?.exam_id || activeExam?.id || '';
    const targetSession: ExamSession = row.session
      ? {
          ...row.session,
          status: 'submitted',
          finished_by_admin: true,
          finished_at: new Date().toISOString(),
          remaining_seconds: 0,
        }
      : {
          id: generateUuid(),
          school_id: schoolId,
          exam_id: examId,
          student_id: row.student.id,
          student_name: row.student.full_name,
          student_nisn: row.student.nisn,
          class_name: row.student.class_name,
          status: 'submitted',
          finished_by_admin: true,
          finished_at: new Date().toISOString(),
          remaining_seconds: 0,
          answered_count: 0,
          total_questions: 0,
          created_at: new Date().toISOString(),
        };

    tenantStore.updateSession(targetSession);
    tenantStore.addAuditLog({
      school_id: schoolId,
      user_id: user?.id || 'proctor',
      user_role: 'proctor',
      user_email: user?.email || '',
      action: 'FORCE_SUBMIT_EXAM',
      entity_type: 'EXAM_SESSION',
      entity_id: targetSession.id,
      details: { student_name: row.student.full_name, student_nisn: row.student.nisn },
    });

    setSessions(tenantStore.getSessions(schoolId));
    setConfirmModal(null);
    if (onSuccessModal) {
      onSuccessModal(`Tes untuk ${row.student.full_name} berhasil diselesaikan admin.`);
    } else {
      onToast(`Tes untuk ${row.student.full_name} berhasil diselesaikan admin.`);
    }
  };

  const renderStatusBadge = (statusKey: ParticipantStatusRow['statusKey']) => {
    if (statusKey === 'in_progress') {
      return (
        <span className="inline-block px-3.5 py-2 rounded bg-[#ffe4e6] text-[#e11d48] text-xs font-medium leading-tight text-center min-w-[118px]">
          Test Sedang
          <br />
          Dikerjakan
        </span>
      );
    }
    if (statusKey === 'submitted') {
      return (
        <span className="inline-block px-3.5 py-2 rounded bg-emerald-50 text-emerald-700 text-xs font-medium leading-tight text-center min-w-[118px]">
          Test Selesai
        </span>
      );
    }
    if (statusKey === 'admin_finished') {
      return (
        <span className="inline-block px-3.5 py-2 rounded bg-amber-50 text-amber-800 text-xs font-medium leading-tight text-center min-w-[118px]">
          Tes Diselesaikan
          <br />
          Admin
        </span>
      );
    }
    return (
      <span className="inline-block px-3.5 py-2 rounded bg-blue-50 text-[#0070cc] text-xs font-medium leading-tight text-center min-w-[118px]">
        Login
      </span>
    );
  };

  return (
    <div className="space-y-5">
      {/* Filter Block (Directly matching reference screenshot) */}
      <div className="space-y-2.5">
        <h2 className="text-sm font-semibold text-slate-700">Filter</h2>
        <div>
          <label
            htmlFor="proctor-status-test-filter"
            className="block text-xs font-medium text-slate-600 mb-1.5"
          >
            Status Test
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <select
              id="proctor-status-test-filter"
              value={pendingStatusFilter}
              onChange={(e) =>
                setPendingStatusFilter(e.target.value as StatusTestFilterValue)
              }
              className="w-full sm:w-72 px-3.5 py-2 bg-white border border-slate-200 rounded-md text-xs text-slate-700 font-medium focus:outline-none focus:border-[#0095ff]"
            >
              <option value="all">Semua</option>
              <option value="in_progress">Sedang Dikerjakan</option>
              <option value="submitted">Test Selesai</option>
              <option value="login">Login</option>
              <option value="admin_finished">Tes Diselesaikan Admin</option>
            </select>

            <button
              type="button"
              onClick={handleApplyFilter}
              className="px-6 py-2 bg-[#0095ff] hover:bg-[#0080e0] text-white text-xs font-semibold rounded-md shadow-xs transition cursor-pointer whitespace-nowrap shrink-0"
            >
              Apply
            </button>
          </div>
        </div>
      </div>

      {/* Main White Card with Search & Table */}
      <div className="bg-white rounded-md border border-slate-200/80 shadow-xs p-5 space-y-4">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search by Username atau Nama Peserta"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-md text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#0095ff]"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#f1f4f8] text-slate-700 font-bold text-[12px] border-b border-slate-200">
                <th className="py-3 px-4 w-12">No</th>
                <th className="py-3 px-4 border-l border-white">
                  <button
                    type="button"
                    onClick={() => handleSort('username')}
                    className="inline-flex items-center justify-between w-full gap-2 text-left cursor-pointer"
                  >
                    <span>Username</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                </th>
                <th className="py-3 px-4 border-l border-white">
                  <button
                    type="button"
                    onClick={() => handleSort('full_name')}
                    className="inline-flex items-center justify-between w-full gap-2 text-left cursor-pointer"
                  >
                    <span>Nama Peserta</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                </th>
                <th className="py-3 px-4 border-l border-white">
                  <button
                    type="button"
                    onClick={() => handleSort('sub_test')}
                    className="inline-flex items-center justify-between w-full gap-2 text-left cursor-pointer"
                  >
                    <span>Sub Test Terakhir</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                </th>
                <th className="py-3 px-4 border-l border-white text-center">
                  <button
                    type="button"
                    onClick={() => handleSort('status')}
                    className="inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Status Test</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                </th>
                <th className="py-3 px-4 border-l border-white text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    Tidak ada peserta dengan status tes tersebut.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, idx) => (
                  <tr key={row.student.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 px-4 font-mono tabular-nums text-slate-600">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-4 border-l border-slate-100 font-mono tabular-nums text-slate-700">
                      {row.username}
                    </td>
                    <td className="py-3.5 px-4 border-l border-slate-100 text-slate-800 font-medium">
                      {row.student.full_name}
                    </td>
                    <td className="py-3.5 px-4 border-l border-slate-100 text-slate-700">
                      {row.subTestName}
                    </td>
                    <td className="py-3 px-4 border-l border-slate-100 text-center">
                      {renderStatusBadge(row.statusKey)}
                    </td>
                    <td className="py-3.5 px-4 border-l border-slate-100 text-center">
                      {row.statusKey === 'in_progress' && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmModal({ type: 'force_submit', row })}
                            className="px-2.5 py-1 bg-[#0095ff] hover:bg-[#0080e0] text-white rounded text-[11px] font-semibold transition whitespace-nowrap cursor-pointer"
                          >
                            Selesaikan
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmModal({ type: 'reset', row })}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[11px] font-semibold transition whitespace-nowrap cursor-pointer"
                          >
                            Reset
                          </button>
                        </div>
                      )}
                      {(row.statusKey === 'submitted' || row.statusKey === 'admin_finished') && (
                        <button
                          type="button"
                          onClick={() => setConfirmModal({ type: 'reset', row })}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[11px] font-semibold transition whitespace-nowrap cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div
                className={`p-2 rounded-lg shrink-0 ${
                  confirmModal.type === 'reset'
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-blue-100 text-[#0095ff]'
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {confirmModal.type === 'reset'
                    ? 'Konfirmasi Reset Login Peserta'
                    : 'Konfirmasi Tes Diselesaikan Admin'}
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {confirmModal.type === 'reset'
                    ? `Anda akan membuka kunci login untuk ${confirmModal.row.student.full_name} (${confirmModal.row.username}). Siswa dapat login kembali di perangkat ujian.`
                    : `Sesi pengerjaan atas nama ${confirmModal.row.student.full_name} akan ditutup dan ditandai sebagai Tes Diselesaikan Admin.`}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="px-3.5 py-1.5 rounded-md border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() =>
                  confirmModal.type === 'reset'
                    ? handleResetLogin(confirmModal.row)
                    : handleForceSubmit(confirmModal.row)
                }
                className="px-3.5 py-1.5 rounded-md text-xs font-bold text-white bg-[#0095ff] hover:bg-[#0080e0]"
              >
                {confirmModal.type === 'reset' ? 'Ya, Reset Login' : 'Ya, Selesaikan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

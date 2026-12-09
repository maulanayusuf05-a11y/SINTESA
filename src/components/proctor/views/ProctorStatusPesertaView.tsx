import React, { useEffect, useState } from 'react';
import { useAuth } from '../../../contexts/AuthContext';
import { tenantStore, generateUuid } from '../../../lib/supabase';
import { schoolAdminStore } from '../../../lib/schoolAdminStore';
import { proctorStore } from '../../../lib/proctorStore';
import { ExamSession, Student } from '../../../types/database';
import {
  Activity,
  CheckCircle2,
  Clock,
  RefreshCw,
  RotateCcw,
  Search,
  Square,
  AlertTriangle,
  Users,
} from 'lucide-react';

interface ProctorStatusPesertaViewProps {
  schoolId: string;
  onToast: (msg: string) => void;
  onSuccessModal?: (message: string, title?: string) => void;
}

interface MergedParticipantRow {
  student: Student;
  session: ExamSession | null;
  roomLabel: string;
  sessionSlotLabel: string;
  seatNumber: string;
  status: 'not_started' | 'in_progress' | 'submitted' | 'graded';
  answeredCount: number;
  totalQuestions: number;
  remainingSeconds: number;
}

const formatSeconds = (secs: number): string => {
  const safe = Math.max(0, Math.floor(secs));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

export const ProctorStatusPesertaView: React.FC<ProctorStatusPesertaViewProps> = ({
  schoolId,
  onToast,
  onSuccessModal,
}) => {
  const { user, syncAllFromSupabase } = useAuth();

  const exams = tenantStore.getExams(schoolId);
  const classes = tenantStore.getClasses(schoolId);
  const sessionSlots = schoolAdminStore.getSessionSlots(schoolId);

  const defaultExam =
    exams.find((e) => e.status === 'ongoing') ||
    exams.find((e) => e.status === 'scheduled') ||
    exams[0] ||
    null;

  const [selectedExamId, setSelectedExamId] = useState<string>(defaultExam?.id || '');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [slotFilter, setSlotFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const [students, setStudents] = useState<Student[]>(() => tenantStore.getStudents(schoolId));
  const [sessions, setSessions] = useState<ExamSession[]>(() =>
    tenantStore.getSessions(schoolId)
  );
  const [allocations, setAllocations] = useState(() =>
    schoolAdminStore.getParticipantAllocations(schoolId)
  );

  const [confirmModal, setConfirmModal] = useState<{
    type: 'reset' | 'force_submit';
    row: MergedParticipantRow;
  } | null>(null);

  const selectedExam = exams.find((e) => e.id === selectedExamId) || exams[0] || null;
  const effectiveExamId = selectedExam?.id || '';

  const refreshData = async (syncCloud = false) => {
    setIsRefreshing(true);
    try {
      if (syncCloud) {
        await syncAllFromSupabase();
      }
      setStudents(tenantStore.getStudents(schoolId));
      setSessions(tenantStore.getSessions(schoolId));
      setAllocations(schoolAdminStore.getParticipantAllocations(schoolId));
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      refreshData(true);
    }, 8000);
    return () => clearInterval(timer);
  }, [autoRefresh, schoolId]);

  const examBanks = tenantStore.getQuestionBanks(schoolId);
  const bankTotalQuestions = selectedExam
    ? examBanks.find((b) => b.id === selectedExam.question_bank_id)?.total_questions || 0
    : 0;

  // Merge registered students + sessions + room allocations for the selected exam
  const mergedRows: MergedParticipantRow[] = students
    .filter((st) => st.is_active !== false)
    .map((student) => {
      const session =
        sessions.find(
          (s) =>
            s.student_id === student.id &&
            (!effectiveExamId || s.exam_id === effectiveExamId)
        ) || null;
      const alloc =
        allocations.find(
          (a) =>
            a.student_id === student.id &&
            (!effectiveExamId || a.exam_id === effectiveExamId)
        ) || null;

      const status = session?.status || 'not_started';
      const totalQ =
        session?.total_questions && session.total_questions > 0
          ? session.total_questions
          : bankTotalQuestions;
      const answered = session?.answered_count || 0;
      const remSec =
        session?.remaining_seconds ??
        (selectedExam ? selectedExam.duration_minutes * 60 : 3600);

      return {
        student,
        session,
        roomLabel: alloc?.room_name || '-',
        sessionSlotLabel: alloc?.session_name || '-',
        seatNumber: alloc?.seat_number || '-',
        status,
        answeredCount: answered,
        totalQuestions: totalQ,
        remainingSeconds: remSec,
      };
    });

  const filteredRows = mergedRows.filter((row) => {
    const q = searchTerm.toLowerCase().trim();
    const matchQuery =
      !q ||
      row.student.full_name.toLowerCase().includes(q) ||
      row.student.nisn.toLowerCase().includes(q) ||
      (row.student.class_name || '').toLowerCase().includes(q);

    const matchClass = classFilter === 'all' || row.student.class_id === classFilter;
    const matchSlot =
      slotFilter === 'all' ||
      row.sessionSlotLabel.toLowerCase().includes(slotFilter.toLowerCase());
    const matchStatus =
      statusFilter === 'all' ||
      (statusFilter === 'submitted'
        ? row.status === 'submitted' || row.status === 'graded'
        : row.status === statusFilter);

    return matchQuery && matchClass && matchSlot && matchStatus;
  });

  const handleResetLogin = (row: MergedParticipantRow) => {
    const targetSession: ExamSession = row.session
      ? {
          ...row.session,
          status: 'not_started',
          ip_address: undefined,
          browser_info: undefined,
          remaining_seconds:
            row.session.remaining_seconds > 0
              ? row.session.remaining_seconds
              : (selectedExam?.duration_minutes || 60) * 60,
        }
      : {
          id: generateUuid(),
          school_id: schoolId,
          exam_id: effectiveExamId,
          student_id: row.student.id,
          student_name: row.student.full_name,
          student_nisn: row.student.nisn,
          class_name: row.student.class_name,
          status: 'not_started',
          remaining_seconds: (selectedExam?.duration_minutes || 60) * 60,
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
      exam_id: effectiveExamId,
      exam_title: selectedExam?.title || '-',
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
      onSuccessModal(`Reset login untuk ${row.student.full_name} berhasil. Peserta dapat login kembali.`);
    } else {
      onToast(
        `Reset login untuk ${row.student.full_name} berhasil. Peserta dapat login kembali.`
      );
    }
  };

  const handleForceSubmit = (row: MergedParticipantRow) => {
    const targetSession: ExamSession = row.session
      ? {
          ...row.session,
          status: 'submitted',
          finished_at: new Date().toISOString(),
          remaining_seconds: 0,
        }
      : {
          id: generateUuid(),
          school_id: schoolId,
          exam_id: effectiveExamId,
          student_id: row.student.id,
          student_name: row.student.full_name,
          student_nisn: row.student.nisn,
          class_name: row.student.class_name,
          status: 'submitted',
          finished_at: new Date().toISOString(),
          remaining_seconds: 0,
          answered_count: 0,
          total_questions: bankTotalQuestions,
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
      onSuccessModal(`Status peserta ${row.student.full_name} berhasil ditandai Selesai.`);
    } else {
      onToast(`Status peserta ${row.student.full_name} ditandai Selesai.`);
    }
  };

  const countInProgress = mergedRows.filter((r) => r.status === 'in_progress').length;
  const countSubmitted = mergedRows.filter(
    (r) => r.status === 'submitted' || r.status === 'graded'
  ).length;
  const countNotStarted = mergedRows.filter((r) => r.status === 'not_started').length;

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-md border border-slate-200/90 shadow-xs p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h1 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#0095ff]" />
              <span>List Status Peserta Ujian</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau status pengerjaan peserta secara langsung, sisa waktu, progres jawaban, dan lakukan tindakan reset atau selesai paksa.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="rounded border-slate-400"
              />
              <span>Auto-Segarkan (8 dtk)</span>
            </label>
            <button
              type="button"
              onClick={() => refreshData(true)}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0095ff] hover:bg-[#0080e0] text-white rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>Segarkan</span>
            </button>
          </div>
        </div>

        {/* Summary & Filters */}
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-white p-3 rounded-lg border border-slate-200 flex items-center justify-between">
              <span className="text-slate-600 font-medium">Total Peserta</span>
              <span className="font-black text-slate-900 text-base tabular-nums">
                {mergedRows.length}
              </span>
            </div>
            <div className="bg-white p-3 rounded-lg border border-slate-200 flex items-center justify-between">
              <span className="text-slate-600 font-medium">Sedang Tes</span>
              <span className="font-black text-emerald-700 text-base tabular-nums">
                {countInProgress}
              </span>
            </div>
            <div className="bg-white p-3 rounded-lg border border-slate-200 flex items-center justify-between">
              <span className="text-slate-600 font-medium">Tes Selesai</span>
              <span className="font-black text-blue-700 text-base tabular-nums">
                {countSubmitted}
              </span>
            </div>
            <div className="bg-white p-3 rounded-lg border border-slate-200 flex items-center justify-between">
              <span className="text-slate-600 font-medium">Belum Mulai</span>
              <span className="font-black text-amber-700 text-base tabular-nums">
                {countNotStarted}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
            <select
              value={effectiveExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg font-semibold text-slate-800"
            >
              {exams.length === 0 ? (
                <option value="">Belum ada paket ujian</option>
              ) : (
                exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title}
                  </option>
                ))
              )}
            </select>

            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-700"
            >
              <option value="all">Semua Kelas</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={slotFilter}
              onChange={(e) => setSlotFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-700"
            >
              <option value="all">Semua Kelompok / Sesi</option>
              {sessionSlots.map((slot) => (
                <option key={slot.id} value={slot.name}>
                  {slot.name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-700"
            >
              <option value="all">Semua Status Tes</option>
              <option value="in_progress">Sedang Tes</option>
              <option value="submitted">Tes Selesai</option>
              <option value="not_started">Belum Mulai</option>
            </select>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Cari NISN / Nama..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
              />
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#e9ecef] text-slate-700 font-bold text-[12px]">
                <th className="py-3 px-3 rounded-l-md w-12">No</th>
                <th className="py-3 px-3">Username / NISN</th>
                <th className="py-3 px-3">Nama Peserta</th>
                <th className="py-3 px-3">Kelompok / Ruang</th>
                <th className="py-3 px-3 w-40">Progres Soal</th>
                <th className="py-3 px-3">Sisa Waktu</th>
                <th className="py-3 px-3">Status Peserta</th>
                <th className="py-3 px-3 rounded-r-md text-right">Aksi Proktor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    <Users className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                    Tidak ada peserta yang sesuai dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, idx) => {
                  const pct =
                    row.totalQuestions > 0
                      ? Math.min(100, Math.round((row.answeredCount / row.totalQuestions) * 100))
                      : 0;
                  return (
                    <tr key={row.student.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums font-semibold text-slate-800">
                        {row.student.nisn}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{row.student.full_name}</div>
                        <div className="text-[11px] text-slate-500">
                          {row.student.class_name || '-'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-800">{row.sessionSlotLabel}</div>
                        <div className="text-[11px] text-slate-500">
                          {row.roomLabel} {row.seatNumber !== '-' ? `· Kursi ${row.seatNumber}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums mb-1">
                          <span className="font-semibold text-slate-700">
                            {row.answeredCount}/{row.totalQuestions || '-'}
                          </span>
                          <span className="text-slate-500">{pct}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              row.status === 'submitted' || row.status === 'graded'
                                ? 'bg-blue-600'
                                : 'bg-emerald-600'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-slate-800">
                        {row.status === 'submitted' || row.status === 'graded'
                          ? '00:00'
                          : formatSeconds(row.remainingSeconds)}
                      </td>
                      <td className="py-2.5 px-3">
                        {row.status === 'in_progress' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold whitespace-nowrap">
                            <Clock className="w-3 h-3" />
                            <span>Sedang Tes</span>
                          </span>
                        ) : row.status === 'submitted' || row.status === 'graded' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold whitespace-nowrap">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Tes Selesai</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-semibold whitespace-nowrap">
                            Belum Mulai
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmModal({ type: 'reset', row })}
                            disabled={!row.session && row.status === 'not_started'}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-semibold transition whitespace-nowrap shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                            title="Reset status login siswa"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Reset Login</span>
                          </button>
                          {row.status === 'in_progress' && (
                            <button
                              type="button"
                              onClick={() => setConfirmModal({ type: 'force_submit', row })}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-semibold transition whitespace-nowrap shrink-0"
                              title="Tandai selesai paksa"
                            >
                              <Square className="w-3 h-3" />
                              <span>Selesaikan</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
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
                    : 'bg-rose-100 text-rose-700'
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {confirmModal.type === 'reset'
                    ? 'Konfirmasi Reset Login Peserta'
                    : 'Konfirmasi Selesaikan Tes Paksa'}
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {confirmModal.type === 'reset'
                    ? `Anda akan membuka kunci login untuk ${confirmModal.row.student.full_name} (${confirmModal.row.student.nisn}). Siswa dapat login kembali di perangkat ujian.`
                    : `Sesi pengerjaan atas nama ${confirmModal.row.student.full_name} akan ditutup dan ditandai sebagai Tes Selesai.`}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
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
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold text-white ${
                  confirmModal.type === 'reset'
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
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

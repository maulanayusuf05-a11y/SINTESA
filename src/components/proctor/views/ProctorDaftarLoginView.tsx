import React, { useState } from 'react';
import { useAuth } from '../../../contexts/AuthContext';
import { tenantStore } from '../../../lib/supabase';
import { schoolAdminStore } from '../../../lib/schoolAdminStore';
import { proctorStore } from '../../../lib/proctorStore';
import { ExamSession, Student } from '../../../types/database';
import { LogIn, Search, RefreshCw, Unlock, Lock, CheckCircle2, Clock } from 'lucide-react';

interface ProctorDaftarLoginViewProps {
  schoolId: string;
  onToast: (msg: string) => void;
  onSuccessModal?: (message: string, title?: string) => void;
}

export const ProctorDaftarLoginView: React.FC<ProctorDaftarLoginViewProps> = ({
  schoolId,
  onToast,
  onSuccessModal,
}) => {
  const { user, syncAllFromSupabase } = useAuth();

  const exams = tenantStore.getExams(schoolId);
  const defaultExam =
    exams.find((e) => e.status === 'ongoing') ||
    exams.find((e) => e.status === 'scheduled') ||
    exams[0] ||
    null;

  const [selectedExamId, setSelectedExamId] = useState<string>(defaultExam?.id || '');
  const [loginFilter, setLoginFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const [students, setStudents] = useState<Student[]>(() => tenantStore.getStudents(schoolId));
  const [sessions, setSessions] = useState<ExamSession[]>(() =>
    tenantStore.getSessions(schoolId)
  );
  const allocations = schoolAdminStore.getParticipantAllocations(schoolId);

  const selectedExam = exams.find((e) => e.id === selectedExamId) || exams[0] || null;
  const effectiveExamId = selectedExam?.id || '';

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await syncAllFromSupabase();
      setStudents(tenantStore.getStudents(schoolId));
      setSessions(tenantStore.getSessions(schoolId));
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleUnlockSession = (session: ExamSession) => {
    const updated: ExamSession = {
      ...session,
      status: 'not_started',
      ip_address: undefined,
      browser_info: undefined,
      remaining_seconds:
        session.remaining_seconds > 0
          ? session.remaining_seconds
          : (selectedExam?.duration_minutes || 60) * 60,
    };
    tenantStore.updateSession(updated);
    proctorStore.addResetRequest({
      school_id: schoolId,
      session_id: session.id,
      student_id: session.student_id,
      student_name: session.student_name || 'Peserta',
      student_nisn: session.student_nisn || '-',
      class_name: session.class_name || '-',
      exam_id: session.exam_id,
      exam_title: selectedExam?.title || '-',
      reason: 'Lepas kunci sesi dari Daftar Login',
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
      action: 'UNLOCK_LOGIN_SESSION',
      entity_type: 'EXAM_SESSION',
      entity_id: session.id,
      details: { student_name: session.student_name, student_nisn: session.student_nisn },
    });

    setSessions(tenantStore.getSessions(schoolId));
    if (onSuccessModal) {
      onSuccessModal(`Kunci login ${session.student_name || 'peserta'} dilepas. Peserta dapat masuk kembali.`);
    } else {
      onToast(`Kunci login ${session.student_name || 'peserta'} dilepas. Peserta dapat masuk kembali.`);
    }
  };

  const rows = students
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

      const loginState: 'locked' | 'finished' | 'ready' =
        session?.status === 'in_progress'
          ? 'locked'
          : session?.status === 'submitted' || session?.status === 'graded'
          ? 'finished'
          : 'ready';

      return {
        student,
        session,
        alloc,
        loginState,
      };
    })
    .filter((row) => {
      const q = searchTerm.toLowerCase().trim();
      const matchSearch =
        !q ||
        row.student.full_name.toLowerCase().includes(q) ||
        row.student.nisn.toLowerCase().includes(q) ||
        (row.session?.ip_address || '').toLowerCase().includes(q);
      const matchFilter = loginFilter === 'all' || row.loginState === loginFilter;
      return matchSearch && matchFilter;
    });

  const lockedCount = rows.filter((r) => r.loginState === 'locked').length;
  const finishedCount = rows.filter((r) => r.loginState === 'finished').length;
  const readyCount = rows.filter((r) => r.loginState === 'ready').length;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-md border border-slate-200/90 shadow-xs p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h1 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <LogIn className="w-4 h-4 text-[#0095ff]" />
              <span>List Daftar Login Peserta</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau riwayat login, alamat IP komputer klien, perangkat browser, dan penguncian sesi aktif peserta.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0095ff] hover:bg-[#0080e0] text-white rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Segarkan</span>
          </button>
        </div>

        {/* Summary & Filters */}
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="bg-white p-3 rounded-lg border border-slate-200 flex items-center justify-between">
              <span className="text-slate-600 font-medium">Sedang Login (Terkunci)</span>
              <span className="font-black text-amber-700 text-base tabular-nums">
                {lockedCount}
              </span>
            </div>
            <div className="bg-white p-3 rounded-lg border border-slate-200 flex items-center justify-between">
              <span className="text-slate-600 font-medium">Sudah Selesai</span>
              <span className="font-black text-blue-700 text-base tabular-nums">
                {finishedCount}
              </span>
            </div>
            <div className="bg-white p-3 rounded-lg border border-slate-200 flex items-center justify-between">
              <span className="text-slate-600 font-medium">Siap Login / Belum Masuk</span>
              <span className="font-black text-emerald-700 text-base tabular-nums">
                {readyCount}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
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
              value={loginFilter}
              onChange={(e) => setLoginFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-700"
            >
              <option value="all">Semua Status Login</option>
              <option value="locked">Sedang Login (Terkunci)</option>
              <option value="finished">Sudah Selesai</option>
              <option value="ready">Belum Login / Siap Masuk</option>
            </select>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Cari Nama, NISN, atau IP..."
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
                <th className="py-3 px-3">Nama Peserta &amp; Ruang</th>
                <th className="py-3 px-3">Waktu Login</th>
                <th className="py-3 px-3">IP Klien</th>
                <th className="py-3 px-3">Perangkat / Browser</th>
                <th className="py-3 px-3">Status Kunci Sesi</th>
                <th className="py-3 px-3 rounded-r-md text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    Tidak ada data login peserta untuk ditampilkan.
                  </td>
                </tr>
              ) : (
                rows.map((row, idx) => (
                  <tr key={row.student.id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-slate-900">
                      {row.student.nisn}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">{row.student.full_name}</div>
                      <div className="text-[11px] text-slate-500">
                        {row.student.class_name || '-'}
                        {row.alloc ? ` · ${row.alloc.room_name}` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600">
                      {row.session?.started_at
                        ? new Date(row.session.started_at).toLocaleString('id-ID', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '-'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600">
                      {row.session?.ip_address || '-'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 max-w-[180px] truncate">
                      {row.session?.browser_info || '-'}
                    </td>
                    <td className="py-2.5 px-3">
                      {row.loginState === 'locked' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold whitespace-nowrap">
                          <Lock className="w-3 h-3" />
                          <span>Sedang Login (Terkunci)</span>
                        </span>
                      ) : row.loginState === 'finished' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold whitespace-nowrap">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Selesai</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-semibold whitespace-nowrap">
                          <Clock className="w-3 h-3" />
                          <span>Siap Login</span>
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {row.session && row.loginState !== 'ready' ? (
                        <button
                          type="button"
                          onClick={() => handleUnlockSession(row.session!)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-semibold transition whitespace-nowrap shrink-0"
                        >
                          <Unlock className="w-3 h-3" />
                          <span>Lepas Kunci</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">-</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

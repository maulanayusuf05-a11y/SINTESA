import React, { useState } from 'react';
import { useAuth } from '../../../contexts/AuthContext';
import { tenantStore, generateUuid } from '../../../lib/supabase';
import { proctorStore, ResetLoginRequest } from '../../../lib/proctorStore';
import { ExamSession, Student } from '../../../types/database';
import {
  RotateCcw,
  CheckCircle2,
  XCircle,
  Search,
  Plus,
  Clock,
  ShieldAlert,
} from 'lucide-react';

interface ProctorRequestResetViewProps {
  schoolId: string;
  onRequestsChanged?: () => void;
  onToast: (msg: string) => void;
  onSuccessModal?: (message: string, title?: string) => void;
}

const RESET_REASONS = [
  'Browser Crash / Aplikasi Hang',
  'Mati Listrik / Perangkat Mati Mendadak',
  'Koneksi Jaringan Terputus',
  'Pindah Komputer / Perangkat Klien',
  'Salah Login / Sesi Terkunci',
];

export const ProctorRequestResetView: React.FC<ProctorRequestResetViewProps> = ({
  schoolId,
  onRequestsChanged,
  onToast,
  onSuccessModal,
}) => {
  const { user } = useAuth();

  const exams = tenantStore.getExams(schoolId);
  const students = tenantStore.getStudents(schoolId);
  const defaultExam =
    exams.find((e) => e.status === 'ongoing') ||
    exams.find((e) => e.status === 'scheduled') ||
    exams[0] ||
    null;

  const [selectedExamId, setSelectedExamId] = useState<string>(defaultExam?.id || '');
  const [sessions, setSessions] = useState<ExamSession[]>(() =>
    tenantStore.getSessions(schoolId)
  );
  const [requests, setRequests] = useState<ResetLoginRequest[]>(() =>
    proctorStore.getResetRequests(schoolId)
  );

  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [resetReason, setResetReason] = useState<string>(RESET_REASONS[0]);
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Manual request form state
  const [manualStudentId, setManualStudentId] = useState<string>(students[0]?.id || '');
  const [manualReason, setManualReason] = useState<string>(RESET_REASONS[0]);

  const selectedExam = exams.find((e) => e.id === selectedExamId) || exams[0] || null;
  const effectiveExamId = selectedExam?.id || '';

  const lockedSessions = sessions.filter((s) => {
    const matchExam = !effectiveExamId || s.exam_id === effectiveExamId;
    const matchLocked = s.status === 'in_progress' || s.status === 'submitted';
    const q = searchTerm.toLowerCase().trim();
    const matchQuery =
      !q ||
      (s.student_name || '').toLowerCase().includes(q) ||
      (s.student_nisn || '').toLowerCase().includes(q);
    return matchExam && matchLocked && matchQuery;
  });

  const performResetForSession = (session: ExamSession, reasonText: string) => {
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
      exam_title: selectedExam?.title || 'Paket Ujian',
      reason: reasonText,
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
      action: 'RESET_LOGIN_BATCH',
      entity_type: 'EXAM_SESSION',
      entity_id: session.id,
      details: {
        student_name: session.student_name,
        student_nisn: session.student_nisn,
        reason: reasonText,
      },
    });
  };

  const toggleSelectStudent = (studentId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  const toggleSelectAll = () => {
    if (selectedStudentIds.length === lockedSessions.length && lockedSessions.length > 0) {
      setSelectedStudentIds([]);
    } else {
      setSelectedStudentIds(lockedSessions.map((s) => s.student_id));
    }
  };

  const handleResetSelected = () => {
    if (selectedStudentIds.length === 0) {
      onToast('Centang minimal 1 peserta yang ingin di-reset login.');
      return;
    }
    const targets = lockedSessions.filter((s) => selectedStudentIds.includes(s.student_id));
    targets.forEach((sess) => performResetForSession(sess, resetReason));

    setSessions(tenantStore.getSessions(schoolId));
    setRequests(proctorStore.getResetRequests(schoolId));
    setSelectedStudentIds([]);
    onRequestsChanged?.();
    if (onSuccessModal) {
      onSuccessModal(`${targets.length} peserta berhasil di-reset login (${resetReason}).`);
    } else {
      onToast(`${targets.length} peserta berhasil di-reset login (${resetReason}).`);
    }
  };

  const handleResetSingle = (sess: ExamSession) => {
    performResetForSession(sess, resetReason);
    setSessions(tenantStore.getSessions(schoolId));
    setRequests(proctorStore.getResetRequests(schoolId));
    onRequestsChanged?.();
    if (onSuccessModal) {
      onSuccessModal(`Reset login ${sess.student_name || 'peserta'} berhasil diproses.`);
    } else {
      onToast(`Reset login ${sess.student_name || 'peserta'} berhasil diproses.`);
    }
  };

  const handleCreateManualRequest = (e: React.FormEvent) => {
    e.preventDefault();
    const st: Student | undefined = students.find((s) => s.id === manualStudentId);
    if (!st || !selectedExam) {
      onToast('Pilih peserta dan paket ujian terlebih dahulu.');
      return;
    }

    const existingSession = sessions.find(
      (s) => s.student_id === st.id && s.exam_id === selectedExam.id
    );

    proctorStore.addResetRequest({
      school_id: schoolId,
      session_id: existingSession?.id || generateUuid(),
      student_id: st.id,
      student_name: st.full_name,
      student_nisn: st.nisn,
      class_name: st.class_name || '-',
      exam_id: selectedExam.id,
      exam_title: selectedExam.title,
      reason: manualReason,
      requested_by: 'Laporan Peserta di Ruang Ujian',
      status: 'pending',
    });

    setRequests(proctorStore.getResetRequests(schoolId));
    onRequestsChanged?.();
    onToast(`Permintaan reset login atas nama ${st.full_name} masuk antrean.`);
  };

  const handleApproveRequest = (req: ResetLoginRequest) => {
    const existingSession = sessions.find(
      (s) => s.id === req.session_id || (s.student_id === req.student_id && s.exam_id === req.exam_id)
    );
    if (existingSession) {
      tenantStore.updateSession({
        ...existingSession,
        status: 'not_started',
        ip_address: undefined,
        browser_info: undefined,
        remaining_seconds:
          existingSession.remaining_seconds > 0
            ? existingSession.remaining_seconds
            : (selectedExam?.duration_minutes || 60) * 60,
      });
    }
    proctorStore.updateResetRequestStatus(req.id, 'approved', user?.full_name || 'Proktor');
    tenantStore.addAuditLog({
      school_id: schoolId,
      user_id: user?.id || 'proctor',
      user_role: 'proctor',
      user_email: user?.email || '',
      action: 'APPROVE_RESET_REQUEST',
      entity_type: 'EXAM_SESSION',
      entity_id: req.session_id,
      details: { student_name: req.student_name, reason: req.reason },
    });

    setSessions(tenantStore.getSessions(schoolId));
    setRequests(proctorStore.getResetRequests(schoolId));
    onRequestsChanged?.();
    if (onSuccessModal) {
      onSuccessModal(`Permintaan reset ${req.student_name} disetujui. Sesi peserta dibuka kembali.`);
    } else {
      onToast(`Permintaan reset ${req.student_name} disetujui. Sesi peserta dibuka kembali.`);
    }
  };

  const handleRejectRequest = (req: ResetLoginRequest) => {
    proctorStore.updateResetRequestStatus(req.id, 'rejected', user?.full_name || 'Proktor');
    setRequests(proctorStore.getResetRequests(schoolId));
    onRequestsChanged?.();
    onToast(`Permintaan reset ${req.student_name} ditolak.`);
  };

  const pendingRequests = requests.filter((r) => r.status === 'pending');

  return (
    <div className="space-y-5">
      {/* 1. Batch Reset Panel (SINTESA Request Reset Peserta) */}
      <div className="bg-white rounded-md border border-slate-200/90 shadow-xs p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h1 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-[#0095ff]" />
              <span>Request Reset Login Peserta</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Centang peserta yang sesi login-nya terkunci akibat gangguan teknis, pilih alasan, lalu klik Reset Login Terpilih.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetSelected}
            disabled={selectedStudentIds.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0095ff] hover:bg-[#0080e0] text-white rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Login Terpilih ({selectedStudentIds.length})</span>
          </button>
        </div>

        {/* Filter & Reason Bar */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Paket Ujian</label>
            <select
              value={effectiveExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-semibold text-slate-800"
            >
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Alasan Reset Login</label>
            <select
              value={resetReason}
              onChange={(e) => setResetReason(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-800"
            >
              {RESET_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Cari Peserta</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Nama atau NISN..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
              />
            </div>
          </div>
        </div>

        {/* Locked / Active Sessions Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#e9ecef] text-slate-700 font-bold text-[12px]">
                <th className="py-3 px-3 rounded-l-md w-10">
                  <input
                    type="checkbox"
                    checked={
                      lockedSessions.length > 0 &&
                      selectedStudentIds.length === lockedSessions.length
                    }
                    onChange={toggleSelectAll}
                    aria-label="Pilih semua peserta"
                  />
                </th>
                <th className="py-3 px-3">NISN / Username</th>
                <th className="py-3 px-3">Nama Peserta</th>
                <th className="py-3 px-3">Kelas</th>
                <th className="py-3 px-3">IP Klien</th>
                <th className="py-3 px-3">Status Sesi</th>
                <th className="py-3 px-3 rounded-r-md text-right">Aksi Cepat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lockedSessions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Tidak ada peserta yang sedang login / terkunci pada paket ujian ini.
                  </td>
                </tr>
              ) : (
                lockedSessions.map((sess) => (
                  <tr key={sess.id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-3">
                      <input
                        type="checkbox"
                        checked={selectedStudentIds.includes(sess.student_id)}
                        onChange={() => toggleSelectStudent(sess.student_id)}
                      />
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-slate-900">
                      {sess.student_nisn || '-'}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">
                      {sess.student_name || '-'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{sess.class_name || '-'}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-600">
                      {sess.ip_address || '-'}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`text-[11px] font-bold ${
                          sess.status === 'in_progress' ? 'text-amber-700' : 'text-blue-700'
                        }`}
                      >
                        {sess.status === 'in_progress'
                          ? 'Sedang Tes (Terkunci)'
                          : 'Selesai Dikirim'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleResetSingle(sess)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-semibold whitespace-nowrap"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Manual Request Ticket + Antrean & Riwayat */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <form
          onSubmit={handleCreateManualRequest}
          className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3.5 text-xs"
        >
          <div className="pb-2.5 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Plus className="w-4 h-4 text-blue-600" />
              <span>Catat Permintaan Reset Peserta</span>
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Catat pengajuan reset dari pengawas ruang atau laporan siswa sebelum menyetujui pembukaan sesi.
            </p>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Pilih Peserta</label>
            <select
              value={manualStudentId}
              onChange={(e) => setManualStudentId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-800"
            >
              {students.length === 0 ? (
                <option value="">Belum ada data siswa</option>
              ) : (
                students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.nisn} - {st.full_name} ({st.class_name || '-'})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Alasan Kendala</label>
            <select
              value={manualReason}
              onChange={(e) => setManualReason(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-800"
            >
              {RESET_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={students.length === 0 || !selectedExam}
            className="w-full py-2 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold transition disabled:opacity-50"
          >
            Ajukan ke Antrean Reset
          </button>
        </form>

        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-blue-600" />
                <span>Antrean &amp; Riwayat Reset Login</span>
              </h2>
              <p className="text-[11px] text-slate-500">
                {pendingRequests.length} permintaan menunggu persetujuan · {requests.length} total catatan
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#e9ecef] text-slate-700 font-bold text-[12px]">
                  <th className="py-2.5 px-3 rounded-l-md">Peserta</th>
                  <th className="py-2.5 px-3">Alasan Kendala</th>
                  <th className="py-2.5 px-3">Waktu</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 rounded-r-md text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      Belum ada pengajuan maupun riwayat reset login di sekolah ini.
                    </td>
                  </tr>
                ) : (
                  requests.slice(0, 15).map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{req.student_name}</div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {req.student_nisn} · {req.class_name}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{req.reason}</td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500">
                        {new Date(req.created_at).toLocaleTimeString('id-ID', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-2.5 px-3">
                        {req.status === 'pending' ? (
                          <span className="inline-flex items-center gap-1 text-amber-700 font-bold">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Menunggu</span>
                          </span>
                        ) : req.status === 'approved' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Di-Reset</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-700 font-bold">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Ditolak</span>
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {req.status === 'pending' ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleApproveRequest(req)}
                              className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                            >
                              Setujui &amp; Reset
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRejectRequest(req)}
                              className="px-2 py-1 rounded border border-slate-300 text-slate-700 hover:bg-slate-100 text-[11px] font-semibold"
                            >
                              Tolak
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-500">
                            {req.resolved_by || '-'}
                          </span>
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
    </div>
  );
};

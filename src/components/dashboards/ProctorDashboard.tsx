import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { tenantStore } from '../../lib/supabase';
import { tkaStore } from '../../lib/tkaStore';
import { ExamSession, ExamToken } from '../../types/database';
import {
  Eye,
  Clock,
  KeyRound,
  CheckCircle,
  RefreshCw,
  Search,
  Wifi,
  Users,
  AlertTriangle,
  ShieldCheck,
} from 'lucide-react';

interface ProctorDashboardProps {
  activeTab: string;
}

export const ProctorDashboard: React.FC<ProctorDashboardProps> = () => {
  const { currentSchool, user, syncAllFromSupabase } = useAuth();
  const schoolId = currentSchool?.id || '';

  const [sessions, setSessions] = useState<ExamSession[]>(() => tenantStore.getSessions(schoolId));
  const [exams, setExams] = useState(() => tenantStore.getExams(schoolId));
  const [tokens, setTokens] = useState<ExamToken[]>(() => tenantStore.getTokens(schoolId));
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    type: 'reset' | 'submit';
    session: ExamSession;
  } | null>(null);

  const activeExam = exams.find((e) => e.status === 'ongoing' || e.status === 'scheduled') || exams[0] || null;
  const centerToken = tkaStore.getActiveToken();
  const currentToken = tokens.find((t) => t.is_active) || null;
  const displayToken = currentToken?.token_code || centerToken?.code || 'BELUM RILIS';

  const refreshMonitoringData = async (syncCloud = false) => {
    setIsRefreshing(true);
    try {
      if (syncCloud) {
        await syncAllFromSupabase();
      }
      setSessions(tenantStore.getSessions(schoolId));
      setExams(tenantStore.getExams(schoolId));
      setTokens(tenantStore.getTokens(schoolId));
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      refreshMonitoringData(true);
    }, 8000);
    return () => clearInterval(timer);
  }, [autoRefresh, schoolId]);

  const showNotice = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(null), 3500);
  };

  // Reset Sesi Siswa jika mengalami kendala teknis (Browser crash, mati lampu, reconnect)
  const handleResetSession = (session: ExamSession) => {
    const updated: ExamSession = {
      ...session,
      status: 'not_started',
      ip_address: undefined,
      browser_info: undefined,
      remaining_seconds: (activeExam?.duration_minutes || 60) * 60,
    };
    tenantStore.updateSession(updated);
    setSessions(tenantStore.getSessions(schoolId));

    tenantStore.addAuditLog({
      school_id: schoolId,
      user_id: user?.id || 'proctor',
      user_role: 'proctor',
      user_email: user?.email || '',
      action: 'RESET_STUDENT_SESSION',
      entity_type: 'EXAM_SESSION',
      entity_id: session.id,
      details: { student_name: session.student_name, student_nisn: session.student_nisn },
    });

    setConfirmAction(null);
    showNotice(`Sesi pengerjaan atas nama ${session.student_name} telah di-reset. Siswa dapat login kembali.`);
  };

  // Paksa kumpulkan ujian jika waktu habis
  const handleForceSubmit = (session: ExamSession) => {
    const updated: ExamSession = {
      ...session,
      status: 'submitted',
      finished_at: new Date().toISOString(),
      remaining_seconds: 0,
    };
    tenantStore.updateSession(updated);
    setSessions(tenantStore.getSessions(schoolId));

    tenantStore.addAuditLog({
      school_id: schoolId,
      user_id: user?.id || 'proctor',
      user_role: 'proctor',
      user_email: user?.email || '',
      action: 'FORCE_SUBMIT_EXAM',
      entity_type: 'EXAM_SESSION',
      entity_id: session.id,
      details: { student_name: session.student_name },
    });

    setConfirmAction(null);
    showNotice(`Jawaban ${session.student_name} berhasil dikumpulkan.`);
  };

  const filteredSessions = sessions.filter((s) => {
    const matchSearch =
      (s.student_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.student_nisn || '').includes(searchTerm) ||
      (s.class_name || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchStatus = statusFilter === 'all' || s.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <div className="space-y-6">
      {actionNotice && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl flex items-center gap-2 text-xs text-emerald-800 shadow-sm">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-semibold">{actionNotice}</span>
        </div>
      )}

      {/* Proctor Header Banner */}
      <div className="bg-gradient-to-r from-amber-700 via-orange-700 to-slate-900 rounded-2xl p-6 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="px-2.5 py-0.5 bg-amber-400/20 text-amber-200 border border-amber-300/30 rounded-md text-[10px] font-bold tracking-wider uppercase">
              Ruang Pengawasan (Proctoring Room)
            </span>
            <span className="text-white/60 text-xs">•</span>
            <span className="text-xs text-amber-200">{currentSchool?.name}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight">
            Pemantauan Progres Ujian Digital
          </h1>
          <p className="text-xs text-amber-100/90 max-w-2xl mt-1">
            Peran pengawas berfokus memantau progres pengerjaan peserta secara langsung, membagikan token sesi, dan melakukan reset login jika terjadi kendala teknis (tanpa akses ke naskah soal maupun kunci jawaban).
          </p>
        </div>

        {/* Live Token Box */}
        <div className="bg-black/30 backdrop-blur-md p-4 rounded-xl border border-white/20 flex items-center gap-3 shrink-0">
          <div className="p-2 bg-amber-500/20 rounded-lg text-amber-300">
            <KeyRound className="w-6 h-6" />
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-200">
              Token Ujian Aktif
            </div>
            <div className="text-2xl font-mono font-black tracking-widest text-white">
              {displayToken}
            </div>
          </div>
        </div>
      </div>

      {/* 4 MONITORING CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Total Peserta Sesi</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-slate-900">{sessions.length} Siswa</div>
          <div className="text-[11px] text-slate-500 mt-1">Tercatat di Ruangan</div>
        </div>

        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Sedang Mengerjakan</span>
            <Wifi className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-emerald-600">
            {sessions.filter((s) => s.status === 'in_progress').length} Siswa
          </div>
          <div className="text-[11px] text-emerald-600 font-medium mt-1">Aktif Berlangsung</div>
        </div>

        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Sudah Selesai</span>
            <CheckCircle className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-slate-900">
            {sessions.filter((s) => s.status === 'submitted' || s.status === 'graded').length} Siswa
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Jawaban Terkirim</div>
        </div>

        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Belum Masuk / Reset</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black text-slate-900">
            {sessions.filter((s) => s.status === 'not_started').length} Siswa
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Menunggu Login</div>
        </div>
      </div>

      {/* LIVE PARTICIPANTS TABLE */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Eye className="w-4 h-4 text-amber-600" />
              Pemantauan Progres Peserta Ujian
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
              <span>{activeExam?.title || 'Belum ada jadwal ujian aktif'}</span>
              <span className="text-slate-300">•</span>
              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                Mode Pengawas Terbatas (Hanya Pantau Progres)
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="Cari nama, NISN, kelas..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="py-1.5 px-2.5 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-500"
            >
              <option value="all">Semua Status</option>
              <option value="in_progress">Sedang Mengerjakan</option>
              <option value="submitted">Sudah Selesai</option>
              <option value="not_started">Belum Masuk</option>
            </select>

            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                autoRefresh
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              {autoRefresh ? 'Auto-Sync Aktif' : 'Auto-Sync Jeda'}
            </button>

            <button
              type="button"
              onClick={() => refreshMonitoringData(true)}
              disabled={isRefreshing}
              className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 disabled:opacity-60 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>Segarkan</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase font-semibold border-y border-slate-200">
              <tr>
                <th className="py-2.5 px-3">NISN &amp; Nama Siswa</th>
                <th className="py-2.5 px-3">Kelas</th>
                <th className="py-2.5 px-3">Status Pengerjaan</th>
                <th className="py-2.5 px-3">Progres Soal</th>
                <th className="py-2.5 px-3">Sisa Waktu</th>
                <th className="py-2.5 px-3">Perangkat</th>
                <th className="py-2.5 px-3 text-right">Tindakan Pengawas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSessions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Belum ada peserta ujian terdaftar pada sesi pemantauan ini.
                  </td>
                </tr>
              ) : (
                filteredSessions.map((sess) => {
                  const answered = sess.answered_count ?? 0;
                  const total = sess.total_questions ?? 0;
                  const pct = total > 0 ? Math.min(100, Math.round((answered / total) * 100)) : 0;

                  return (
                    <tr key={sess.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900">{sess.student_name || 'Siswa'}</div>
                        <div className="text-[11px] font-mono text-slate-500">
                          NISN: <span className="font-semibold text-blue-700">{sess.student_nisn || '-'}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-700 font-medium">
                        {sess.class_name || '-'}
                      </td>
                      <td className="py-3 px-3">
                        {sess.status === 'in_progress' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
                            Sedang Mengerjakan
                          </span>
                        )}
                        {(sess.status === 'submitted' || sess.status === 'graded') && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
                            <CheckCircle className="w-3 h-3 text-blue-600" />
                            Sudah Selesai
                          </span>
                        )}
                        {sess.status === 'not_started' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                            Menunggu Login
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 min-w-[140px]">
                        {total > 0 ? (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-mono font-bold text-slate-700">
                              <span>
                                {answered}/{total} soal
                              </span>
                              <span className="text-blue-700">{pct}%</span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  pct >= 100 ? 'bg-emerald-600' : 'bg-blue-600'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400 text-[11px]">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-slate-700">
                        {sess.status === 'in_progress' ? (
                          <span className="text-emerald-700">
                            {Math.floor(sess.remaining_seconds / 60)}m {sess.remaining_seconds % 60}s
                          </span>
                        ) : sess.status === 'submitted' || sess.status === 'graded' ? (
                          <span className="text-slate-400">00:00</span>
                        ) : (
                          <span className="text-slate-400">Belum Mulai</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-[11px] text-slate-500">
                        <div>{sess.ip_address || '-'}</div>
                        <div className="text-[10px] text-slate-400 truncate max-w-[120px]">
                          {sess.browser_info || 'Belum terdeteksi'}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right space-x-1.5">
                        {sess.status === 'in_progress' && (
                          <>
                            <button
                              type="button"
                              onClick={() => setConfirmAction({ type: 'reset', session: sess })}
                              className="px-2.5 py-1 text-[11px] font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded transition"
                              title="Gunakan jika siswa mengalami kendala perangkat atau terputus"
                            >
                              Reset Login
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmAction({ type: 'submit', session: sess })}
                              className="px-2.5 py-1 text-[11px] font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded transition"
                              title="Kumpulkan sesi ujian siswa secara paksa"
                            >
                              Kumpulkan
                            </button>
                          </>
                        )}
                        {sess.status === 'not_started' && (
                          <span className="text-slate-400 text-[11px]">Menunggu Siswa</span>
                        )}
                        {(sess.status === 'submitted' || sess.status === 'graded') && (
                          <span className="text-emerald-700 text-[11px] font-semibold">Tersimpan Aman</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL KONFIRMASI TINDAKAN PENGAWAS */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-3 text-amber-600">
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  {confirmAction.type === 'reset' ? 'Reset Login Peserta?' : 'Kumpulkan Ujian Siswa?'}
                </h3>
                <p className="text-xs text-slate-500">Konfirmasi tindakan pengawas ruangan.</p>
              </div>
            </div>
            <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-200">
              {confirmAction.type === 'reset'
                ? `Anda akan mereset status login atas nama ${confirmAction.session.student_name} agar siswa dapat login ulang menggunakan token aktif.`
                : `Anda akan mengakhiri sesi ujian ${confirmAction.session.student_name} dan mengirimkan jawaban yang sudah tercatat saat ini.`}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirmAction.type === 'reset') handleResetSession(confirmAction.session);
                  else handleForceSubmit(confirmAction.session);
                }}
                className={`px-4 py-1.5 text-white rounded-lg text-xs font-bold ${
                  confirmAction.type === 'reset'
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {confirmAction.type === 'reset' ? 'Ya, Reset Login' : 'Ya, Kumpulkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

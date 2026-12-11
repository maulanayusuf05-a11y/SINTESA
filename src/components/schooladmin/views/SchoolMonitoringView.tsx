import React, { useEffect, useState } from 'react';
import { tenantStore, generateUuid } from '../../../lib/supabase';
import { schoolAdminStore } from '../../../lib/schoolAdminStore';
import { Exam, ExamSession, ExamToken } from '../../../types/database';
import {
  Activity,
  CheckCircle,
  KeyRound,
  MonitorCheck,
  Play,
  RotateCcw,
  Search,
  ShieldAlert,
  Sliders,
  Square,
  Users,
  DoorOpen,
} from 'lucide-react';

interface SchoolMonitoringViewProps {
  schoolId: string;
  subTab?: string;
}

const normalizeTab = (
  t?: string
): 'monitoring_pelaksanaan' | 'monitoring_peserta' | 'kendali_ujian' => {
  if (t === 'monitoring_peserta' || t === 'monitor') return 'monitoring_peserta';
  if (t === 'kendali_ujian') return 'kendali_ujian';
  return 'monitoring_pelaksanaan';
};

export const SchoolMonitoringView: React.FC<SchoolMonitoringViewProps> = ({
  schoolId,
  subTab = 'monitoring_pelaksanaan',
}) => {
  const [activeSubTab, setActiveSubTab] = useState<
    'monitoring_pelaksanaan' | 'monitoring_peserta' | 'kendali_ujian'
  >(() => normalizeTab(subTab));

  useEffect(() => {
    setActiveSubTab(normalizeTab(subTab));
  }, [subTab]);

  const school = tenantStore.getSchoolById(schoolId) || tenantStore.getSchools()[0];
  const students = tenantStore.getStudents(schoolId);
  const classes = tenantStore.getClasses(schoolId);
  const rooms = schoolAdminStore.getExamRooms(schoolId);
  const sessionSlots = schoolAdminStore.getSessionSlots(schoolId);

  const [exams, setExams] = useState<Exam[]>(() => tenantStore.getExams(schoolId));
  const [tokens, setTokens] = useState<ExamToken[]>(() => tenantStore.getTokens(schoolId));
  const [sessions, setSessions] = useState<ExamSession[]>(() => tenantStore.getSessions(schoolId));

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [tokenCopied, setTokenCopied] = useState(false);
  const [selectedControlExamId, setSelectedControlExamId] = useState<string>(exams[0]?.id || '');

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  const refreshLiveState = () => {
    setExams(tenantStore.getExams(schoolId));
    setTokens(tenantStore.getTokens(schoolId));
    setSessions(tenantStore.getSessions(schoolId));
  };

  const handleCopyToken = (code: string) => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    setTokenCopied(true);
    setTimeout(() => setTokenCopied(false), 2000);
  };

  const handleResetLogin = (session: ExamSession) => {
    const updated: ExamSession = {
      ...session,
      status: 'in_progress',
      finished_at: undefined,
    };
    tenantStore.updateSession(updated);
    setSessions(tenantStore.getSessions(schoolId));
    showToast(
      `Status login peserta ${session.student_name || session.student_nisn || 'siswa'} berhasil di-reset.`
    );
  };

  const handleForceFinishSession = (session: ExamSession) => {
    const updated: ExamSession = {
      ...session,
      status: 'submitted',
      finished_at: new Date().toISOString(),
    };
    tenantStore.updateSession(updated);
    setSessions(tenantStore.getSessions(schoolId));
    showToast(`Sesi ${session.student_name || 'peserta'} ditandai selesai.`);
  };

  const handleChangeExamStatus = (exam: Exam, nextStatus: Exam['status']) => {
    tenantStore.saveExam({ ...exam, status: nextStatus });
    setExams(tenantStore.getExams(schoolId));
    showToast(`Status ujian "${exam.title}" diubah menjadi ${nextStatus.toUpperCase()}.`);
  };

  const handleGenerateSchoolToken = () => {
    const targetExamId = selectedControlExamId || exams[0]?.id;
    if (!targetExamId) {
      showToast('Buat minimal 1 paket ujian sebelum merilis token.');
      return;
    }

    tokens
      .filter((t) => t.exam_id === targetExamId && t.is_active)
      .forEach((oldTok) => {
        tenantStore.saveToken({ ...oldTok, is_active: false });
      });

    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const validUntil = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
    tenantStore.saveToken({
      id: generateUuid(),
      school_id: schoolId,
      exam_id: targetExamId,
      token_code: code,
      valid_until: validUntil,
      created_by: 'school_admin',
      is_active: true,
    });
    setTokens(tenantStore.getTokens(schoolId));
    showToast(
      `Token sesi sekolah "${code}" berhasil dirilis dan langsung tampil di peran Proktor/Pengawas.`
    );
  };

  const handleDeactivateToken = (tok: ExamToken) => {
    tenantStore.saveToken({ ...tok, is_active: false });
    setTokens(tenantStore.getTokens(schoolId));
    showToast(`Token "${tok.token_code}" dinonaktifkan.`);
  };

  const handleResetAllInProgress = () => {
    const targets = sessions.filter((s) => s.status === 'in_progress');
    targets.forEach((s) => {
      tenantStore.updateSession({ ...s, browser_info: 'Reset Massal Admin Sekolah' });
    });
    setSessions(tenantStore.getSessions(schoolId));
    showToast(`${targets.length} sesi aktif disegarkan oleh Admin Sekolah.`);
  };

  const activeSchoolTokens = tokens.filter((t) => t.is_active);
  const inProgressCount = sessions.filter((s) => s.status === 'in_progress').length;
  const completedCount = sessions.filter(
    (s) => s.status === 'submitted' || s.status === 'graded'
  ).length;
  const notStartedCount = Math.max(0, students.length - (inProgressCount + completedCount));

  const filteredSessions = sessions.filter((s) => {
    const matchStatus = statusFilter === 'all' || s.status === statusFilter;
    const matchClass = classFilter === 'all' || s.class_name === classFilter;
    const q = searchTerm.toLowerCase();
    const matchQuery =
      (s.student_name || '').toLowerCase().includes(q) ||
      (s.student_nisn || '').includes(searchTerm);
    return matchStatus && matchClass && matchQuery;
  });

  return (
    <div className="space-y-5">
      {toastMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{toastMessage}</span>
          </div>
          <button onClick={() => setToastMessage(null)} className="text-slate-400 hover:text-slate-600">
            ✕
          </button>
        </div>
      )}

      {/* Scope Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white rounded-2xl p-5 shadow-sm border border-blue-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            {activeSubTab === 'monitoring_peserta' ? (
              <>
                <Activity className="w-5 h-5 text-blue-400" />
                <span>Monitoring Peserta Ujian • {school?.name}</span>
              </>
            ) : activeSubTab === 'kendali_ujian' ? (
              <>
                <Sliders className="w-5 h-5 text-blue-400" />
                <span>Kendali Ujian & Token Sesi • {school?.name}</span>
              </>
            ) : (
              <>
                <MonitorCheck className="w-5 h-5 text-blue-400" />
                <span>Monitoring Pelaksanaan Ujian • {school?.name}</span>
              </>
            )}
          </h1>
          <p className="text-xs text-blue-200 mt-1 max-w-2xl leading-relaxed">
            {activeSubTab === 'monitoring_peserta'
              ? `Pantau progres pengerjaan setiap siswa secara real-time dan lakukan reset login jika terjadi kendala perangkat.`
              : activeSubTab === 'kendali_ujian'
              ? `Aktifkan atau akhiri paket ujian, kelola rilis token sesi lokal sekolah, serta kendalikan sesi peserta.`
              : `Ringkasan kesiapan pelaksanaan ujian, status token sesi sekolah, serta progres per rombel di ${school?.name}.`}
          </p>
        </div>
        <button
          type="button"
          onClick={refreshLiveState}
          className="px-3.5 py-2 bg-white/15 hover:bg-white/25 text-white border border-white/20 rounded-xl text-xs font-bold shrink-0 self-start sm:self-center"
        >
          Muat Ulang Data
        </button>
      </div>

      {/* ==================== 1. MONITORING PELAKSANAAN ==================== */}
      {activeSubTab === 'monitoring_pelaksanaan' && (
        <div className="space-y-5">
          {/* Token Banner Sekolah */}
          <div className="p-6 bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white rounded-2xl space-y-4 shadow-md border border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-300">
                Token Sesi Ujian Sekolah (Dikelola Admin Sekolah)
              </span>
              <span className="px-2.5 py-0.5 bg-emerald-500/20 text-emerald-300 rounded-full text-[10px] font-mono border border-emerald-500/30">
                {activeSchoolTokens[0]
                  ? `Berlaku s/d ${new Date(activeSchoolTokens[0].valid_until).toLocaleTimeString('id-ID')}`
                  : 'Belum Rilis'}
              </span>
            </div>

            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="font-mono text-4xl font-black text-yellow-300 tracking-widest">
                  {activeSchoolTokens[0]?.token_code || 'BELUM RILIS'}
                </div>
                <div className="text-xs text-slate-300 mt-1">
                  {activeSchoolTokens[0] ? (
                    <>
                      Paket Ujian:{' '}
                      <strong className="text-white">
                        {exams.find((e) => e.id === activeSchoolTokens[0].exam_id)?.title || 'Ujian Sekolah'}
                      </strong>{' '}
                      • Berlaku s/d{' '}
                      {new Date(activeSchoolTokens[0].valid_until).toLocaleTimeString('id-ID')} WIB
                    </>
                  ) : (
                    'Silakan pilih paket ujian lalu tekan "Rilis Token Baru" agar peserta dapat masuk ruang ujian.'
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedControlExamId || exams[0]?.id || ''}
                  onChange={(e) => setSelectedControlExamId(e.target.value)}
                  className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs text-white"
                >
                  {exams.length === 0 ? (
                    <option value="">Belum ada ujian</option>
                  ) : (
                    exams.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.title}
                      </option>
                    ))
                  )}
                </select>
                <button
                  type="button"
                  onClick={handleGenerateSchoolToken}
                  disabled={exams.length === 0}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition shadow-sm"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Rilis Token Baru</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyToken(activeSchoolTokens[0]?.token_code || '')}
                  disabled={!activeSchoolTokens[0]?.token_code}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition shadow-sm"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{tokenCopied ? 'Tersalin!' : 'Salin Token'}</span>
                </button>
              </div>
            </div>

            {activeSchoolTokens.length > 0 && (
              <div className="pt-3 border-t border-slate-800/80 text-xs">
                <div className="text-[11px] font-semibold text-blue-200 mb-2">
                  Daftar Token Sesi Aktif Sekolah ({activeSchoolTokens.length}):
                </div>
                <div className="flex flex-wrap gap-2">
                  {activeSchoolTokens.map((tok) => {
                    const examTitle = exams.find((e) => e.id === tok.exam_id)?.title;
                    return (
                      <div
                        key={tok.id}
                        className="px-2.5 py-1 bg-white/10 border border-white/20 rounded-lg flex items-center gap-2"
                      >
                        <span className="font-mono font-bold text-amber-300">{tok.token_code}</span>
                        {examTitle && (
                          <span className="text-[10px] text-slate-300 max-w-[140px] truncate">
                            ({examTitle})
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeactivateToken(tok)}
                          className="text-[10px] text-rose-300 hover:text-rose-200 font-semibold"
                          title="Tutup token ini"
                        >
                          Tutup
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* KPI Pelaksanaan */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Total Peserta</div>
              <div className="text-xl font-black text-slate-900 mt-0.5">{students.length} Siswa</div>
              <div className="text-[10px] text-slate-500 mt-0.5">{classes.length} Rombel aktif</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-blue-600 uppercase">Sedang Mengerjakan</div>
              <div className="text-xl font-black text-blue-700 mt-0.5">{inProgressCount} Siswa</div>
              <div className="text-[10px] text-blue-600 mt-0.5">Sesi aktif berlangsung</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-emerald-600 uppercase">Selesai Mengirim</div>
              <div className="text-xl font-black text-emerald-700 mt-0.5">{completedCount} Siswa</div>
              <div className="text-[10px] text-emerald-600 mt-0.5">Jawaban tersimpan</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-indigo-600 uppercase">Ruang & Sesi Siap</div>
              <div className="text-xl font-black text-indigo-700 mt-0.5">
                {rooms.filter((r) => r.is_active).length} Ruang / {sessionSlots.filter((s) => s.is_active).length} Sesi
              </div>
              <div className="text-[10px] text-indigo-600 mt-0.5">Kapasitas operasional</div>
            </div>
          </div>

          {/* Status Paket Ujian */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
            <div className="pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <MonitorCheck className="w-4 h-4 text-blue-600" />
                Status Paket Ujian Sekolah
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Daftar paket ujian yang terdaftar dan status pelaksanaannya saat ini
              </p>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Judul Ujian</th>
                    <th className="py-2.5 px-3">Mata Pelajaran</th>
                    <th className="py-2.5 px-3">Tingkat</th>
                    <th className="py-2.5 px-3">Durasi</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {exams.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        Belum ada paket ujian yang dibuat untuk sekolah ini.
                      </td>
                    </tr>
                  ) : (
                    exams.map((ex) => (
                      <tr key={ex.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-3 font-bold text-slate-900">{ex.title}</td>
                        <td className="py-3 px-3 text-slate-700">{ex.subject_name || '-'}</td>
                        <td className="py-3 px-3 text-slate-600">Kelas {ex.grade_level}</td>
                        <td className="py-3 px-3 text-slate-600">{ex.duration_minutes} Menit</td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              ex.status === 'ongoing'
                                ? 'bg-emerald-100 text-emerald-800'
                                : ex.status === 'completed'
                                ? 'bg-slate-200 text-slate-700'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {ex.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Progres Per Rombel */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" />
              Rekap Peserta per Rombongan Belajar
            </h3>
            {classes.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                Belum ada rombel kelas terdaftar.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                {classes.map((cls) => {
                  const classStudents = students.filter((s) => s.class_id === cls.id);
                  const activeCount = sessions.filter(
                    (sess) => sess.class_name === cls.name && sess.status === 'in_progress'
                  ).length;
                  const doneCount = sessions.filter(
                    (sess) =>
                      sess.class_name === cls.name &&
                      (sess.status === 'submitted' || sess.status === 'graded')
                  ).length;
                  return (
                    <div key={cls.id} className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                      <div className="font-bold text-slate-900 text-sm flex items-center justify-between">
                        <span>{cls.name}</span>
                        <span className="text-[10px] px-2 py-0.5 bg-white border border-slate-200 rounded-full text-slate-600">
                          Kelas {cls.grade_level}
                        </span>
                      </div>
                      <div className="text-slate-600">
                        Total: <strong>{classStudents.length}</strong> siswa
                      </div>
                      <div className="flex items-center gap-3 text-[11px] pt-1">
                        <span className="text-blue-700 font-semibold">Mengerjakan: {activeCount}</span>
                        <span className="text-emerald-700 font-semibold">Selesai: {doneCount}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== 2. MONITORING PESERTA ==================== */}
      {activeSubTab === 'monitoring_peserta' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Belum Mulai</div>
              <div className="text-lg font-black text-slate-800">{notStartedCount} Siswa</div>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-blue-600 uppercase">Sedang Mengerjakan</div>
              <div className="text-lg font-black text-blue-700">{inProgressCount} Siswa</div>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-emerald-600 uppercase">Selesai</div>
              <div className="text-lg font-black text-emerald-700">{completedCount} Siswa</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="relative md:col-span-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Cari nama atau NISN..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                />
              </div>
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
              >
                <option value="all">Semua Rombel / Kelas</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
              >
                <option value="all">Semua Status Pengerjaan</option>
                <option value="in_progress">Sedang Mengerjakan</option>
                <option value="submitted">Selesai (Submitted)</option>
                <option value="graded">Sudah Dinilai (Graded)</option>
                <option value="not_started">Belum Mulai</option>
              </select>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">NISN</th>
                    <th className="py-2.5 px-3">Nama Siswa</th>
                    <th className="py-2.5 px-3">Rombel</th>
                    <th className="py-2.5 px-3">Progres Soal</th>
                    <th className="py-2.5 px-3">Sisa Waktu</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-center">Tindakan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSessions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-400">
                        Belum ada sesi pengerjaan siswa yang sesuai filter.
                      </td>
                    </tr>
                  ) : (
                    filteredSessions.map((sess) => {
                      const minsLeft = Math.max(0, Math.ceil((sess.remaining_seconds || 0) / 60));
                      return (
                        <tr key={sess.id} className="hover:bg-slate-50/80">
                          <td className="py-2.5 px-3 font-mono text-slate-600">{sess.student_nisn || '-'}</td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900">
                            {sess.student_name || 'Peserta'}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">{sess.class_name || '-'}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-700">
                            {typeof sess.answered_count === 'number' && typeof sess.total_questions === 'number'
                              ? `${sess.answered_count} / ${sess.total_questions}`
                              : '-'}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-600">
                            {sess.status === 'submitted' || sess.status === 'graded'
                              ? 'Selesai'
                              : `${minsLeft} Menit`}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                sess.status === 'submitted' || sess.status === 'graded'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : sess.status === 'in_progress'
                                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                  : 'bg-slate-100 text-slate-700 border border-slate-200'
                              }`}
                            >
                              {sess.status === 'submitted'
                                ? 'Selesai'
                                : sess.status === 'graded'
                                ? 'Dinilai'
                                : sess.status === 'in_progress'
                                ? 'Mengerjakan'
                                : 'Belum Mulai'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleResetLogin(sess)}
                                className="px-2.5 py-1 bg-slate-100 hover:bg-amber-50 text-slate-700 hover:text-amber-800 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition"
                                title="Buka kembali / reset login peserta"
                              >
                                <RotateCcw className="w-3 h-3 text-amber-600" />
                                <span>Reset Login</span>
                              </button>
                              {sess.status === 'in_progress' && (
                                <button
                                  type="button"
                                  onClick={() => handleForceFinishSession(sess)}
                                  className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-[11px] font-semibold"
                                  title="Tandai sesi selesai"
                                >
                                  Akhiri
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
        </div>
      )}

      {/* ==================== 3. KENDALI UJIAN ==================== */}
      {activeSubTab === 'kendali_ujian' && (
        <div className="space-y-5">
          {/* Rilis & Kelola Token Sesi Sekolah */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-blue-600" />
                  Kendali Token Sesi Sekolah
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Rilis token akses untuk paket ujian sekolah — token aktif otomatis tampil di halaman Proktor/Pengawas
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedControlExamId}
                  onChange={(e) => setSelectedControlExamId(e.target.value)}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900"
                >
                  {exams.length === 0 ? (
                    <option value="">Belum ada ujian</option>
                  ) : (
                    exams.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.title}
                      </option>
                    ))
                  )}
                </select>
                <button
                  type="button"
                  onClick={handleGenerateSchoolToken}
                  disabled={exams.length === 0}
                  className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Rilis Token Baru</span>
                </button>
              </div>
            </div>

            {activeSchoolTokens.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                Belum ada token sesi mandiri sekolah yang aktif saat ini.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                {activeSchoolTokens.map((tok) => {
                  const examObj = exams.find((e) => e.id === tok.exam_id);
                  return (
                    <div
                      key={tok.id}
                      className="p-4 bg-slate-900 text-white rounded-xl border border-slate-700 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-[10px] text-blue-300 font-semibold truncate max-w-[180px]">
                          {examObj?.title || 'Paket Ujian'}
                        </div>
                        <div className="font-mono text-2xl font-black text-amber-300 tracking-widest mt-0.5">
                          {tok.token_code}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Berlaku s/d {new Date(tok.valid_until).toLocaleTimeString('id-ID')}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyToken(tok.token_code)}
                          className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-[11px] font-bold"
                        >
                          Salin
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeactivateToken(tok)}
                          className="px-2.5 py-1.5 bg-rose-600/90 hover:bg-rose-600 text-white rounded-lg text-[11px] font-bold"
                        >
                          Tutup
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Kendali Status Paket Ujian */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <DoorOpen className="w-4 h-4 text-indigo-600" />
                  Kendali Mulai & Tutup Pelaksanaan Ujian
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Aktifkan status ujian menjadi <strong>Ongoing</strong> saat sesi dimulai dan{' '}
                  <strong>Completed</strong> setelah sesi berakhir
                </p>
              </div>
              <button
                type="button"
                onClick={handleResetAllInProgress}
                className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-xs font-bold flex items-center gap-1.5"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Segarkan Semua Sesi Aktif</span>
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Paket Ujian</th>
                    <th className="py-2.5 px-3">Tingkat & Durasi</th>
                    <th className="py-2.5 px-3">Status Saat Ini</th>
                    <th className="py-2.5 px-3 text-center">Kendali Pelaksanaan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {exams.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-slate-400">
                        Belum ada paket ujian yang dapat dikendalikan.
                      </td>
                    </tr>
                  ) : (
                    exams.map((ex) => (
                      <tr key={ex.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900">{ex.title}</div>
                          <div className="text-[11px] text-slate-500">{ex.subject_name || '-'}</div>
                        </td>
                        <td className="py-3 px-3 text-slate-600">
                          Kelas {ex.grade_level} • {ex.duration_minutes} Menit
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              ex.status === 'ongoing'
                                ? 'bg-emerald-100 text-emerald-800'
                                : ex.status === 'completed'
                                ? 'bg-slate-200 text-slate-700'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {ex.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            {ex.status !== 'ongoing' && (
                              <button
                                type="button"
                                onClick={() => handleChangeExamStatus(ex, 'ongoing')}
                                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold flex items-center gap-1"
                              >
                                <Play className="w-3 h-3" />
                                <span>Mulai Ujian</span>
                              </button>
                            )}
                            {ex.status === 'ongoing' && (
                              <button
                                type="button"
                                onClick={() => handleChangeExamStatus(ex, 'completed')}
                                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[11px] font-bold flex items-center gap-1"
                              >
                                <Square className="w-3 h-3" />
                                <span>Akhiri Ujian</span>
                              </button>
                            )}
                            {ex.status === 'completed' && (
                              <button
                                type="button"
                                onClick={() => handleChangeExamStatus(ex, 'scheduled')}
                                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-semibold"
                              >
                                Jadwalkan Ulang
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

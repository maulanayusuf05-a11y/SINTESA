import React from 'react';
import { useAuth } from '../../../contexts/AuthContext';
import { tenantStore } from '../../../lib/supabase';
import { schoolAdminStore } from '../../../lib/schoolAdminStore';
import { tkaStore } from '../../../lib/tkaStore';
import { proctorStore } from '../../../lib/proctorStore';
import {
  Users,
  MonitorCheck,
  CheckCircle2,
  Clock,
  KeyRound,
  Copy,
  RefreshCw,
  Calendar,
  Megaphone,
  ShieldCheck,
  ArrowRight,
  DoorOpen,
} from 'lucide-react';

export type ProctorMenuKey =
  | 'beranda'
  | 'status_peserta'
  | 'daftar_peserta'
  | 'status_tes'
  | 'request_reset_login'
  | 'daftar_login'
  | 'kelompok_tes'
  | 'laporan_pengolahan';

interface ProctorBerandaViewProps {
  schoolId: string;
  lastSyncTime: string;
  isSyncing: boolean;
  onSync: () => void;
  onNavigate: (menu: ProctorMenuKey) => void;
  onToast: (msg: string) => void;
}

export const ProctorBerandaView: React.FC<ProctorBerandaViewProps> = ({
  schoolId,
  lastSyncTime,
  isSyncing,
  onSync,
  onNavigate,
  onToast,
}) => {
  const { user, currentSchool } = useAuth();

  const students = tenantStore.getStudents(schoolId);
  const exams = tenantStore.getExams(schoolId);
  const sessions = tenantStore.getSessions(schoolId);
  const tokens = tenantStore.getTokens(schoolId);
  const proctors = tenantStore.getProctors(schoolId);
  const assignments = schoolAdminStore.getProctorAssignments(schoolId);
  const schedules = schoolAdminStore.getExamSchedules(schoolId);
  const rooms = schoolAdminStore.getExamRooms(schoolId);
  const sessionSlots = schoolAdminStore.getSessionSlots(schoolId);
  const schoolAnnouncements = schoolAdminStore.getSchoolAnnouncements(schoolId);
  const centerAnnouncements = tkaStore.getAnnouncements();
  const centerToken = tkaStore.getActiveToken();
  const pendingResetCount = proctorStore
    .getResetRequests(schoolId)
    .filter((r) => r.status === 'pending').length;

  const activeExam =
    exams.find((e) => e.status === 'ongoing') ||
    exams.find((e) => e.status === 'scheduled') ||
    exams[0] ||
    null;

  const activeSchoolToken = tokens.find((t) => t.is_active) || null;
  const displayToken = activeSchoolToken?.token_code || centerToken?.code || 'BELUM RILIS';

  const matchedProctor = proctors.find(
    (p) =>
      p.user_id === user?.id ||
      p.full_name.toLowerCase() === (user?.full_name || '').toLowerCase()
  );
  const myAssignments = assignments.filter(
    (a) =>
      (matchedProctor && a.proctor_id === matchedProctor.id) ||
      a.proctor_name.toLowerCase() === (user?.full_name || '').toLowerCase()
  );

  const relevantSessions = activeExam
    ? sessions.filter((s) => s.exam_id === activeExam.id)
    : sessions;

  const inProgressCount = relevantSessions.filter((s) => s.status === 'in_progress').length;
  const submittedCount = relevantSessions.filter(
    (s) => s.status === 'submitted' || s.status === 'graded'
  ).length;
  const registeredCount = students.filter((s) => s.is_active !== false).length;
  const notStartedCount = Math.max(0, registeredCount - (inProgressCount + submittedCount));

  const handleCopyToken = () => {
    if (displayToken === 'BELUM RILIS') {
      onToast('Token belum dirilis. Buka menu Status Tes untuk merilis token.');
      return;
    }
    navigator.clipboard.writeText(displayToken);
    onToast(`Token ujian "${displayToken}" disalin ke clipboard.`);
  };

  return (
    <div className="space-y-5">
      {/* ANBK Server & Identity Header Strip */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="bg-[#1b365d] text-white px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-bold tracking-tight text-white">
              Beranda Proktor / Pengawas Ruang CBT
            </h1>
            <p className="text-xs text-slate-200 mt-0.5">
              {currentSchool?.name || 'Satuan Pendidikan'} • NPSN {currentSchool?.npsn || '-'} •{' '}
              {currentSchool?.city_regency || 'Indonesia'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-200 font-mono tabular-nums whitespace-nowrap">
              Sinkron: {lastSyncTime}
            </span>
            <button
              type="button"
              onClick={onSync}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/15 hover:bg-white/25 text-white rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Menyinkronkan...' : 'Segarkan Data'}</span>
            </button>
          </div>
        </div>

        <div className="p-5 grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Identitas Proktor Bertugas
            </div>
            <div className="text-sm font-bold text-slate-900">
              {matchedProctor?.full_name || user?.full_name || 'Pengawas Ujian'}
            </div>
            <div className="text-slate-600 font-mono">
              NIP: {matchedProctor?.nip || '-'} · Akun: {user?.email || '-'}
            </div>
            <div className="flex items-center gap-1.5 text-emerald-700 font-semibold pt-0.5">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Mode Pengawas Terbatas (Tanpa Akses Soal/Kunci)</span>
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Ujian Aktif & Ruang Bertugas
            </div>
            <div className="text-sm font-bold text-slate-900 truncate">
              {activeExam?.title || 'Belum ada paket ujian aktif'}
            </div>
            <div className="text-slate-600">
              {myAssignments.length > 0
                ? `${myAssignments[0].room_name} · ${myAssignments[0].session_name}`
                : `${rooms.length} Ruang · ${sessionSlots.length} Sesi Terdaftar`}
            </div>
            <div className="text-slate-500">
              Status Paket:{' '}
              <span
                className={`font-bold ${
                  activeExam?.status === 'ongoing'
                    ? 'text-emerald-700'
                    : activeExam?.status === 'scheduled'
                    ? 'text-blue-700'
                    : 'text-slate-700'
                }`}
              >
                {activeExam?.status === 'ongoing'
                  ? 'Aktif / Berlangsung'
                  : activeExam?.status === 'scheduled'
                  ? 'Terjadwal'
                  : activeExam?.status === 'completed'
                  ? 'Selesai'
                  : 'Draft / Non-Aktif'}
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-900 text-white flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-300">
                Token Tes Aktif
              </span>
              <button
                type="button"
                onClick={() => onNavigate('status_tes')}
                className="text-[11px] text-blue-300 hover:text-white underline whitespace-nowrap"
              >
                Kelola Token
              </button>
            </div>
            <div className="flex items-center justify-between gap-2 my-1.5">
              <span className="font-mono text-2xl font-black tracking-widest text-yellow-300 select-all">
                {displayToken}
              </span>
              <button
                type="button"
                onClick={handleCopyToken}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-md text-[11px] font-semibold transition whitespace-nowrap shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Salin</span>
              </button>
            </div>
            <div className="text-[11px] text-slate-300 truncate">
              {activeSchoolToken
                ? `Berlaku s/d ${new Date(activeSchoolToken.valid_until).toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })} WIB`
                : centerToken.code
                ? `Token Pusat • Rilis ${centerToken.releasedAt}`
                : 'Belum ada token aktif dirilis'}
            </div>
          </div>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1.5">
            <span className="text-xs font-semibold">Total Peserta</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 tabular-nums">{registeredCount}</div>
          <div className="text-[11px] text-slate-500 mt-1">Siswa Aktif Terdaftar</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1.5">
            <span className="text-xs font-semibold">Sedang Tes</span>
            <MonitorCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-emerald-700 tabular-nums">{inProgressCount}</div>
          <div className="text-[11px] text-slate-500 mt-1">Login & Mengerjakan</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1.5">
            <span className="text-xs font-semibold">Selesai Tes</span>
            <CheckCircle2 className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-blue-700 tabular-nums">{submittedCount}</div>
          <div className="text-[11px] text-slate-500 mt-1">Jawaban Terunggah</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1.5">
            <span className="text-xs font-semibold">Belum Login / Reset</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black text-amber-700 tabular-nums">{notStartedCount}</div>
          <div className="text-[11px] text-slate-500 mt-1">
            {pendingResetCount > 0 ? `${pendingResetCount} request reset menunggu` : 'Siap Login Sesi'}
          </div>
        </div>
      </div>

      {/* Quick Operational Shortcuts + Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: Operational Checklist & Quick Actions */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Alur Operasional Proktor ANBK
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Akses cepat tahapan persiapan sebelum, saat, dan sesudah pelaksanaan tes
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('kelompok_tes')}
              className="p-3.5 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 text-left transition flex items-center justify-between gap-3"
            >
              <div>
                <div className="font-bold text-slate-900">1. Kelompok Tes & Assign All</div>
                <div className="text-slate-500 mt-0.5">
                  Atur sesi, ruang, dan aktifkan peserta ujian
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('status_tes')}
              className="p-3.5 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 text-left transition flex items-center justify-between gap-3"
            >
              <div>
                <div className="font-bold text-slate-900">2. Status Tes & Rilis Token</div>
                <div className="text-slate-500 mt-0.5">
                  Buka akses tes dan bagikan token sesi aktif
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('status_peserta')}
              className="p-3.5 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 text-left transition flex items-center justify-between gap-3"
            >
              <div>
                <div className="font-bold text-slate-900">3. Pantau Status & Daftar Login</div>
                <div className="text-slate-500 mt-0.5">
                  Monitor progres, perangkat klien, dan reset login
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('laporan_pengolahan')}
              className="p-3.5 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 text-left transition flex items-center justify-between gap-3"
            >
              <div>
                <div className="font-bold text-slate-900">4. Laporan Pengolahan & Berita Acara</div>
                <div className="text-slate-500 mt-0.5">
                  Cek kelengkapan unggah dan cetak berita acara
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          </div>

          {/* Jadwal Pelaksanaan */}
          <div className="pt-2">
            <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5 mb-2.5">
              <Calendar className="w-3.5 h-3.5 text-blue-600" />
              <span>Jadwal Pelaksanaan Ujian Sekolah</span>
            </h3>
            {schedules.length === 0 ? (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-500">
                Belum ada jadwal khusus yang dibuat Admin Sekolah. Paket ujian tetap dapat dijalankan melalui menu Status Tes.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-bold border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3">Paket Ujian</th>
                      <th className="py-2 px-3">Tanggal</th>
                      <th className="py-2 px-3">Waktu</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {schedules.slice(0, 5).map((sch) => (
                      <tr key={sch.id} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-semibold text-slate-800">{sch.exam_title}</td>
                        <td className="py-2 px-3 font-mono tabular-nums text-slate-600">
                          {sch.exam_date}
                        </td>
                        <td className="py-2 px-3 font-mono tabular-nums text-slate-600">
                          {sch.start_time} - {sch.end_time}
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={`text-[11px] font-bold ${
                              sch.is_active ? 'text-emerald-700' : 'text-slate-500'
                            }`}
                          >
                            {sch.is_active ? 'Aktif' : 'Non-Aktif'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right: Announcements & Assignments */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 pb-2 border-b border-slate-100">
              <DoorOpen className="w-4 h-4 text-blue-600" />
              <span>Penugasan Ruang Pengawas</span>
            </h2>
            {assignments.length === 0 ? (
              <p className="text-xs text-slate-500">
                Belum ada penugasan ruang spesifik dari Admin Sekolah. Anda dapat memantau seluruh ruang sekolah ini.
              </p>
            ) : (
              <div className="space-y-2 text-xs">
                {assignments.slice(0, 4).map((asg) => (
                  <div
                    key={asg.id}
                    className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-0.5"
                  >
                    <div className="font-bold text-slate-900">{asg.proctor_name}</div>
                    <div className="text-slate-600">
                      {asg.room_name} · {asg.session_name}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {asg.exam_title} · {asg.role_in_room}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 pb-2 border-b border-slate-100">
              <Megaphone className="w-4 h-4 text-blue-600" />
              <span>Informasi & Pengumuman</span>
            </h2>
            <div className="space-y-2.5 text-xs max-h-72 overflow-y-auto pr-1">
              {schoolAnnouncements
                .filter((a) => a.target === 'Semua' || a.target === 'Pengawas')
                .slice(0, 3)
                .map((ann) => (
                  <div
                    key={ann.id}
                    className="p-2.5 rounded-lg bg-blue-50/50 border border-blue-200/70 space-y-1"
                  >
                    <div className="font-bold text-slate-900">{ann.title}</div>
                    <div className="text-[11px] text-slate-600 leading-relaxed">{ann.content}</div>
                    <div className="text-[10px] text-slate-500">
                      Sekolah · {ann.category} · {ann.author_name}
                    </div>
                  </div>
                ))}

              {centerAnnouncements.slice(0, 3).map((ann) => (
                <div
                  key={ann.id}
                  className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1"
                >
                  <div className="font-bold text-slate-900">{ann.title}</div>
                  <div className="text-[11px] text-slate-600 leading-relaxed">{ann.content}</div>
                  <div className="text-[10px] text-slate-500">
                    Pusat · {ann.category} · {ann.date}
                  </div>
                </div>
              ))}

              {schoolAnnouncements.length === 0 && centerAnnouncements.length === 0 && (
                <div className="text-slate-500">Belum ada pengumuman terbaru.</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

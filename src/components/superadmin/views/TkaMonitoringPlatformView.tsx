import React, { useState, useEffect } from 'react';
import { tenantStore } from '../../../lib/supabase';
import { tkaStore } from '../../../lib/tkaStore';
import { useAuth } from '../../../contexts/AuthContext';
import { School, ExamSession } from '../../../types/database';
import {
  Building2,
  Radio,
  Search,
  RefreshCw,
  CheckCircle,
  ShieldAlert,
  ShieldCheck,
  RotateCcw,
} from 'lucide-react';

interface TkaMonitoringPlatformViewProps {
  subTab?: string;
  onNavigate?: (sub: string) => void;
  hideTopBar?: boolean;
}

export const TkaMonitoringPlatformView: React.FC<TkaMonitoringPlatformViewProps> = ({
  subTab = 'monitoring_sekolah',
  onNavigate,
  hideTopBar = false,
}) => {
  const normalizeSubTab = (tab?: string) => {
    if (tab === 'monitoring_ujian') return 'monitoring_ujian';
    return 'monitoring_sekolah';
  };

  const [activeSubTab, setActiveSubTab] = useState<string>(normalizeSubTab(subTab));

  useEffect(() => {
    setActiveSubTab(normalizeSubTab(subTab));
  }, [subTab]);

  const handleTabChange = (tab: string) => {
    setActiveSubTab(tab);
    if (onNavigate) onNavigate(tab);
  };

  const { user } = useAuth();
  const [schools, setSchools] = useState<School[]>(() => tenantStore.getSchools());
  const [sessions, setSessions] = useState<ExamSession[]>(() => tenantStore.getSessions());
  const [schoolSearch, setSchoolSearch] = useState('');
  const [schoolStatusFilter, setSchoolStatusFilter] = useState<'all' | 'active' | 'pending' | 'suspended'>('all');
  const [sessionSchoolFilter, setSessionSchoolFilter] = useState<string>('all');
  const [sessionStatusFilter, setSessionStatusFilter] = useState<string>('all');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const handleRefresh = () => {
    setSchools(tenantStore.getSchools());
    setSessions(tenantStore.getSessions());
    showToast('Data monitoring diperbarui.');
  };

  const handleToggleSchool = (sch: School) => {
    const nextStatus = sch.status === 'active' ? 'suspended' : 'active';
    tenantStore.updateSchoolStatus(sch.id, nextStatus, `Diubah dari Monitoring Platform`);
    setSchools(tenantStore.getSchools());
    showToast(`Status ${sch.name} diubah menjadi ${nextStatus.toUpperCase()}.`);
  };

  const handleResetSession = (sess: ExamSession) => {
    tenantStore.updateSession({
      ...sess,
      status: 'not_started',
      ip_address: undefined,
      browser_info: undefined,
    });
    tenantStore.addAuditLog({
      school_id: sess.school_id,
      user_id: user?.id || '00000000-0000-4000-8000-000000000000',
      user_role: 'super_admin',
      user_email: user?.email || 'system@sintesa',
      action: 'RESET_LOGIN',
      entity_type: 'EXAM_SESSION',
      entity_id: sess.id,
      details: { student_name: sess.student_name, student_nisn: sess.student_nisn },
    });
    setSessions(tenantStore.getSessions());
    showToast(`Sesi login ${sess.student_name || sess.student_nisn} berhasil di-reset.`);
  };

  const aiPolicy = tkaStore.getAiPolicy();
  const aiUsage = tkaStore.getAllSchoolsAiUsageToday();

  const filteredSchools = schools.filter((s) => {
    const matchStatus = schoolStatusFilter === 'all' || s.status === schoolStatusFilter;
    const matchSearch =
      s.name.toLowerCase().includes(schoolSearch.toLowerCase()) ||
      s.npsn.includes(schoolSearch) ||
      s.city_regency.toLowerCase().includes(schoolSearch.toLowerCase());
    return matchStatus && matchSearch;
  });

  const filteredSessions = sessions.filter((sess) => {
    const matchSchool = sessionSchoolFilter === 'all' || sess.school_id === sessionSchoolFilter;
    const matchStatus = sessionStatusFilter === 'all' || sess.status === sessionStatusFilter;
    return matchSchool && matchStatus;
  });

  const activeSchoolsCount = schools.filter((s) => s.status === 'active').length;
  const inProgressCount = sessions.filter((s) => s.status === 'in_progress').length;
  const submittedCount = sessions.filter((s) => s.status === 'submitted' || s.status === 'graded').length;

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed top-16 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl border border-slate-700 text-xs font-semibold flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header & Subtabs */}
      {!hideTopBar && (
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">Monitoring Platform</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Pemantauan kesiapan sekolah penyelenggara dan jalannya sesi ujian secara langsung.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                onClick={() => handleTabChange('monitoring_sekolah')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                  activeSubTab === 'monitoring_sekolah'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Monitoring Sekolah</span>
              </button>
              <button
                onClick={() => handleTabChange('monitoring_ujian')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                  activeSubTab === 'monitoring_ujian'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Radio className="w-3.5 h-3.5" />
                <span>Monitoring Pelaksanaan Ujian</span>
              </button>
            </div>
            <button
              onClick={handleRefresh}
              className="p-2 border border-slate-300 rounded-lg hover:bg-slate-50 text-slate-600"
              title="Muat Ulang Data"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: MONITORING SEKOLAH */}
      {activeSubTab === 'monitoring_sekolah' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <div className="text-xs text-slate-500 font-medium">Total Sekolah</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {schools.length}
              </div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <div className="text-xs text-slate-500 font-medium">Sekolah Aktif</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                {activeSchoolsCount}
              </div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <div className="text-xs text-slate-500 font-medium">Menunggu Verifikasi</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-amber-600 mt-1">
                {schools.filter((s) => s.status === 'pending').length}
              </div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <div className="text-xs text-slate-500 font-medium">Ditangguhkan</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-rose-600 mt-1">
                {schools.filter((s) => s.status === 'suspended').length}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={schoolSearch}
                  onChange={(e) => setSchoolSearch(e.target.value)}
                  placeholder="Cari nama sekolah, NPSN, atau kota..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <select
                value={schoolStatusFilter}
                onChange={(e) => setSchoolStatusFilter(e.target.value as any)}
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="all">Semua Status</option>
                <option value="active">Aktif</option>
                <option value="pending">Pending</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-y border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Sekolah & NPSN</th>
                    <th className="py-2.5 px-3 text-right">Siswa</th>
                    <th className="py-2.5 px-3 text-right">Proktor</th>
                    <th className="py-2.5 px-3 text-right">Paket Ujian</th>
                    <th className="py-2.5 px-3 text-right">Sesi Aktif</th>
                    <th className="py-2.5 px-3 text-right">Kuota AI Hari Ini</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Tindakan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSchools.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        Belum ada data sekolah yang sesuai filter.
                      </td>
                    </tr>
                  ) : (
                    filteredSchools.map((sch) => {
                      const stuCount = tenantStore.getStudents(sch.id).length;
                      const procCount = tenantStore.getProctors(sch.id).length;
                      const examCount = tenantStore.getExams(sch.id).length;
                      const activeSess = sessions.filter(
                        (s) => s.school_id === sch.id && s.status === 'in_progress'
                      ).length;
                      const usedAi = aiUsage[sch.id]?.count || 0;
                      const quota =
                        aiPolicy.schoolOverrides[sch.id]?.customDailyQuota ??
                        aiPolicy.dailyQuotaPerSchool;
                      return (
                        <tr key={sch.id} className="hover:bg-slate-50/80">
                          <td className="py-3 px-3">
                            <div className="font-bold text-slate-900">{sch.name}</div>
                            <div className="text-[11px] font-mono text-slate-500">
                              NPSN {sch.npsn} · {sch.city_regency}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums">{stuCount}</td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums">{procCount}</td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums">{examCount}</td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-blue-700">
                            {activeSess}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums">
                            {usedAi} / {quota === 0 ? '∞' : quota}
                          </td>
                          <td className="py-3 px-3 font-semibold">
                            <span
                              className={
                                sch.status === 'active'
                                  ? 'text-emerald-700'
                                  : sch.status === 'pending'
                                  ? 'text-amber-700'
                                  : 'text-rose-700'
                              }
                            >
                              {sch.status === 'active'
                                ? 'Aktif'
                                : sch.status === 'pending'
                                ? 'Pending'
                                : 'Suspended'}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right">
                            <button
                              onClick={() => handleToggleSchool(sch)}
                              className={`px-2.5 py-1 rounded text-[11px] font-semibold border inline-flex items-center gap-1 ${
                                sch.status === 'active'
                                  ? 'text-rose-700 border-rose-200 hover:bg-rose-50'
                                  : 'text-emerald-700 border-emerald-200 hover:bg-emerald-50'
                              }`}
                            >
                              {sch.status === 'active' ? (
                                <>
                                  <ShieldAlert className="w-3 h-3" />
                                  <span>Suspend</span>
                                </>
                              ) : (
                                <>
                                  <ShieldCheck className="w-3 h-3" />
                                  <span>Aktifkan</span>
                                </>
                              )}
                            </button>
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

      {/* TAB 2: MONITORING PELAKSANAAN UJIAN */}
      {activeSubTab === 'monitoring_ujian' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <div className="text-xs text-slate-500 font-medium">Total Sesi Ujian</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {sessions.length}
              </div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <div className="text-xs text-slate-500 font-medium">Sedang Mengerjakan</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-blue-700 mt-1">
                {inProgressCount}
              </div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <div className="text-xs text-slate-500 font-medium">Selesai Dikirim</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                {submittedCount}
              </div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <div className="text-xs text-slate-500 font-medium">Belum Mulai</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-700 mt-1">
                {sessions.filter((s) => s.status === 'not_started').length}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">Pemantauan Sesi Ujian Berlangsung</h2>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={sessionSchoolFilter}
                  onChange={(e) => setSessionSchoolFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="all">Semua Sekolah</option>
                  {schools.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={sessionStatusFilter}
                  onChange={(e) => setSessionStatusFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="all">Semua Status Sesi</option>
                  <option value="in_progress">Sedang Mengerjakan</option>
                  <option value="submitted">Selesai Dikirim</option>
                  <option value="not_started">Belum Mulai</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-y border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Peserta & NISN</th>
                    <th className="py-2.5 px-3">Satuan Pendidikan</th>
                    <th className="py-2.5 px-3 text-right">Progres Soal</th>
                    <th className="py-2.5 px-3 text-right">Sisa Waktu</th>
                    <th className="py-2.5 px-3">IP Klien</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Tindakan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSessions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-400">
                        Belum ada sesi pelaksanaan ujian yang cocok dengan filter.
                      </td>
                    </tr>
                  ) : (
                    filteredSessions.map((sess) => {
                      const sch = schools.find((s) => s.id === sess.school_id);
                      return (
                        <tr key={sess.id} className="hover:bg-slate-50/80">
                          <td className="py-3 px-3">
                            <div className="font-bold text-slate-900">{sess.student_name || '-'}</div>
                            <div className="text-[11px] font-mono text-slate-500">
                              NISN: {sess.student_nisn || '-'}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-slate-700">{sch?.name || '-'}</td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums">
                            {sess.answered_count ?? 0} / {sess.total_questions ?? 0}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-blue-700">
                            {Math.floor(sess.remaining_seconds / 60)} menit
                          </td>
                          <td className="py-3 px-3 font-mono text-slate-500">
                            {sess.ip_address || '-'}
                          </td>
                          <td className="py-3 px-3 font-semibold">
                            <span
                              className={
                                sess.status === 'in_progress'
                                  ? 'text-blue-700'
                                  : sess.status === 'submitted' || sess.status === 'graded'
                                  ? 'text-emerald-700'
                                  : 'text-slate-500'
                              }
                            >
                              {sess.status === 'in_progress'
                                ? 'Mengerjakan'
                                : sess.status === 'submitted' || sess.status === 'graded'
                                ? 'Selesai'
                                : 'Belum Mulai'}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right">
                            <button
                              onClick={() => handleResetSession(sess)}
                              className="px-2.5 py-1 text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Reset Login</span>
                            </button>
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
    </div>
  );
};

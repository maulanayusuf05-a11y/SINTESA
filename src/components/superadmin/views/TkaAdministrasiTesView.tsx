import React, { useState, useEffect } from 'react';
import { tkaStore } from '../../../lib/tkaStore';
import { tenantStore } from '../../../lib/supabase';
import { Student, School, ExamSession } from '../../../types/database';
import {
  KeyRound,
  PlayCircle,
  Users,
  Eye,
  CheckCircle,
  Copy,
  RefreshCw,
  Clock,
  ShieldCheck,
  Check,
  Filter,
  Lock,
  Unlock,
  AlertTriangle,
} from 'lucide-react';

interface TkaAdministrasiTesViewProps {
  subTab?: string;
}

export const TkaAdministrasiTesView: React.FC<TkaAdministrasiTesViewProps> = ({
  subTab = 'status',
}) => {
  const [activeSubTab, setActiveSubTab] = useState<string>(subTab);
  const [selectedGroup, setSelectedGroup] = useState<number>(1);
  const [testCode, setTestCode] = useState<string>('TKA-AKTIF');
  const [isTestActive, setIsTestActive] = useState<boolean>(true);
  const [assignedCount, setAssignedCount] = useState<number>(0);
  const [sessions, setSessions] = useState<ExamSession[]>(tenantStore.getSessions());
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const students = tenantStore.getStudents();
  const schools = tenantStore.getSchools();
  const activeTokens = tenantStore.getTokens().filter((t) => t.is_active);
  const exams = tenantStore.getExams();

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleAssignAll = () => {
    setAssignedCount(students.length);
    showToast(`Berhasil meng-assign ${students.length} peserta ke Kelompok ${selectedGroup} (${testCode}).`);
  };

  return (
    <div className="space-y-4">
      {/* Subtab Bar */}
      <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center gap-2">
        <button
          onClick={() => setActiveSubTab('token')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
            activeSubTab === 'token'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <KeyRound className="w-4 h-4" />
          <span>Monitoring Token Sekolah</span>
        </button>

        <button
          onClick={() => setActiveSubTab('status')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
            activeSubTab === 'status'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <PlayCircle className="w-4 h-4" />
          <span>Status Tes & Pengaturan Sesi</span>
        </button>

        <button
          onClick={() => setActiveSubTab('kelompok')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
            activeSubTab === 'kelompok'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Kelompok Tes & Assign Peserta</span>
        </button>

        <button
          onClick={() => setActiveSubTab('monitor')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
            activeSubTab === 'monitor'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Eye className="w-4 h-4" />
          <span>Live Monitoring Siswa</span>
        </button>
      </div>

      {/* CONTENT: Monitoring Token Sekolah (Read-Only) */}
      {activeSubTab === 'token' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-blue-600" />
              Monitoring Token Sesi per Sekolah
            </h2>
            <p className="text-xs text-slate-500">
              Rilis dan pengaturan token ujian dikelola secara mandiri oleh masing-masing Admin Sekolah.
            </p>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Sekolah</th>
                  <th className="py-2.5 px-3">Paket Ujian</th>
                  <th className="py-2.5 px-3">Token Aktif</th>
                  <th className="py-2.5 px-3">Berlaku Hingga</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeTokens.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-400">
                      Belum ada token ujian yang dirilis oleh Admin Sekolah.
                    </td>
                  </tr>
                ) : (
                  activeTokens.map((tok) => {
                    const sch = schools.find((s) => s.id === tok.school_id);
                    const ex = exams.find((e) => e.id === tok.exam_id);
                    return (
                      <tr key={tok.id} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{sch?.name || '-'}</td>
                        <td className="py-2.5 px-3 text-slate-700">{ex?.title || '-'}</td>
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-700">{tok.token_code}</td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {tok.valid_until ? new Date(tok.valid_until).toLocaleString('id-ID') : '-'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CONTENT: Status Tes */}
      {activeSubTab === 'status' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <PlayCircle className="w-4 h-4 text-blue-600" />
              Status Tes & Konfigurasi Sesi Aktif
            </h2>
            <p className="text-xs text-slate-500">
              Pengaturan sesi ujian seperti tertuang dalam instruksi Posko Pusat TKA Kemendikdasmen
            </p>
          </div>

          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Daftar / Kode Tes</label>
                <select
                  value={testCode}
                  onChange={(e) => setTestCode(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono font-semibold"
                >
                  <option value="TKA-AKTIF">TKA-AKTIF (Sesi Utama)</option>
                  <option value="TKA-SESI-1">TKA-SESI-1 (Gelombang 1)</option>
                  <option value="TKA-SUSULAN">TKA-SUSULAN (Sesi Susulan)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Kelompok Ujian</label>
                <select
                  value={selectedGroup}
                  onChange={(e) => setSelectedGroup(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-semibold"
                >
                  <option value={1}>Kelompok 1 (Semua Sesi: 07.00 - 15.30 WIB)</option>
                  <option value={2}>Kelompok 2 (Sesi Susulan)</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-700">Status Server Tes:</span>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                    isTestActive ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                  }`}
                >
                  {isTestActive ? 'Aktif (Siswa Dapat Mengerjakan)' : 'Non-Aktif'}
                </span>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => {
                    const next = !isTestActive;
                    setIsTestActive(next);
                    showToast(`Status tes berhasil diubah menjadi: ${next ? 'Aktif' : 'Non-Aktif'}`);
                  }}
                  className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs"
                >
                  SET & Simpan Status
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CONTENT: Kelompok Tes & Assign All */}
      {activeSubTab === 'kelompok' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-600" />
                Alokasi Kelompok Tes & Aktivasi Peserta
              </h2>
              <p className="text-xs text-slate-500">
                Pilih Assign All untuk mengaktifkan seluruh peserta didik agar dapat login ke Exambrowser
              </p>
            </div>

            <button
              onClick={handleAssignAll}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
            >
              <CheckCircle className="w-4 h-4" />
              <span>Assign All Peserta ({students.length})</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Kode Tes</th>
                  <th className="py-2.5 px-3">Kelompok</th>
                  <th className="py-2.5 px-3">Waktu Sesi</th>
                  <th className="py-2.5 px-3">Jumlah Siswa</th>
                  <th className="py-2.5 px-3">Status Aktivasi</th>
                  <th className="py-2.5 px-3 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr className="hover:bg-slate-50/80">
                  <td className="py-3 px-3 font-mono font-bold text-blue-700">{testCode}</td>
                  <td className="py-3 px-3 font-semibold">Kelompok 1 (Semua Sesi)</td>
                  <td className="py-3 px-3 text-slate-600">07.00 - 15.30 WIB</td>
                  <td className="py-3 px-3 font-bold text-slate-900">{students.length} Siswa</td>
                  <td className="py-3 px-3">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                      <CheckCircle className="w-3 h-3 text-emerald-600" />
                      Aktif & Assigned
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right">
                    <button
                      onClick={handleAssignAll}
                      className="px-2.5 py-1 text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded text-[11px] font-semibold"
                    >
                      Re-Assign
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CONTENT: Live Monitor */}
      {activeSubTab === 'monitor' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Eye className="w-4 h-4 text-blue-600" />
                Live Monitoring Pengerjaan Ujian Real-Time
              </h2>
              <p className="text-xs text-slate-500">
                Memantau status interaksi siswa, sisa waktu, IP address komputer, dan status penguncian sesi
              </p>
            </div>
            <button
              onClick={() => setSessions(tenantStore.getSessions())}
              className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded-lg transition"
              title="Refresh status sesi"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Nama Siswa & NISN</th>
                  <th className="py-2.5 px-3">Sekolah</th>
                  <th className="py-2.5 px-3">IP Komputer Klien</th>
                  <th className="py-2.5 px-3">Sisa Waktu</th>
                  <th className="py-2.5 px-3">Status Pengerjaan</th>
                  <th className="py-2.5 px-3 text-right">Reset Sesi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sessions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      Belum ada sesi ujian aktif pada pemantauan saat ini.
                    </td>
                  </tr>
                ) : (
                  sessions.map((sess) => {
                    const schoolName = schools.find((s) => s.id === sess.school_id)?.name || sess.class_name || '-';
                    return (
                      <tr key={sess.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900">{sess.student_name}</div>
                          <div className="text-[11px] font-mono text-slate-500">NISN: {sess.student_nisn}</div>
                        </td>
                        <td className="py-3 px-3 text-slate-600">{schoolName}</td>
                        <td className="py-3 px-3 font-mono text-slate-500">{sess.ip_address || '-'}</td>
                        <td className="py-3 px-3 font-mono font-bold text-blue-700">
                          {Math.floor(sess.remaining_seconds / 60)} menit
                        </td>
                        <td className="py-3 px-3">
                          {sess.status === 'in_progress' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
                              <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-ping"></span>
                              Sedang Mengerjakan
                            </span>
                          ) : sess.status === 'submitted' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              <CheckCircle className="w-3 h-3 text-emerald-600" />
                              Selesai Dikirim
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                              Belum Mulai
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <button
                            onClick={() => {
                              tenantStore.updateSession({
                                ...sess,
                                status: 'not_started',
                                ip_address: undefined,
                                browser_info: undefined,
                              });
                              setSessions(tenantStore.getSessions());
                              showToast(`Sesi siswa ${sess.student_name} telah di-reset. Siswa dapat login kembali.`);
                            }}
                            className="px-2.5 py-1 text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded text-[11px] font-semibold"
                          >
                            Reset Login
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
      )}

      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-medium border border-slate-700">
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};

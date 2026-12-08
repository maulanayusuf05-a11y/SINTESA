import React, { useEffect, useState } from 'react';
import { useAuth } from '../../../contexts/AuthContext';
import { tenantStore } from '../../../lib/supabase';
import { schoolAdminStore, SchoolOperationalSettings } from '../../../lib/schoolAdminStore';
import { SchoolBlankSpotView } from './SchoolBlankSpotView';
import {
  CheckCircle,
  KeyRound,
  Save,
  Settings,
  ShieldCheck,
  UserCog,
  WifiOff,
} from 'lucide-react';

interface SchoolPengaturanViewProps {
  schoolId: string;
  subTab?: string;
}

const normalizeTab = (t?: string): 'pengaturan_akun' | 'pengaturan_sekolah' => {
  if (t === 'pengaturan_sekolah') return 'pengaturan_sekolah';
  return 'pengaturan_akun';
};

export const SchoolPengaturanView: React.FC<SchoolPengaturanViewProps> = ({
  schoolId,
  subTab = 'pengaturan_akun',
}) => {
  const { user, updateCurrentUser } = useAuth();
  const [activeSubTab, setActiveSubTab] = useState<'pengaturan_akun' | 'pengaturan_sekolah'>(() =>
    normalizeTab(subTab)
  );

  useEffect(() => {
    setActiveSubTab(normalizeTab(subTab));
  }, [subTab]);

  const school = tenantStore.getSchoolById(schoolId) || tenantStore.getSchools()[0];
  const [settingsTab, setSettingsTab] = useState<'operasional' | 'jaringan'>('operasional');

  // Akun Admin State
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Pengaturan Sekolah State
  const [schoolSettings, setSchoolSettings] = useState<SchoolOperationalSettings>(() =>
    schoolAdminStore.getSchoolSettings(schoolId)
  );

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !fullName.trim()) return;

    if (newPassword && newPassword !== confirmPassword) {
      showToast('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }

    const profiles = tenantStore.getProfiles();
    const existing = profiles.find((p) => p.id === user.id);
    const updatedProfile = {
      ...user,
      full_name: fullName.trim(),
      phone: phone.trim(),
      password: newPassword.trim() ? newPassword.trim() : existing?.password || 'password123',
      updated_at: new Date().toISOString(),
    };
    tenantStore.saveProfile(updatedProfile);
    updateCurrentUser({
      ...user,
      full_name: fullName.trim(),
      phone: phone.trim(),
      updated_at: updatedProfile.updated_at,
    });
    setNewPassword('');
    setConfirmPassword('');
    showToast('Profil dan keamanan akun Admin Sekolah berhasil diperbarui.');
  };

  const handleSaveSchoolSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const saved = schoolAdminStore.saveSchoolSettings(schoolId, schoolSettings);
    setSchoolSettings(saved);
    showToast('Pengaturan operasional ujian sekolah berhasil disimpan.');
  };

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
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white rounded-2xl p-5 shadow-sm border border-blue-800/40">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            {activeSubTab === 'pengaturan_sekolah' ? (
              <>
                <Settings className="w-5 h-5 text-blue-400" />
                <span>Pengaturan Sekolah • {school?.name || 'Satuan Pendidikan'}</span>
              </>
            ) : (
              <>
                <UserCog className="w-5 h-5 text-blue-400" />
                <span>Pengaturan Akun Administrator • {school?.name || 'Satuan Pendidikan'}</span>
              </>
            )}
          </h1>
          <p className="text-xs text-blue-200 mt-1 max-w-2xl leading-relaxed">
            {activeSubTab === 'pengaturan_sekolah'
              ? `Atur preferensi standar ujian sekolah (KKM, durasi default, keamanan pengawasan) serta moda jaringan semi-daring.`
              : `Kelola identitas penanggung jawab administrator dan perbarui kata sandi akun login Anda.`}
          </p>
        </div>
      </div>

      {/* ==================== 1. PENGATURAN AKUN ==================== */}
      {activeSubTab === 'pengaturan_akun' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-5 max-w-2xl">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <UserCog className="w-5 h-5 text-blue-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Profil & Keamanan Akun Admin Sekolah
            </h2>
          </div>

          <form onSubmit={handleSaveAccount} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold mb-1 text-slate-700">
                  Nama Penanggung Jawab Admin *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-medium"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1 text-slate-700">Nomor Telepon / HP</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0812..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold mb-1 text-slate-700">Email Login Resmi</label>
                <input
                  type="email"
                  disabled
                  value={user?.email || '-'}
                  className="w-full px-3 py-2 border border-slate-200 bg-slate-50 rounded-lg font-mono text-slate-700"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1 text-slate-700">Satuan Pendidikan</label>
                <input
                  type="text"
                  disabled
                  value={`${school?.name || 'Sekolah'} (NPSN: ${school?.npsn || '-'})`}
                  className="w-full px-3 py-2 border border-slate-200 bg-slate-50 rounded-lg text-slate-700"
                />
              </div>
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-blue-600" />
                <span>Ubah Kata Sandi (Opsional)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Kata Sandi Baru</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Kosongkan jika tidak diubah"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Konfirmasi Kata Sandi</label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi baru"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>
              </div>
            </div>

            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-blue-800 font-medium flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <span>
                Hak Akses: Admin Satuan Pendidikan (Single-Tenant: {school?.name}). Seluruh data siswa, soal, dan nilai terisolasi untuk sekolah ini.
              </span>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold flex items-center gap-1.5 shadow-xs transition"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Simpan Pengaturan Akun</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== 2. PENGATURAN SEKOLAH ==================== */}
      {activeSubTab === 'pengaturan_sekolah' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-1 flex flex-wrap gap-1 shadow-xs">
            <button
              type="button"
              onClick={() => setSettingsTab('operasional')}
              className={`flex-1 min-w-[180px] px-3 py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-2 ${
                settingsTab === 'operasional'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Standar Operasional Ujian</span>
            </button>
            <button
              type="button"
              onClick={() => setSettingsTab('jaringan')}
              className={`flex-1 min-w-[180px] px-3 py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-2 ${
                settingsTab === 'jaringan'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <WifiOff className="w-3.5 h-3.5" />
              <span>Moda Jaringan & Sync Lokal</span>
            </button>
          </div>

          {settingsTab === 'operasional' ? (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-5">
              <div className="pb-3 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-800">
                  Konfigurasi Standar Ujian Sekolah ({school?.name})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Nilai bawaan yang digunakan pada pembuatan paket ujian dan analisis ketuntasan
                </p>
              </div>

              <form onSubmit={handleSaveSchoolSettings} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Durasi Bawaan (Menit)
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={240}
                      value={schoolSettings.default_duration_minutes}
                      onChange={(e) =>
                        setSchoolSettings({
                          ...schoolSettings,
                          default_duration_minutes: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      KKM Standar Sekolah
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={schoolSettings.default_passing_grade}
                      onChange={(e) =>
                        setSchoolSettings({
                          ...schoolSettings,
                          default_passing_grade: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Maks. Pelanggaran Tab
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={schoolSettings.max_tab_violations}
                      onChange={(e) =>
                        setSchoolSettings({
                          ...schoolSettings,
                          max_tab_violations: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Rotasi Token (Menit)
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={180}
                      value={schoolSettings.token_auto_rotate_minutes}
                      onChange={(e) =>
                        setSchoolSettings({
                          ...schoolSettings,
                          token_auto_rotate_minutes: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-slate-50 border border-slate-200 rounded-xl">
                  <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={schoolSettings.randomize_questions_default}
                      onChange={(e) =>
                        setSchoolSettings({
                          ...schoolSettings,
                          randomize_questions_default: e.target.checked,
                        })
                      }
                      className="rounded border-slate-300 text-blue-600"
                    />
                    <span>Acak Urutan Soal Secara Bawaan</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={schoolSettings.randomize_options_default}
                      onChange={(e) =>
                        setSchoolSettings({
                          ...schoolSettings,
                          randomize_options_default: e.target.checked,
                        })
                      }
                      className="rounded border-slate-300 text-blue-600"
                    />
                    <span>Acak Opsi Jawaban Secara Bawaan</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={schoolSettings.strict_fullscreen}
                      onChange={(e) =>
                        setSchoolSettings({
                          ...schoolSettings,
                          strict_fullscreen: e.target.checked,
                        })
                      }
                      className="rounded border-slate-300 text-blue-600"
                    />
                    <span>Wajibkan Mode Layar Penuh (Fullscreen)</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={schoolSettings.allow_student_review_score}
                      onChange={(e) =>
                        setSchoolSettings({
                          ...schoolSettings,
                          allow_student_review_score: e.target.checked,
                        })
                      }
                      className="rounded border-slate-300 text-blue-600"
                    />
                    <span>Tampilkan Nilai Langsung ke Siswa Setelah Submit</span>
                  </label>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold flex items-center gap-1.5 shadow-xs transition"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Simpan Pengaturan Sekolah</span>
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <SchoolBlankSpotView schoolId={schoolId} subTab="status" />
          )}
        </div>
      )}
    </div>
  );
};

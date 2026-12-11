import React, { useState, useEffect } from 'react';
import { tkaStore } from '../../../lib/tkaStore';
import { tenantStore } from '../../../lib/supabase';
import { pushBatchToServer, isSyncableLocalKey } from '../../../lib/serverSync';
import { SystemSettingsConfig } from '../../../types/tka';
import { TkaAiPolicyView } from './TkaAiPolicyView';
import {
  Building2,
  Sliders,
  Sparkles,
  HardDrive,
  Bell,
  Save,
  CheckCircle,
  Download,
  Upload,
} from 'lucide-react';

interface TkaPengaturanSistemViewProps {
  subTab?: string;
  onNavigate?: (sub: string) => void;
}

export const TkaPengaturanSistemView: React.FC<TkaPengaturanSistemViewProps> = ({
  subTab = 'identitas_aplikasi',
  onNavigate,
}) => {
  const normalizeSubTab = (tab?: string) => {
    if (tab === 'konfigurasi_umum') return 'konfigurasi_umum';
    if (tab === 'kontrol_ai') return 'kontrol_ai';
    if (tab === 'penyimpanan_backup') return 'penyimpanan_backup';
    if (tab === 'notifikasi_sistem') return 'notifikasi_sistem';
    return 'identitas_aplikasi';
  };

  const [activeSubTab, setActiveSubTab] = useState<string>(normalizeSubTab(subTab));

  useEffect(() => {
    setActiveSubTab(normalizeSubTab(subTab));
  }, [subTab]);

  const handleTabChange = (tab: string) => {
    setActiveSubTab(tab);
    if (onNavigate) onNavigate(tab);
  };

  const [settings, setSettings] = useState<SystemSettingsConfig>(() =>
    tkaStore.getSystemSettings()
  );
  const [toast, setToast] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const handleSaveSection = (e: React.FormEvent, label: string) => {
    e.preventDefault();
    const saved = tkaStore.saveSystemSettings(settings);
    setSettings(saved);
    tenantStore.addAuditLog({
      school_id: null,
      user_id: '20000000-0000-4000-8000-000000000001',
      user_role: 'super_admin',
      user_email: 'admin@kemdikbud.edujian.id',
      action: 'UPDATE_SYSTEM_SETTINGS',
      entity_type: 'SYSTEM_SETTINGS',
      details: { section: label },
    });
    showToast(`${label} berhasil disimpan.`);
  };

  // Backup JSON snapshot of local platform data
  const handleDownloadBackup = () => {
    const payload: Record<string, unknown> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (key.startsWith('edujian_') || key.startsWith('tka_'))) {
        try {
          payload[key] = JSON.parse(localStorage.getItem(key) || 'null');
        } catch {
          payload[key] = localStorage.getItem(key);
        }
      }
    }
    const blob = new Blob(
      [
        JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            app: settings.identity.appName,
            data: payload,
          },
          null,
          2
        ),
      ],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sintesa_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    const updated = tkaStore.saveSystemSettings({
      storage: { ...settings.storage, lastBackupAt: new Date().toISOString() },
    });
    setSettings(updated);
    showToast('Cadangan data (.json) berhasil diunduh.');
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setRestoreError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const dataMap = parsed?.data;
      if (!dataMap || typeof dataMap !== 'object') {
        setRestoreError('Format berkas backup JSON tidak valid.');
        return;
      }
      let restoredKeys = 0;
      const syncEntries: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(dataMap)) {
        if (k.startsWith('edujian_') || k.startsWith('tka_')) {
          localStorage.setItem(k, JSON.stringify(v));
          if (isSyncableLocalKey(k)) {
            syncEntries[k] = v;
          }
          restoredKeys++;
        }
      }
      if (Object.keys(syncEntries).length > 0) {
        await pushBatchToServer(syncEntries, false);
      }
      showToast(`Berhasil memulihkan ${restoredKeys} koleksi data. Muat ulang halaman bila perlu.`);
    } catch (err: any) {
      setRestoreError(err?.message || 'Gagal membaca berkas JSON.');
    } finally {
      e.target.value = '';
    }
  };

  const storageCounts = [
    { label: 'Sekolah Terdaftar', count: tenantStore.getSchools().length },
    { label: 'Akun Pengguna', count: tenantStore.getProfiles().length },
    { label: 'Peserta Didik', count: tenantStore.getStudents().length },
    { label: 'Paket Bank Soal', count: tenantStore.getQuestionBanks().length },
    { label: 'Butir Soal Sekolah', count: tenantStore.getQuestions().length },
    { label: 'Paket Ujian', count: tenantStore.getExams().length },
    { label: 'Sesi Pengerjaan', count: tenantStore.getSessions().length },
    { label: 'Log Audit', count: tenantStore.getAuditLogs().length },
  ];

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed top-16 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl border border-slate-700 text-xs font-semibold flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header & Subtabs */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 tracking-tight">Pengaturan Sistem</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Identitas aplikasi, konfigurasi umum, kontrol layanan AI, pencadangan data, dan notifikasi.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          <button
            onClick={() => handleTabChange('identitas_aplikasi')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              activeSubTab === 'identitas_aplikasi'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Identitas Aplikasi</span>
          </button>
          <button
            onClick={() => handleTabChange('konfigurasi_umum')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              activeSubTab === 'konfigurasi_umum'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Konfigurasi Umum</span>
          </button>
          <button
            onClick={() => handleTabChange('kontrol_ai')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              activeSubTab === 'kontrol_ai'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Kontrol Layanan AI</span>
          </button>
          <button
            onClick={() => handleTabChange('penyimpanan_backup')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              activeSubTab === 'penyimpanan_backup'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5" />
            <span>Penyimpanan & Backup</span>
          </button>
          <button
            onClick={() => handleTabChange('notifikasi_sistem')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              activeSubTab === 'notifikasi_sistem'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Notifikasi Sistem</span>
          </button>
        </div>
      </div>

      {/* TAB 1: IDENTITAS APLIKASI */}
      {activeSubTab === 'identitas_aplikasi' && (
        <form
          onSubmit={(e) => handleSaveSection(e, 'Identitas Aplikasi')}
          className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs"
        >
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900">Identitas Resmi Aplikasi</h2>
            <p className="text-xs text-slate-500">
              Penamaan platform, unit penyelenggara, kontak bantuan, dan tahun ajaran aktif.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold mb-1">Nama Aplikasi</label>
              <input
                type="text"
                value={settings.identity.appName}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    identity: { ...settings.identity, appName: e.target.value },
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Subjudul / Kepanjangan</label>
              <input
                type="text"
                value={settings.identity.appSubtitle}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    identity: { ...settings.identity, appSubtitle: e.target.value },
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Instansi Penyelenggara</label>
              <input
                type="text"
                value={settings.identity.institutionName}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    identity: { ...settings.identity, institutionName: e.target.value },
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Tahun Ajaran Aktif</label>
              <input
                type="text"
                value={settings.identity.academicYear}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    identity: { ...settings.identity, academicYear: e.target.value },
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Email Posko Bantuan</label>
              <input
                type="email"
                value={settings.identity.supportEmail}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    identity: { ...settings.identity, supportEmail: e.target.value },
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Nomor Call Center</label>
              <input
                type="text"
                value={settings.identity.supportPhone}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    identity: { ...settings.identity, supportPhone: e.target.value },
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block font-semibold mb-1">Teks Footer</label>
              <input
                type="text"
                value={settings.identity.footerText}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    identity: { ...settings.identity, footerText: e.target.value },
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="flex justify-end pt-3 border-t border-slate-100">
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold inline-flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Simpan Identitas</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: KONFIGURASI UMUM */}
      {activeSubTab === 'konfigurasi_umum' && (
        <form
          onSubmit={(e) => handleSaveSection(e, 'Konfigurasi Umum')}
          className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs"
        >
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900">Konfigurasi Operasional Umum</h2>
            <p className="text-xs text-slate-500">
              Zona waktu standar, parameter ujian bawaan, dan izin registrasi sekolah mandiri.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold mb-1">Zona Waktu Sistem</label>
              <select
                value={settings.general.timezone}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    general: {
                      ...settings.general,
                      timezone: e.target.value as SystemSettingsConfig['general']['timezone'],
                    },
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="WIB">WIB (Asia/Jakarta)</option>
                <option value="WITA">WITA (Asia/Makassar)</option>
                <option value="WIT">WIT (Asia/Jayapura)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Durasi Ujian Bawaan (Menit)</label>
              <input
                type="number"
                min={10}
                max={300}
                value={settings.general.defaultExamDuration}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    general: {
                      ...settings.general,
                      defaultExamDuration: Number(e.target.value),
                    },
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">KKM Bawaan</label>
              <input
                type="number"
                min={0}
                max={100}
                value={settings.general.defaultPassingGrade}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    general: {
                      ...settings.general,
                      defaultPassingGrade: Number(e.target.value),
                    },
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <label className="p-4 border border-slate-200 rounded-xl flex items-start justify-between gap-3 cursor-pointer hover:bg-slate-50">
              <div>
                <div className="font-bold text-slate-900">Izinkan Pendaftaran Sekolah Mandiri</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Sekolah baru dapat mendaftar lewat halaman login sebelum diverifikasi Superadmin.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.general.allowSchoolSelfRegistration}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    general: {
                      ...settings.general,
                      allowSchoolSelfRegistration: e.target.checked,
                    },
                  })
                }
                className="mt-1"
              />
            </label>

            <label className="p-4 border border-slate-200 rounded-xl flex items-start justify-between gap-3 cursor-pointer hover:bg-slate-50">
              <div>
                <div className="font-bold text-slate-900">Mode Pemeliharaan (Maintenance)</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Tampilkan penanda pemeliharaan terjadwal pada portal satuan pendidikan.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.general.maintenanceMode}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    general: { ...settings.general, maintenanceMode: e.target.checked },
                  })
                }
                className="mt-1"
              />
            </label>
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-100">
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold inline-flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Simpan Konfigurasi</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: KONTROL LAYANAN AI */}
      {activeSubTab === 'kontrol_ai' && <TkaAiPolicyView />}

      {/* TAB 4: PENYIMPANAN DAN BACKUP */}
      {activeSubTab === 'penyimpanan_backup' && (
        <div className="space-y-4 text-xs">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="pb-3 border-b border-slate-100">
              <h2 className="text-sm font-bold text-slate-900">Ringkasan Penyimpanan Data</h2>
              <p className="text-xs text-slate-500">
                Jumlah rekaman data aktif yang tersimpan di penyimpanan lokal browser dan tersinkronisasi ke database.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {storageCounts.map((item) => (
                <div
                  key={item.label}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70"
                >
                  <div className="text-[11px] text-slate-500 font-medium">{item.label}</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                    {item.count}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="pb-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Pencadangan & Pemulihan (JSON)</h2>
                <p className="text-xs text-slate-500">
                  Unduh salinan lengkap data aplikasi atau pulihkan dari berkas cadangan JSON.
                </p>
              </div>
              <div className="text-[11px] font-mono text-slate-500">
                Backup terakhir:{' '}
                {settings.storage.lastBackupAt
                  ? new Date(settings.storage.lastBackupAt).toLocaleString('id-ID')
                  : 'Belum pernah'}
              </div>
            </div>

            {restoreError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">
                {restoreError}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span>Unduh Backup Lengkap (.json)</span>
              </button>

              <label className="px-4 py-2 border border-slate-300 hover:bg-slate-50 text-slate-800 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>Pulihkan dari Berkas JSON</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={handleRestoreFile}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: NOTIFIKASI SISTEM */}
      {activeSubTab === 'notifikasi_sistem' && (
        <form
          onSubmit={(e) => handleSaveSection(e, 'Pengaturan Notifikasi')}
          className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs"
        >
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900">Preferensi Notifikasi Sistem</h2>
            <p className="text-xs text-slate-500">
              Atur pemicu peringatan pada Pusat Notifikasi Superadmin.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="p-4 border border-slate-200 rounded-xl flex items-start justify-between gap-3 cursor-pointer">
              <div>
                <div className="font-bold text-slate-900">Notifikasi Pendaftaran Sekolah Baru</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Tampilkan lencana pengingat setiap ada sekolah berstatus pending.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.notifications.newSchoolRegistrationAlert}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    notifications: {
                      ...settings.notifications,
                      newSchoolRegistrationAlert: e.target.checked,
                    },
                  })
                }
                className="mt-1"
              />
            </label>

            <label className="p-4 border border-slate-200 rounded-xl flex items-start justify-between gap-3 cursor-pointer">
              <div>
                <div className="font-bold text-slate-900">Notifikasi Tiket Bantuan Sekolah</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Tampilkan pengingat untuk tiket bantuan yang berstatus menunggu respon.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.notifications.openTicketAlert}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    notifications: {
                      ...settings.notifications,
                      openTicketAlert: e.target.checked,
                    },
                  })
                }
                className="mt-1"
              />
            </label>

            <label className="p-4 border border-slate-200 rounded-xl flex items-start justify-between gap-3 cursor-pointer">
              <div>
                <div className="font-bold text-slate-900">Peringatan Insiden Keamanan</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Tandai insiden keamanan terbuka di bilah notifikasi pusat.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.notifications.securityIncidentAlert}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    notifications: {
                      ...settings.notifications,
                      securityIncidentAlert: e.target.checked,
                    },
                  })
                }
                className="mt-1"
              />
            </label>

            <div className="p-4 border border-slate-200 rounded-xl space-y-1.5">
              <label className="block font-bold text-slate-900">
                Ambang Peringatan Kuota AI (%)
              </label>
              <input
                type="number"
                min={50}
                max={100}
                value={settings.notifications.aiQuotaWarningPct}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    notifications: {
                      ...settings.notifications,
                      aiQuotaWarningPct: Number(e.target.value),
                    },
                  })
                }
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-100">
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold inline-flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Simpan Preferensi Notifikasi</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

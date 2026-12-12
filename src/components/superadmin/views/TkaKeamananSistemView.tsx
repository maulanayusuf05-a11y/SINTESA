import React, { useState, useEffect } from 'react';
import { tkaStore } from '../../../lib/tkaStore';
import { tenantStore, generateUuid } from '../../../lib/supabase';
import { useAuth } from '../../../contexts/AuthContext';
import { SecurityPolicyConfig, SecurityIncidentItem } from '../../../types/tka';
import { TkaMultiTenantView } from './TkaMultiTenantView';
import {
  Shield,
  ShieldAlert,
  Layers,
  Save,
  CheckCircle,
  Plus,
  X,
} from 'lucide-react';

interface TkaKeamananSistemViewProps {
  subTab?: string;
  onNavigate?: (sub: string) => void;
  hideTopBar?: boolean;
}

export const TkaKeamananSistemView: React.FC<TkaKeamananSistemViewProps> = ({
  subTab = 'kebijakan_keamanan',
  onNavigate,
  hideTopBar = false,
}) => {
  const normalizeSubTab = (tab?: string) => {
    if (tab === 'riwayat_insiden') return 'riwayat_insiden';
    if (tab === 'keamanan_multitenant') return 'keamanan_multitenant';
    return 'kebijakan_keamanan';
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
  const [policy, setPolicy] = useState<SecurityPolicyConfig>(() => tkaStore.getSecurityPolicy());
  const [incidents, setIncidents] = useState<SecurityIncidentItem[]>(() =>
    tkaStore.getSecurityIncidents()
  );
  const [schools] = useState(() => tenantStore.getSchools());
  const [auditLogs] = useState(() => tenantStore.getAuditLogs());
  const [incidentFilter, setIncidentFilter] = useState<'all' | 'open' | 'investigating' | 'resolved'>('all');
  const [showAddIncidentModal, setShowAddIncidentModal] = useState(false);
  const [incForm, setIncForm] = useState({
    severity: 'medium' as SecurityIncidentItem['severity'],
    category: 'TAB_SWITCH' as SecurityIncidentItem['category'],
    school_id: '',
    description: '',
  });
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const handleSavePolicy = (e: React.FormEvent) => {
    e.preventDefault();
    const saved = tkaStore.saveSecurityPolicy(policy);
    setPolicy(saved);
    tenantStore.addAuditLog({
      school_id: null,
      user_id: user?.id || '00000000-0000-4000-8000-000000000000',
      user_role: 'super_admin',
      user_email: user?.email || 'system@sintesa',
      action: 'UPDATE_SECURITY_POLICY',
      entity_type: 'SECURITY_POLICY',
      details: {
        enforceFullscreen: saved.enforceFullscreen,
        maxTabViolations: saved.maxTabViolations,
        tokenRotationMinutes: saved.tokenRotationMinutes,
      },
    });
    showToast('Kebijakan keamanan sistem berhasil disimpan.');
  };

  const handleCreateIncident = (e: React.FormEvent) => {
    e.preventDefault();
    if (!incForm.description.trim()) return;
    const sch = schools.find((s) => s.id === incForm.school_id);
    const created: SecurityIncidentItem = {
      id: `INC-${generateUuid().slice(0, 6).toUpperCase()}`,
      severity: incForm.severity,
      category: incForm.category,
      school_id: sch?.id || null,
      school_name: sch?.name || 'Pusat / Lintas Sekolah',
      description: incForm.description.trim(),
      status: 'open',
      reported_at: new Date().toISOString(),
    };
    setIncidents(tkaStore.saveSecurityIncident(created));
    tenantStore.addAuditLog({
      school_id: sch?.id || null,
      user_id: user?.id || '00000000-0000-4000-8000-000000000000',
      user_role: 'super_admin',
      user_email: user?.email || 'system@sintesa',
      action: 'CREATE_SECURITY_INCIDENT',
      entity_type: 'SECURITY_INCIDENT',
      entity_id: created.id,
      details: { category: created.category, severity: created.severity },
    });
    setShowAddIncidentModal(false);
    setIncForm({ severity: 'medium', category: 'TAB_SWITCH', school_id: '', description: '' });
    showToast(`Insiden ${created.id} berhasil dicatat.`);
  };

  const handleUpdateIncidentStatus = (
    inc: SecurityIncidentItem,
    nextStatus: SecurityIncidentItem['status']
  ) => {
    const updated: SecurityIncidentItem = {
      ...inc,
      status: nextStatus,
      resolved_at: nextStatus === 'resolved' ? new Date().toISOString() : undefined,
    };
    setIncidents(tkaStore.saveSecurityIncident(updated));
    showToast(`Status insiden ${inc.id} diperbarui menjadi ${nextStatus}.`);
  };

  // Merge manual security incidents + critical security audit actions for visibility
  const filteredIncidents = incidents.filter(
    (i) => incidentFilter === 'all' || i.status === incidentFilter
  );

  const securityAuditEvents = auditLogs.filter((l) =>
    ['DELETE_SCHOOL', 'UPDATE_SCHOOL_STATUS', 'RESET_LOGIN', 'CHANGE_PASSWORD'].includes(l.action)
  );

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
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">Keamanan Sistem</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Pengaturan kebijakan proteksi ujian, pencatatan insiden, dan isolasi multi-tenant.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            <button
              onClick={() => handleTabChange('kebijakan_keamanan')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                activeSubTab === 'kebijakan_keamanan'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Kebijakan Keamanan</span>
            </button>
            <button
              onClick={() => handleTabChange('riwayat_insiden')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                activeSubTab === 'riwayat_insiden'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Riwayat Insiden</span>
            </button>
            <button
              onClick={() => handleTabChange('keamanan_multitenant')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                activeSubTab === 'keamanan_multitenant'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Keamanan Multi-Tenant</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: KEBIJAKAN KEAMANAN */}
      {activeSubTab === 'kebijakan_keamanan' && (
        <form
          onSubmit={handleSavePolicy}
          className="bg-white rounded-xl border border-slate-200 p-5 space-y-5 text-xs"
        >
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900">Kebijakan Keamanan Ujian & Akses</h2>
            <p className="text-xs text-slate-500">
              Parameter standar yang diterapkan untuk integritas pelaksanaan ujian di seluruh sekolah.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="p-4 border border-slate-200 rounded-xl flex items-start justify-between gap-3 cursor-pointer hover:bg-slate-50">
              <div>
                <div className="font-bold text-slate-900">Wajibkan Mode Layar Penuh (Fullscreen)</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Siswa diminta tetap berada pada tampilan ujian penuh selama sesi berlangsung.
                </div>
              </div>
              <input
                type="checkbox"
                checked={policy.enforceFullscreen}
                onChange={(e) => setPolicy({ ...policy, enforceFullscreen: e.target.checked })}
                className="mt-1"
              />
            </label>

            <label className="p-4 border border-slate-200 rounded-xl flex items-start justify-between gap-3 cursor-pointer hover:bg-slate-50">
              <div>
                <div className="font-bold text-slate-900">Kunci Sesi Tunggal per Peserta</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Mencegah login ganda akun siswa di perangkat lain tanpa reset dari proktor.
                </div>
              </div>
              <input
                type="checkbox"
                checked={policy.singleSessionPerStudent}
                onChange={(e) => setPolicy({ ...policy, singleSessionPerStudent: e.target.checked })}
                className="mt-1"
              />
            </label>

            <label className="p-4 border border-slate-200 rounded-xl flex items-start justify-between gap-3 cursor-pointer hover:bg-slate-50">
              <div>
                <div className="font-bold text-slate-900">Tangguhkan Sesi Otomatis Jika Melebihi Batas</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Kunci lembar ujian otomatis ketika peserta melewati batas pelanggaran pindah tab.
                </div>
              </div>
              <input
                type="checkbox"
                checked={policy.autoSuspendOnRepeatedViolation}
                onChange={(e) =>
                  setPolicy({ ...policy, autoSuspendOnRepeatedViolation: e.target.checked })
                }
                className="mt-1"
              />
            </label>

            <div className="p-4 border border-slate-200 rounded-xl space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Maks. Pindah Tab
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={policy.maxTabViolations}
                    onChange={(e) =>
                      setPolicy({ ...policy, maxTabViolations: Number(e.target.value) })
                    }
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Rotasi Token (Menit)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={120}
                    value={policy.tokenRotationMinutes}
                    onChange={(e) =>
                      setPolicy({ ...policy, tokenRotationMinutes: Number(e.target.value) })
                    }
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Min. Panjang Sandi
                  </label>
                  <input
                    type="number"
                    min={6}
                    max={32}
                    value={policy.minPasswordLength}
                    onChange={(e) =>
                      setPolicy({ ...policy, minPasswordLength: Number(e.target.value) })
                    }
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Retensi Log Audit (Hari)
                  </label>
                  <input
                    type="number"
                    min={30}
                    max={1825}
                    value={policy.auditRetentionDays}
                    onChange={(e) =>
                      setPolicy({ ...policy, auditRetentionDays: Number(e.target.value) })
                    }
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono tabular-nums"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <span className="text-[11px] text-slate-500 font-mono">
              Terakhir diperbarui: {new Date(policy.updatedAt).toLocaleString('id-ID')}
            </span>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold inline-flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Simpan Kebijakan Keamanan</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: RIWAYAT INSIDEN */}
      {activeSubTab === 'riwayat_insiden' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Catatan Insiden Keamanan</h2>
                <p className="text-xs text-slate-500">
                  Pelaporan dan tindak lanjut insiden integritas ujian maupun akses sistem.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={incidentFilter}
                  onChange={(e) => setIncidentFilter(e.target.value as any)}
                  className="px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="all">Semua Status ({incidents.length})</option>
                  <option value="open">Terbuka</option>
                  <option value="investigating">Investigasi</option>
                  <option value="resolved">Selesai</option>
                </select>
                <button
                  onClick={() => setShowAddIncidentModal(true)}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Catat Insiden</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-y border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">ID & Waktu</th>
                    <th className="py-2.5 px-3">Sekolah</th>
                    <th className="py-2.5 px-3">Kategori</th>
                    <th className="py-2.5 px-3">Keterangan</th>
                    <th className="py-2.5 px-3">Tingkat</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Tindak Lanjut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredIncidents.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        Belum ada insiden keamanan yang tercatat.
                      </td>
                    </tr>
                  ) : (
                    filteredIncidents.map((inc) => (
                      <tr key={inc.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-3">
                          <div className="font-mono font-bold text-slate-800">{inc.id}</div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {new Date(inc.reported_at).toLocaleString('id-ID')}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-medium text-slate-800">{inc.school_name}</td>
                        <td className="py-3 px-3 font-mono">{inc.category}</td>
                        <td className="py-3 px-3 text-slate-700 max-w-xs">{inc.description}</td>
                        <td className="py-3 px-3 font-bold uppercase">
                          <span
                            className={
                              inc.severity === 'critical' || inc.severity === 'high'
                                ? 'text-rose-700'
                                : inc.severity === 'medium'
                                ? 'text-amber-700'
                                : 'text-slate-600'
                            }
                          >
                            {inc.severity}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-semibold">
                          <span
                            className={
                              inc.status === 'resolved'
                                ? 'text-emerald-700'
                                : inc.status === 'investigating'
                                ? 'text-amber-700'
                                : 'text-rose-700'
                            }
                          >
                            {inc.status === 'resolved'
                              ? 'Selesai'
                              : inc.status === 'investigating'
                              ? 'Investigasi'
                              : 'Terbuka'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right">
                          {inc.status !== 'resolved' && (
                            <select
                              value={inc.status}
                              onChange={(e) =>
                                handleUpdateIncidentStatus(
                                  inc,
                                  e.target.value as SecurityIncidentItem['status']
                                )
                              }
                              className="px-2 py-1 border border-slate-300 rounded bg-white text-[11px]"
                            >
                              <option value="open">Terbuka</option>
                              <option value="investigating">Investigasi</option>
                              <option value="resolved">Tandai Selesai</option>
                            </select>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {securityAuditEvents.length > 0 && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="font-bold text-slate-800">
                  Jejak Audit Keamanan Terkait ({securityAuditEvents.length})
                </div>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {securityAuditEvents.slice(0, 8).map((ev) => (
                    <div
                      key={ev.id}
                      className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-800">{ev.action}</span>
                        <span className="text-slate-500">oleh {ev.user_email}</span>
                      </div>
                      <span className="font-mono text-slate-400">
                        {new Date(ev.created_at).toLocaleString('id-ID')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: KEAMANAN MULTI-TENANT */}
      {activeSubTab === 'keamanan_multitenant' && <TkaMultiTenantView subTab="isolation" />}

      {/* MODAL CATAT INSIDEN */}
      {showAddIncidentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreateIncident}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">Catat Insiden Keamanan Baru</h3>
              <button
                type="button"
                onClick={() => setShowAddIncidentModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Kategori</label>
                  <select
                    value={incForm.category}
                    onChange={(e) =>
                      setIncForm({
                        ...incForm,
                        category: e.target.value as SecurityIncidentItem['category'],
                      })
                    }
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="TAB_SWITCH">Pindah Tab / Aplikasi</option>
                    <option value="MULTI_LOGIN">Login Ganda</option>
                    <option value="SUSPICIOUS_TOKEN">Penyalahgunaan Token</option>
                    <option value="ACCESS_DENIED">Upaya Akses Ditolak</option>
                    <option value="SYSTEM">Gangguan Sistem</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tingkat Dampak</label>
                  <select
                    value={incForm.severity}
                    onChange={(e) =>
                      setIncForm({
                        ...incForm,
                        severity: e.target.value as SecurityIncidentItem['severity'],
                      })
                    }
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="low">Rendah</option>
                    <option value="medium">Sedang</option>
                    <option value="high">Tinggi</option>
                    <option value="critical">Kritis</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Sekolah Terkait</label>
                <select
                  value={incForm.school_id}
                  onChange={(e) => setIncForm({ ...incForm, school_id: e.target.value })}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">Pusat / Lintas Sekolah</option>
                  {schools.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Kronologi / Rincian Insiden *</label>
                <textarea
                  rows={3}
                  required
                  value={incForm.description}
                  onChange={(e) => setIncForm({ ...incForm, description: e.target.value })}
                  placeholder="Jelaskan kejadian dan tindakan sementara yang diambil..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAddIncidentModal(false)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold"
              >
                Simpan Insiden
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

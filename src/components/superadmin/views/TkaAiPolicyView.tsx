import React, { useEffect, useState } from 'react';
import { tkaStore } from '../../../lib/tkaStore';
import { tenantStore } from '../../../lib/supabase';
import { useAuth } from '../../../contexts/AuthContext';
import { AiPolicyConfig, AiProviderChoice, AiSchoolUsageRecord } from '../../../types/tka';
import { School } from '../../../types/database';
import {
  Sparkles,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  CheckCircle,
  Ban,
  Search,
  RotateCcw,
  Sliders,
  Building2,
  Lock,
  Loader2,
  Save,
  Cpu,
} from 'lucide-react';

interface ProviderHealthInfo {
  configured: boolean;
  model: string;
}

interface ServerHealthState {
  loading: boolean;
  reachable: boolean;
  aiConfigured: boolean;
  providers: {
    gemini: ProviderHealthInfo;
    openai: ProviderHealthInfo;
    workers_ai: ProviderHealthInfo;
  };
  error?: string;
  checkedAt?: string;
}

const PROVIDER_CARDS: Array<{
  id: Exclude<AiProviderChoice, 'auto'>;
  name: string;
  secretHint: string;
  strength: string;
}> = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    secretHint: 'GEMINI_API_KEY (Secrets)',
    strength: 'Unggul membaca PDF langsung termasuk tabel & gambar scan.',
  },
  {
    id: 'openai',
    name: 'ChatGPT (OpenAI)',
    secretHint: 'OPENAI_API_KEY (Secrets)',
    strength: 'Model terbaru gpt-6.2-sol, akurat untuk soal HOTS & JSON terstruktur.',
  },
  {
    id: 'workers_ai',
    name: 'Cloudflare Workers AI',
    secretHint: 'Binding [ai] di wrangler.jsonc',
    strength: 'Berjalan native di Cloudflare Worker, cepat & hemat biaya tanpa API key eksternal.',
  },
];

export const TkaAiPolicyView: React.FC = () => {
  const { user } = useAuth();

  const [policy, setPolicy] = useState<AiPolicyConfig>(() => tkaStore.getAiPolicy());
  const [usageMap, setUsageMap] = useState<Record<string, AiSchoolUsageRecord>>(() =>
    tkaStore.getAllSchoolsAiUsageToday()
  );
  const [schools] = useState<School[]>(() => tenantStore.getSchools());

  // Draft state for global form
  const [globalEnabled, setGlobalEnabled] = useState<boolean>(policy.globalEnabled);
  const [allowGenerate, setAllowGenerate] = useState<boolean>(policy.allowGenerateQuestions);
  const [allowImport, setAllowImport] = useState<boolean>(policy.allowDocumentImport);
  const [defaultQuota, setDefaultQuota] = useState<number>(policy.dailyQuotaPerSchool);
  const [preferredProvider, setPreferredProvider] = useState<AiProviderChoice>(
    policy.preferredProvider || 'auto'
  );
  const [autoFallback, setAutoFallback] = useState<boolean>(policy.autoFallback ?? true);

  // Per-school search & filter
  const [searchTerm, setSearchTerm] = useState('');
  const [accessFilter, setAccessFilter] = useState<'all' | 'enabled' | 'disabled'>('all');

  // Custom quota modal per school
  const [editingQuotaSchool, setEditingQuotaSchool] = useState<School | null>(null);
  const [customQuotaInput, setCustomQuotaInput] = useState<string>('');

  const [health, setHealth] = useState<ServerHealthState>({
    loading: true,
    reachable: false,
    aiConfigured: false,
    providers: {
      gemini: { configured: false, model: 'gemini-4-hydrogen' },
      openai: { configured: false, model: 'gpt-6.2-sol' },
      workers_ai: { configured: false, model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast' },
    },
  });

  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const logAction = (action: string, entityId: string, details: Record<string, any>) => {
    tenantStore.addAuditLog({
      school_id: null,
      user_id: user?.id || '20000000-0000-4000-8000-000000000001',
      user_role: 'super_admin',
      user_email: user?.email || 'admin@kemdikbud.edujian.id',
      action,
      entity_type: 'ai_policy',
      entity_id: entityId,
      details,
    });
  };

  const checkServerHealth = async () => {
    setHealth((prev) => ({ ...prev, loading: true, error: undefined }));
    try {
      const resp = await fetch('/api/health');
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      setHealth({
        loading: false,
        reachable: Boolean(data?.ok ?? true),
        aiConfigured: Boolean(data?.aiConfigured),
        providers: {
          gemini: data?.providers?.gemini || {
            configured: Boolean(data?.aiConfigured),
            model: 'gemini-4-hydrogen',
          },
          openai: data?.providers?.openai || {
            configured: false,
            model: 'gpt-6.2-sol',
          },
          workers_ai: data?.providers?.workers_ai || {
            configured: false,
            model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
          },
        },
        checkedAt: new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      });
    } catch (err: any) {
      setHealth((prev) => ({
        ...prev,
        loading: false,
        reachable: false,
        aiConfigured: false,
        error: err?.message || 'Endpoint server tidak terjangkau',
        checkedAt: new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      }));
    }
  };

  useEffect(() => {
    checkServerHealth();
  }, []);

  const refreshLocalState = () => {
    const nextPolicy = tkaStore.getAiPolicy();
    setPolicy(nextPolicy);
    setGlobalEnabled(nextPolicy.globalEnabled);
    setAllowGenerate(nextPolicy.allowGenerateQuestions);
    setAllowImport(nextPolicy.allowDocumentImport);
    setDefaultQuota(nextPolicy.dailyQuotaPerSchool);
    setPreferredProvider(nextPolicy.preferredProvider || 'auto');
    setAutoFallback(nextPolicy.autoFallback ?? true);
    setUsageMap(tkaStore.getAllSchoolsAiUsageToday());
  };

  const handleSaveGlobalPolicy = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = tkaStore.saveAiPolicy({
      globalEnabled,
      allowGenerateQuestions: allowGenerate,
      allowDocumentImport: allowImport,
      dailyQuotaPerSchool: Math.max(0, Math.floor(Number(defaultQuota) || 0)),
      preferredProvider,
      autoFallback,
      updatedBy: user?.email || 'super_admin',
    });
    setPolicy(updated);
    logAction('UPDATE_GLOBAL_AI_POLICY', 'global', {
      globalEnabled: updated.globalEnabled,
      allowGenerateQuestions: updated.allowGenerateQuestions,
      allowDocumentImport: updated.allowDocumentImport,
      dailyQuotaPerSchool: updated.dailyQuotaPerSchool,
      preferredProvider: updated.preferredProvider,
      autoFallback: updated.autoFallback,
    });
    showToast('Kebijakan provider & kuota layanan AI pusat berhasil disimpan.');
  };

  const handleToggleSchoolAi = (school: School) => {
    const currentEnabled = policy.schoolOverrides[school.id]?.enabled ?? true;
    const nextEnabled = !currentEnabled;
    const updated = tkaStore.setSchoolAiOverride(school.id, { enabled: nextEnabled });
    setPolicy(updated);
    logAction(nextEnabled ? 'ENABLE_SCHOOL_AI' : 'DISABLE_SCHOOL_AI', school.id, {
      school_name: school.name,
      npsn: school.npsn,
    });
    showToast(
      `Akses AI untuk ${school.name} berhasil ${nextEnabled ? 'diaktifkan' : 'dinonaktifkan'}.`
    );
  };

  const handleOpenCustomQuota = (school: School) => {
    const override = policy.schoolOverrides[school.id];
    setEditingQuotaSchool(school);
    setCustomQuotaInput(
      override && typeof override.customDailyQuota === 'number'
        ? String(override.customDailyQuota)
        : ''
    );
  };

  const handleSaveCustomQuota = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingQuotaSchool) return;
    const trimmed = customQuotaInput.trim();
    const parsed = trimmed === '' ? null : Math.max(0, Math.floor(Number(trimmed) || 0));
    const updated = tkaStore.setSchoolAiOverride(editingQuotaSchool.id, {
      customDailyQuota: parsed,
    });
    setPolicy(updated);
    logAction('SET_SCHOOL_AI_QUOTA', editingQuotaSchool.id, {
      school_name: editingQuotaSchool.name,
      customDailyQuota: parsed,
    });
    showToast(
      parsed === null
        ? `Kuota AI ${editingQuotaSchool.name} dikembalikan ke standar pusat (${policy.dailyQuotaPerSchool}/hari).`
        : `Kuota khusus ${editingQuotaSchool.name} diatur menjadi ${parsed === 0 ? 'Tanpa Batas' : `${parsed}x/hari`}.`
    );
    setEditingQuotaSchool(null);
  };

  const handleResetSchoolUsage = (school: School) => {
    tkaStore.resetSchoolAiUsageToday(school.id);
    setUsageMap(tkaStore.getAllSchoolsAiUsageToday());
    logAction('RESET_SCHOOL_AI_USAGE', school.id, { school_name: school.name });
    showToast(`Hitungan pemakaian AI hari ini untuk ${school.name} direset ke 0.`);
  };

  const handleResetSchoolOverride = (school: School) => {
    const updated = tkaStore.resetSchoolAiOverride(school.id);
    setPolicy(updated);
    showToast(`Pengaturan AI ${school.name} dikembalikan ke bawaan global.`);
  };

  const totalUsageToday = Object.values(usageMap).reduce((sum, rec) => sum + (rec?.count || 0), 0);
  const disabledSchoolsCount = schools.filter(
    (s) => policy.schoolOverrides[s.id]?.enabled === false
  ).length;
  const activeAiSchoolsCount = policy.globalEnabled ? schools.length - disabledSchoolsCount : 0;

  const filteredSchools = schools.filter((s) => {
    const matchesQuery =
      s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.npsn.includes(searchTerm) ||
      s.city_regency.toLowerCase().includes(searchTerm.toLowerCase());
    const schoolEnabled = policy.globalEnabled && (policy.schoolOverrides[s.id]?.enabled ?? true);
    if (accessFilter === 'enabled') return matchesQuery && schoolEnabled;
    if (accessFilter === 'disabled') return matchesQuery && !schoolEnabled;
    return matchesQuery;
  });

  const activeProviderLabel: Record<AiProviderChoice, string> = {
    auto: 'Otomatis (Auto Fallback)',
    gemini: 'Google Gemini',
    openai: 'ChatGPT (OpenAI)',
    workers_ai: 'Cloudflare Workers AI',
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 text-xs font-semibold border border-slate-700">
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-slate-500">
            Layanan &amp; Sistem / Kontrol Layanan AI
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            Kontrol Mesin &amp; Kuota AI Pusat
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Pilih mesin AI yang digunakan seluruh sekolah (Gemini, ChatGPT, atau Cloudflare Workers AI) serta pantau batas kuota harian.
          </p>
        </div>

        <button
          onClick={() => {
            checkServerHealth();
            refreshLocalState();
          }}
          className="px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold flex items-center gap-2 shrink-0 whitespace-nowrap transition"
        >
          {health.loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5 text-blue-600" />
          )}
          <span>Cek Status Mesin AI</span>
        </button>
      </div>

      {/* Section 1: 3-Provider Health Cards + Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {PROVIDER_CARDS.map((card) => {
          const info = health.providers[card.id];
          return (
            <div
              key={card.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Cpu
                      className={`w-4 h-4 shrink-0 ${
                        info.configured ? 'text-emerald-600' : 'text-slate-400'
                      }`}
                    />
                    <span className="text-sm font-bold text-slate-900">{card.name}</span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border shrink-0 ${
                      health.loading
                        ? 'bg-slate-50 text-slate-500 border-slate-200'
                        : info.configured
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-500 border-slate-200'
                    }`}
                  >
                    {health.loading ? 'Cek...' : info.configured ? 'Siap' : 'Belum Aktif'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">{card.strength}</p>
              </div>

              <div className="pt-2.5 border-t border-slate-100 space-y-1 text-[11px]">
                <div className="flex items-center justify-between gap-2 text-slate-500">
                  <span>Model:</span>
                  <span className="font-mono font-semibold text-slate-800 truncate">{info.model}</span>
                </div>
                <div className="text-[10px] text-slate-400 font-mono truncate">{card.secretHint}</div>
              </div>
            </div>
          );
        })}

        {/* Quick KPI Summary */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between gap-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-[10px] font-semibold text-slate-500">Sekolah Aktif AI</div>
              <div className="text-xl font-black text-slate-900 mt-0.5 font-mono tabular-nums">
                {activeAiSchoolsCount}
                <span className="text-xs font-semibold text-slate-400">/{schools.length}</span>
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-[10px] font-semibold text-slate-500">Dipakai Hari Ini</div>
              <div className="text-xl font-black text-blue-700 mt-0.5 font-mono tabular-nums">
                {totalUsageToday}x
              </div>
            </div>
          </div>

          <div className="pt-2.5 border-t border-slate-100 space-y-1 text-[11px]">
            <div className="flex items-center justify-between gap-2 text-slate-500">
              <span>Mesin Aktif:</span>
              <span className="font-bold text-slate-900 truncate">
                {activeProviderLabel[policy.preferredProvider]}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-slate-500">
              <span>Standar Kuota:</span>
              <span className="font-mono font-bold tabular-nums text-slate-900">
                {policy.dailyQuotaPerSchool === 0 ? 'Tanpa Batas' : `${policy.dailyQuotaPerSchool}x/hari`}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Security Reminder Bar */}
      <div className="px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4 text-slate-500 shrink-0" />
          <span>
            Semua API key (
            <code className="px-1 py-0.5 bg-white border border-slate-200 rounded font-mono text-[11px]">
              GEMINI_API_KEY
            </code>
            ,{' '}
            <code className="px-1 py-0.5 bg-white border border-slate-200 rounded font-mono text-[11px]">
              OPENAI_API_KEY
            </code>
            ) dikelola aman melalui <strong>Settings &gt; Secrets</strong> AI Studio atau Cloudflare Worker Secrets—tidak dimasukkan lewat antarmuka browser.
          </span>
        </div>
        {health.checkedAt && (
          <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
            Dicek: {health.checkedAt}
          </span>
        )}
      </div>

      {!health.loading && !health.aiConfigured && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <div>
            <strong>Belum ada provider AI aktif terdeteksi di server saat ini.</strong>{' '}
            {health.error
              ? `(${health.error})`
              : 'Pastikan GEMINI_API_KEY (atau OPENAI_API_KEY) sudah ditambahkan pada panel Settings > Secrets AI Studio atau Cloudflare Worker Secrets Anda.'}
          </div>
        </div>
      )}

      {/* Section 2: Global Provider & Policy Form */}
      <form
        onSubmit={handleSaveGlobalPolicy}
        className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-4 h-4 text-blue-600 shrink-0" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Pengaturan Mesin AI &amp; Kebijakan Global
              </h2>
              <p className="text-xs text-slate-500">
                Admin Sekolah otomatis mengikuti mesin AI yang dipilih oleh Super Admin di sini.
              </p>
            </div>
          </div>
          <span className="text-[11px] text-slate-400 font-mono tabular-nums">
            Diperbarui: {new Date(policy.updatedAt).toLocaleString('id-ID')}
          </span>
        </div>

        {/* Provider Selector */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-800">
            Pilih Mesin AI Utama (Kendali Pusat)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {(
              [
                {
                  id: 'auto',
                  title: 'Otomatis (Auto Fallback)',
                  desc: 'Memilih provider yang siap secara otomatis & pindah ke cadangan jika limit.',
                },
                {
                  id: 'gemini',
                  title: 'Google Gemini',
                  desc: 'Terbaik untuk baca PDF tabel/scan secara langsung.',
                },
                {
                  id: 'openai',
                  title: 'ChatGPT (gpt-6.2-sol)',
                  desc: 'Model OpenAI terbaru untuk soal HOTS & struktur rapi.',
                },
                {
                  id: 'workers_ai',
                  title: 'Cloudflare Workers AI',
                  desc: 'Native di Cloudflare Worker (Llama 3.3 70B), cepat & hemat.',
                },
              ] as Array<{ id: AiProviderChoice; title: string; desc: string }>
            ).map((opt) => {
              const selected = preferredProvider === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPreferredProvider(opt.id)}
                  className={`p-3.5 rounded-xl border text-left transition space-y-1 ${
                    selected
                      ? 'bg-blue-50 border-blue-500 text-blue-950'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">{opt.title}</span>
                    {selected && <CheckCircle className="w-4 h-4 text-blue-600 shrink-0" />}
                  </div>
                  <p className="text-[11px] text-slate-500 leading-snug">{opt.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Feature & Quota Toggles */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <label className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-start justify-between gap-3 cursor-pointer hover:bg-slate-50 transition">
            <div>
              <div className="font-bold text-slate-900">Sakelar AI Global</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Aktifkan layanan AI di seluruh sekolah.
              </div>
            </div>
            <input
              type="checkbox"
              checked={globalEnabled}
              onChange={(e) => setGlobalEnabled(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
          </label>

          <label className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-start justify-between gap-3 cursor-pointer hover:bg-slate-50 transition">
            <div>
              <div className="font-bold text-slate-900">Fallback Otomatis</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Pindah mesin cadangan bila provider utama sibuk/PDF scan.
              </div>
            </div>
            <input
              type="checkbox"
              checked={autoFallback}
              onChange={(e) => setAutoFallback(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
          </label>

          <label className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-start justify-between gap-3 cursor-pointer hover:bg-slate-50 transition">
            <div>
              <div className="font-bold text-slate-900">Buat Soal AI</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Izinkan generate soal dari topik materi.
              </div>
            </div>
            <input
              type="checkbox"
              checked={allowGenerate}
              onChange={(e) => setAllowGenerate(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
          </label>

          <label className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-start justify-between gap-3 cursor-pointer hover:bg-slate-50 transition">
            <div>
              <div className="font-bold text-slate-900">Import PDF / Word</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Izinkan ekstraksi soal dari file dokumen.
              </div>
            </div>
            <input
              type="checkbox"
              checked={allowImport}
              onChange={(e) => setAllowImport(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
          </label>

          <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5">
            <label htmlFor="default-daily-quota" className="block font-bold text-slate-900">
              Kuota Harian / Sekolah
            </label>
            <div className="flex items-center gap-2">
              <input
                id="default-daily-quota"
                type="number"
                min={0}
                max={1000}
                value={defaultQuota}
                onChange={(e) => setDefaultQuota(Math.max(0, Number(e.target.value)))}
                className="w-20 px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono font-bold text-slate-900 tabular-nums"
              />
              <span className="text-[11px] text-slate-500">
                {defaultQuota === 0 ? 'Tanpa batas' : 'x / hari'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 transition whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Simpan Pengaturan AI Pusat</span>
          </button>
        </div>
      </form>

      {/* Section 3: Per-School Access & Daily Usage Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Building2 className="w-4 h-4 text-slate-600 shrink-0" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Kontrol Akses &amp; Kuota Harian per Sekolah
              </h2>
              <p className="text-xs text-slate-500">
                Nonaktifkan akses sekolah tertentu atau sesuaikan batas kuota harian jika diperlukan.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Cari sekolah atau NPSN..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500 w-52"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => setAccessFilter('all')}
                className={`px-2.5 py-1 rounded-md font-medium transition ${
                  accessFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua
              </button>
              <button
                type="button"
                onClick={() => setAccessFilter('enabled')}
                className={`px-2.5 py-1 rounded-md font-medium transition ${
                  accessFilter === 'enabled' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Aktif
              </button>
              <button
                type="button"
                onClick={() => setAccessFilter('disabled')}
                className={`px-2.5 py-1 rounded-md font-medium transition ${
                  accessFilter === 'disabled' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Nonaktif
              </button>
            </div>
          </div>
        </div>

        {filteredSchools.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            {schools.length === 0
              ? 'Belum ada sekolah yang terdaftar pada sistem.'
              : 'Tidak ada sekolah yang cocok dengan filter pencarian.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Sekolah / NPSN</th>
                  <th className="py-3 px-4">Wilayah</th>
                  <th className="py-3 px-4 text-right">Pemakaian Hari Ini</th>
                  <th className="py-3 px-4 text-right">Batas Harian</th>
                  <th className="py-3 px-4">Status Akses</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSchools.map((s) => {
                  const override = policy.schoolOverrides[s.id];
                  const schoolEnabled = override?.enabled ?? true;
                  const effectiveEnabled = policy.globalEnabled && schoolEnabled;
                  const used = usageMap[s.id]?.count || 0;
                  const hasCustomQuota =
                    override && typeof override.customDailyQuota === 'number';
                  const effectiveLimit = hasCustomQuota
                    ? Math.max(0, override.customDailyQuota as number)
                    : policy.dailyQuotaPerSchool;
                  const pct =
                    effectiveLimit > 0 ? Math.min(100, Math.round((used / effectiveLimit) * 100)) : 0;

                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{s.name}</div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          NPSN {s.npsn}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {s.city_regency} · {s.province}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="font-mono font-bold tabular-nums text-slate-900">
                          {used}x
                        </div>
                        {effectiveLimit > 0 && (
                          <div className="w-24 ml-auto mt-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${
                                pct >= 100
                                  ? 'bg-rose-500'
                                  : pct >= 75
                                  ? 'bg-amber-500'
                                  : 'bg-blue-600'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        <div className="font-bold text-slate-900">
                          {effectiveLimit === 0 ? 'Tanpa Batas' : `${effectiveLimit}x/hari`}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {hasCustomQuota ? 'Kuota Khusus' : 'Standar Pusat'}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {effectiveEnabled ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>Aktif</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-700 font-semibold">
                            <Ban className="w-3.5 h-3.5" />
                            <span>{!policy.globalEnabled ? 'Global Nonaktif' : 'Diblokir Pusat'}</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleSchoolAi(s)}
                            className={`px-2.5 py-1.5 rounded-lg font-semibold border transition whitespace-nowrap ${
                              schoolEnabled
                                ? 'bg-white border-rose-200 text-rose-700 hover:bg-rose-50'
                                : 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
                            }`}
                          >
                            {schoolEnabled ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenCustomQuota(s)}
                            className="px-2.5 py-1.5 rounded-lg font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 transition whitespace-nowrap"
                          >
                            Atur Kuota
                          </button>

                          {used > 0 && (
                            <button
                              type="button"
                              onClick={() => handleResetSchoolUsage(s)}
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 transition"
                              title="Reset pemakaian AI hari ini menjadi 0"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {override && (
                            <button
                              type="button"
                              onClick={() => handleResetSchoolOverride(s)}
                              className="px-2 py-1.5 rounded-lg text-[11px] font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition whitespace-nowrap"
                              title="Kembalikan ke pengaturan standar pusat"
                            >
                              Default
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: Atur Kuota Khusus Sekolah */}
      {editingQuotaSchool && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Atur Kuota AI Harian Sekolah</h3>
                <p className="text-xs text-slate-500">
                  {editingQuotaSchool.name} (NPSN {editingQuotaSchool.npsn})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingQuotaSchool(null)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveCustomQuota} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Batas Permintaan AI / Hari
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  placeholder={`Kosongkan untuk standar (${policy.dailyQuotaPerSchool}/hari)`}
                  value={customQuotaInput}
                  onChange={(e) => setCustomQuotaInput(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums"
                />
                <p className="text-[11px] text-slate-500 mt-1.5">
                  Isi <strong>0</strong> untuk tanpa batas harian, atau kosongkan kolom untuk mengikuti kuota standar pusat ({policy.dailyQuotaPerSchool}x/hari).
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingQuotaSchool(null)}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Simpan Kuota Sekolah</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

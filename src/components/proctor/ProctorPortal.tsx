import React, { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { TutWuriLogo } from '../common/TutWuriLogo';
import { tenantStore } from '../../lib/supabase';
import { tkaStore } from '../../lib/tkaStore';
import { proctorStore } from '../../lib/proctorStore';
import { ProctorBerandaView, ProctorMenuKey } from './views/ProctorBerandaView';
import { ProctorStatusPesertaView } from './views/ProctorStatusPesertaView';
import { ProctorDaftarPesertaView } from './views/ProctorDaftarPesertaView';
import { ProctorStatusTesView } from './views/ProctorStatusTesView';
import { ProctorRequestResetView } from './views/ProctorRequestResetView';
import { ProctorDaftarLoginView } from './views/ProctorDaftarLoginView';
import { ProctorKelompokTesView } from './views/ProctorKelompokTesView';
import { ProctorLaporanPengolahanView } from './views/ProctorLaporanPengolahanView';
import {
  Menu,
  Home,
  RefreshCw,
  LogOut,
  Activity,
  Users,
  PlayCircle,
  RotateCcw,
  LogIn,
  Layers,
  FileSpreadsheet,
  KeyRound,
  CheckCircle2,
} from 'lucide-react';

interface NavMenuItem {
  key: ProctorMenuKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PROCTOR_NAV_ITEMS: NavMenuItem[] = [
  { key: 'beranda', label: 'Beranda', icon: Home },
  { key: 'status_peserta', label: 'Status Peserta', icon: Activity },
  { key: 'daftar_peserta', label: 'Daftar Peserta', icon: Users },
  { key: 'status_tes', label: 'Status Tes', icon: PlayCircle },
  { key: 'request_reset_login', label: 'Request Reset Login', icon: RotateCcw },
  { key: 'daftar_login', label: 'Daftar Login', icon: LogIn },
  { key: 'kelompok_tes', label: 'Kelompok Tes', icon: Layers },
  { key: 'laporan_pengolahan', label: 'Laporan Pengolahan', icon: FileSpreadsheet },
];

export const ProctorPortal: React.FC = () => {
  const { user, currentSchool, logout, syncAllFromSupabase } = useAuth();
  const schoolId = currentSchool?.id || '';

  const [activeMenu, setActiveMenu] = useState<ProctorMenuKey>('beranda');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>(
    () => new Date().toLocaleTimeString('id-ID') + ' WIB'
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [metaVersion, setMetaVersion] = useState<number>(0);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      await syncAllFromSupabase();
      setLastSyncTime(new Date().toLocaleTimeString('id-ID') + ' WIB');
      setMetaVersion((v) => v + 1);
      showToast('Data ruang ujian dan peserta berhasil disinkronkan.');
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    setMetaVersion((v) => v + 1);
  }, [activeMenu, schoolId]);

  // Read live token & pending reset count (triggered on metaVersion changes)
  void metaVersion;
  const schoolTokens = tenantStore.getTokens(schoolId);
  const activeSchoolToken = schoolTokens.find((t) => t.is_active) || null;
  const centerToken = tkaStore.getActiveToken();
  const displayToken = activeSchoolToken?.token_code || centerToken.code || 'BELUM RILIS';
  const pendingResetCount = proctorStore
    .getResetRequests(schoolId)
    .filter((r) => r.status === 'pending').length;

  const initials = (user?.full_name || 'PR')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#f0f2f5] flex flex-col font-sans text-slate-800 antialiased">
      {/* 1. TOP HEADER BAR */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 h-14 flex items-center justify-between px-3 sm:px-6 shadow-xs print:hidden">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition shrink-0"
            title="Sembunyikan / Tampilkan Menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
              Proktor ANBK · {currentSchool?.name || 'Satuan Pendidikan'}
            </div>
            <div className="text-[11px] text-slate-500 font-mono truncate">
              NPSN: {currentSchool?.npsn || '-'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setActiveMenu('status_tes')}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-mono font-bold transition whitespace-nowrap shrink-0"
            title="Lihat / Kelola Token Tes"
          >
            <KeyRound className="w-3.5 h-3.5 text-yellow-300" />
            <span>TOKEN:</span>
            <span className="text-yellow-300 tracking-wider">{displayToken}</span>
          </button>

          <button
            type="button"
            onClick={handleSync}
            disabled={isSyncing}
            className="p-2 text-slate-600 hover:text-blue-700 hover:bg-slate-100 rounded-lg transition shrink-0"
            title="Segarkan Data Ujian"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
          </button>

          <div className="hidden md:flex flex-col text-right leading-tight">
            <span className="text-xs font-bold text-slate-800">
              {user?.full_name || 'Pengawas Ruang'}
            </span>
            <span className="text-[10px] text-slate-500">Proktor / Pengawas</span>
          </div>

          <div
            onClick={() => setActiveMenu('beranda')}
            className="w-8 h-8 rounded-full bg-[#1b365d] text-white flex items-center justify-center font-bold text-xs shadow-xs cursor-pointer shrink-0"
            title={user?.full_name || 'Proktor'}
          >
            {initials}
          </div>
        </div>
      </header>

      {/* 2. BODY LAYOUT: SIDEBAR + WORKSPACE */}
      <div className="flex-1 flex overflow-hidden">
        {sidebarOpen && (
          <aside className="w-68 sm:w-72 bg-white border-r border-slate-200 flex flex-col shrink-0 overflow-x-hidden overflow-y-auto no-scrollbar max-h-[calc(100vh-3.5rem)] select-none print:hidden">
            {/* Institution & Proctor Header */}
            <div className="p-4 flex flex-col items-center text-center border-b border-slate-100">
              {currentSchool?.logo_url ? (
                <img
                  src={currentSchool.logo_url}
                  alt={`Logo ${currentSchool.name}`}
                  className="w-[48px] h-[48px] object-contain mb-2 shrink-0 rounded-lg"
                />
              ) : (
                <TutWuriLogo size={48} className="mb-2 shrink-0" />
              )}
              <div className="font-black text-[13px] tracking-tight text-slate-900 uppercase leading-snug break-words">
                {currentSchool?.name || 'RUANG PROKTOR ANBK'}
              </div>
              <div className="text-[11px] font-semibold text-slate-500 mt-0.5">
                Proktor / Pengawas CBT
              </div>
            </div>

            {/* Dark Navy 3-Action Sub-Bar (ANBK Signature) */}
            <div className="bg-[#1b365d] text-white px-2 py-2 grid grid-cols-3 gap-1 text-[11px] font-medium border-b border-slate-900">
              <button
                type="button"
                onClick={() => setActiveMenu('beranda')}
                className={`flex items-center justify-center gap-1 px-2 py-1.5 rounded transition whitespace-nowrap shrink-0 ${
                  activeMenu === 'beranda'
                    ? 'bg-[#294c7a] font-bold text-white shadow-xs'
                    : 'text-slate-200 hover:bg-[#23426b]'
                }`}
              >
                <Home className="w-3.5 h-3.5 shrink-0" />
                <span>Beranda</span>
              </button>

              <button
                type="button"
                onClick={handleSync}
                disabled={isSyncing}
                className="flex items-center justify-center gap-1 px-2 py-1.5 rounded text-slate-200 hover:bg-[#23426b] transition whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>Segarkan</span>
              </button>

              <button
                type="button"
                onClick={logout}
                className="flex items-center justify-center gap-1 px-2 py-1.5 rounded text-slate-200 hover:text-red-300 hover:bg-[#23426b] transition whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>Keluar</span>
              </button>
            </div>

            {/* 8 ANBK Proktor Menu Items */}
            <nav className="p-2.5 space-y-1 text-xs flex-1">
              {PROCTOR_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeMenu === item.key;
                const showPendingCount =
                  item.key === 'request_reset_login' && pendingResetCount > 0;

                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveMenu(item.key)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left transition whitespace-nowrap ${
                      isActive
                        ? 'bg-blue-600 text-white font-bold shadow-xs'
                        : 'text-slate-700 hover:bg-slate-100 font-medium'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-white' : 'text-slate-500'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </div>
                    {showPendingCount && (
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums shrink-0 ${
                          isActive
                            ? 'bg-white text-blue-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {pendingResetCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Sidebar Footer */}
            <div className="p-3.5 border-t border-slate-100 text-[11px] text-slate-500">
              <div className="font-semibold text-slate-700">SINTESA CBT Proktor</div>
              <div className="text-[10px] text-slate-400 mt-0.5 font-mono tabular-nums">
                Update: {lastSyncTime}
              </div>
            </div>
          </aside>
        )}

        {/* MAIN CONTENT WORKSPACE */}
        <main className="flex-1 p-4 sm:p-6 overflow-y-auto max-h-[calc(100vh-3.5rem)] print:max-h-none print:overflow-visible print:p-0">
          <div className="max-w-7xl mx-auto">
            {activeMenu === 'beranda' && (
              <ProctorBerandaView
                schoolId={schoolId}
                lastSyncTime={lastSyncTime}
                isSyncing={isSyncing}
                onSync={handleSync}
                onNavigate={setActiveMenu}
                onToast={showToast}
              />
            )}

            {activeMenu === 'status_peserta' && (
              <ProctorStatusPesertaView schoolId={schoolId} onToast={showToast} />
            )}

            {activeMenu === 'daftar_peserta' && (
              <ProctorDaftarPesertaView schoolId={schoolId} onToast={showToast} />
            )}

            {activeMenu === 'status_tes' && (
              <ProctorStatusTesView
                schoolId={schoolId}
                onTokenUpdated={() => setMetaVersion((v) => v + 1)}
                onToast={showToast}
              />
            )}

            {activeMenu === 'request_reset_login' && (
              <ProctorRequestResetView
                schoolId={schoolId}
                onRequestsChanged={() => setMetaVersion((v) => v + 1)}
                onToast={showToast}
              />
            )}

            {activeMenu === 'daftar_login' && (
              <ProctorDaftarLoginView schoolId={schoolId} onToast={showToast} />
            )}

            {activeMenu === 'kelompok_tes' && (
              <ProctorKelompokTesView schoolId={schoolId} onToast={showToast} />
            )}

            {activeMenu === 'laporan_pengolahan' && (
              <ProctorLaporanPengolahanView schoolId={schoolId} onToast={showToast} />
            )}
          </div>
        </main>
      </div>

      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-medium border border-slate-700 print:hidden">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};

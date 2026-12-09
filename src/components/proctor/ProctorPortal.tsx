import React, { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { TutWuriLogo } from '../common/TutWuriLogo';
import { tenantStore } from '../../lib/supabase';
import { tkaStore } from '../../lib/tkaStore';
import { proctorStore } from '../../lib/proctorStore';
import { ProctorFeedbackModal, ProctorModalState } from './ProctorFeedbackModal';
import { ProctorBerandaView, ProctorMenuKey } from './views/ProctorBerandaView';
import { ProctorStatusPesertaView } from './views/ProctorStatusPesertaView';
import { ProctorDaftarPesertaView } from './views/ProctorDaftarPesertaView';
import { ProctorStatusTesView } from './views/ProctorStatusTesView';
import { ProctorRequestResetView } from './views/ProctorRequestResetView';
import { ProctorDaftarLoginView } from './views/ProctorDaftarLoginView';
import { ProctorKelompokTesView } from './views/ProctorKelompokTesView';
import { ProctorLaporanPengolahanView } from './views/ProctorLaporanPengolahanView';
import {
  Home,
  ClipboardList,
  User,
  ClipboardCheck,
  RotateCcw,
  UserCheck,
  Users,
  FileCheck2,
  ChevronsLeft,
  ChevronsRight,
  RefreshCw,
  LogOut,
  CheckCircle2,
  Menu,
} from 'lucide-react';

interface NavMenuItem {
  key: ProctorMenuKey;
  label: string;
  breadcrumbSub: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PROCTOR_NAV_ITEMS: NavMenuItem[] = [
  { key: 'beranda', label: 'Beranda', breadcrumbSub: 'Dashboard Proktor', icon: Home },
  {
    key: 'status_peserta',
    label: 'Status Peserta',
    breadcrumbSub: 'List Status Peserta',
    icon: ClipboardList,
  },
  {
    key: 'daftar_peserta',
    label: 'Daftar Peserta',
    breadcrumbSub: 'List Daftar Peserta',
    icon: User,
  },
  {
    key: 'status_tes',
    label: 'Status Tes',
    breadcrumbSub: 'List Status Tes',
    icon: ClipboardCheck,
  },
  {
    key: 'request_reset_login',
    label: 'Request Reset Login',
    breadcrumbSub: 'Permintaan Reset Login',
    icon: RotateCcw,
  },
  {
    key: 'daftar_login',
    label: 'Daftar Login',
    breadcrumbSub: 'List Login Peserta',
    icon: UserCheck,
  },
  {
    key: 'kelompok_tes',
    label: 'Kelompok Tes',
    breadcrumbSub: 'List Kelompok Tes',
    icon: Users,
  },
  {
    key: 'laporan_pengolahan',
    label: 'Laporan Pengolahan',
    breadcrumbSub: 'Rekap & Berita Acara',
    icon: FileCheck2,
  },
];

export const ProctorPortal: React.FC = () => {
  const { user, currentSchool, logout, syncAllFromSupabase } = useAuth();
  const schoolId = currentSchool?.id || '';

  const [activeMenu, setActiveMenu] = useState<ProctorMenuKey>('beranda');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [userMenuOpen, setUserMenuOpen] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>(
    () => new Date().toLocaleTimeString('id-ID') + ' WIB'
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [feedbackModal, setFeedbackModal] = useState<ProctorModalState | null>(null);
  const [metaVersion, setMetaVersion] = useState<number>(0);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const showSuccessModal = (message: string, title = 'Success', highlightCode?: string) => {
    setFeedbackModal({
      isOpen: true,
      type: 'success',
      title,
      message,
      highlightCode,
    });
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

  void metaVersion;
  const schoolTokens = tenantStore.getTokens(schoolId);
  const activeSchoolToken = schoolTokens.find((t) => t.is_active) || null;
  const centerToken = tkaStore.getActiveToken();
  const displayToken = activeSchoolToken?.token_code || centerToken.code || '';
  const pendingResetCount = proctorStore
    .getResetRequests(schoolId)
    .filter((r) => r.status === 'pending').length;

  const activeNav = PROCTOR_NAV_ITEMS.find((i) => i.key === activeMenu) || PROCTOR_NAV_ITEMS[0];

  const initials = (user?.full_name || 'P')
    .split(' ')
    .filter(Boolean)
    .slice(0, 1)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  const schoolCodeLabel = currentSchool?.npsn
    ? `SIM-SINTESA-${currentSchool.npsn.slice(-4)}`
    : 'SIM-SINTESA-SD';

  return (
    <div className="min-h-screen bg-[#edf0f5] flex font-sans text-slate-800 antialiased">
      {/* 1. LEFT SIDEBAR (Deep Royal Blue SINTESA Proktor Style) */}
      <aside
        className={`${
          sidebarCollapsed ? 'w-18' : 'w-64'
        } hidden md:flex flex-col shrink-0 relative overflow-hidden bg-gradient-to-b from-[#04237a] via-[#062b92] to-[#0a37b4] text-white select-none transition-all duration-200 print:hidden`}
      >
        {/* Subtle bottom curved wave accent matching screenshot */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 w-80 h-80 rounded-full bg-white/[0.04]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-36 left-10 w-72 h-72 rounded-full bg-white/[0.03]"
        />

        {/* Top Brand Row: Tut Wuri + SINTESA + << Collapse */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <TutWuriLogo size={30} className="shrink-0" />
            {!sidebarCollapsed && (
              <span className="font-extrabold text-lg tracking-wide text-white whitespace-nowrap">
                SINTESA
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            className="p-1.5 text-blue-200 hover:text-white hover:bg-white/10 rounded transition shrink-0"
            title={sidebarCollapsed ? 'Perluas Menu' : 'Ciutkan Menu'}
          >
            {sidebarCollapsed ? (
              <ChevronsRight className="w-4 h-4" />
            ) : (
              <ChevronsLeft className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* 8 Navigation Menu Items */}
        <nav className="flex-1 py-4 space-y-0.5 text-[13px] relative z-10 overflow-y-auto no-scrollbar">
          {PROCTOR_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeMenu === item.key;
            const showPending = item.key === 'request_reset_login' && pendingResetCount > 0;

            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveMenu(item.key)}
                title={sidebarCollapsed ? item.label : undefined}
                className={`w-full flex items-center ${
                  sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-5'
                } py-3 text-left transition whitespace-nowrap ${
                  isActive
                    ? 'bg-[#02144d] text-white font-semibold'
                    : 'text-blue-100/90 hover:bg-white/10 hover:text-white font-medium'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-[18px] h-[18px] shrink-0 ${
                      isActive ? 'text-white' : 'text-blue-200/90'
                    }`}
                  />
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </div>
                {!sidebarCollapsed && showPending && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-bold tabular-nums shrink-0">
                    {pendingResetCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Actions */}
        <div className="relative z-10 border-t border-white/10 p-3 space-y-1 text-xs">
          <button
            type="button"
            onClick={handleSync}
            disabled={isSyncing}
            title="Sinkronkan Data"
            className={`w-full flex items-center ${
              sidebarCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3'
            } py-2 rounded text-blue-100 hover:bg-white/10 hover:text-white transition whitespace-nowrap disabled:opacity-60`}
          >
            <RefreshCw className={`w-4 h-4 shrink-0 ${isSyncing ? 'animate-spin' : ''}`} />
            {!sidebarCollapsed && <span>Segarkan Data</span>}
          </button>
          <button
            type="button"
            onClick={logout}
            title="Keluar"
            className={`w-full flex items-center ${
              sidebarCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3'
            } py-2 rounded text-blue-100 hover:bg-rose-500/20 hover:text-rose-200 transition whitespace-nowrap`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Keluar</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex print:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-gradient-to-b from-[#04237a] via-[#062b92] to-[#0a37b4] text-white flex flex-col z-10">
            <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <TutWuriLogo size={28} />
                <span className="font-extrabold text-lg tracking-wide text-white">SINTESA</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-blue-200 hover:text-white"
              >
                <ChevronsLeft className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 py-3 space-y-0.5 text-[13px] overflow-y-auto">
              {PROCTOR_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeMenu === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setActiveMenu(item.key);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-5 py-3 text-left transition ${
                      isActive ? 'bg-[#02144d] text-white font-semibold' : 'text-blue-100 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="w-[18px] h-[18px] shrink-0" />
                      <span>{item.label}</span>
                    </div>
                    {item.key === 'request_reset_login' && pendingResetCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-bold tabular-nums">
                        {pendingResetCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-white/10">
              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded text-xs text-blue-100 hover:bg-rose-500/20"
              >
                <LogOut className="w-4 h-4" />
                <span>Keluar</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* 2. RIGHT WORKSPACE COLUMN */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top White Header Bar */}
        <header className="bg-white h-16 border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md"
              title="Menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h2 className="text-sm sm:text-base font-semibold tracking-wide text-slate-700 uppercase truncate">
              SISTEM INFORMASI TES DAN ASESMEN
            </h2>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0 relative">
            {/* Quick Token Indicator */}
            {displayToken && (
              <button
                type="button"
                onClick={() => setActiveMenu('status_tes')}
                className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-mono text-slate-700 transition whitespace-nowrap"
                title="Klik untuk membuka Status Tes & Token"
              >
                <span className="text-slate-500 font-sans font-semibold">Token:</span>
                <span className="font-bold text-[#0070cc] tracking-wider">{displayToken}</span>
              </button>
            )}

            {/* School / Code Identity */}
            <div className="hidden sm:flex flex-col items-end leading-tight">
              <div className="text-xs font-bold text-slate-800 max-w-[200px] truncate">
                {currentSchool?.name || 'Satuan Pendidikan'}
              </div>
              <div className="text-[11px] font-mono text-slate-500">
                {schoolCodeLabel}
              </div>
            </div>

            {/* Square Vivid Blue Avatar Badge (matches screenshot top-right "D") */}
            <button
              type="button"
              onClick={() => setUserMenuOpen((prev) => !prev)}
              className="w-9 h-9 rounded-md bg-[#0095ff] hover:bg-[#0080e0] text-white font-bold text-sm flex items-center justify-center shadow-xs transition cursor-pointer shrink-0"
              title={`${user?.full_name || 'Proktor'} (${user?.email || ''})`}
            >
              {initials}
            </button>

            {userMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setUserMenuOpen(false)}
                />
                <div className="absolute right-0 top-12 z-40 w-60 bg-white rounded-lg border border-slate-200 shadow-lg p-3 space-y-2.5 text-xs">
                  <div className="pb-2 border-b border-slate-100">
                    <div className="font-bold text-slate-900 truncate">
                      {user?.full_name || 'Proktor Ruang'}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">{user?.email || '-'}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {currentSchool?.name || '-'} · NPSN {currentSchool?.npsn || '-'}
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                    Sinkron: {lastSyncTime}
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        handleSync();
                      }}
                      className="flex-1 py-1.5 px-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded font-semibold"
                    >
                      Segarkan
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        logout();
                      }}
                      className="flex-1 py-1.5 px-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded font-semibold"
                    >
                      Keluar
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </header>

        {/* Sub-Header Breadcrumb Row (matches "Status Tes | 🏠 • List Status Tes") */}
        <div className="px-4 sm:px-6 pt-4 pb-2 flex items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-3 text-xs sm:text-[13px]">
            <span className="font-semibold text-slate-700">{activeNav.label}</span>
            <span className="text-slate-300">|</span>
            <button
              type="button"
              onClick={() => setActiveMenu('beranda')}
              className="text-slate-400 hover:text-slate-600 transition"
              title="Kembali ke Beranda"
            >
              <Home className="w-3.5 h-3.5" />
            </button>
            <span className="text-slate-400">•</span>
            <span className="text-slate-500">{activeNav.breadcrumbSub}</span>
          </div>
          <div className="hidden sm:block text-[11px] text-slate-500 font-mono tabular-nums">
            Update: {lastSyncTime}
          </div>
        </div>

        {/* Main Workspace Container */}
        <main className="flex-1 px-4 sm:px-6 pb-6 pt-2 overflow-y-auto print:p-0 print:overflow-visible">
          <div className="max-w-[1360px] mx-auto">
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
              <ProctorStatusPesertaView
                schoolId={schoolId}
                onToast={showToast}
                onSuccessModal={showSuccessModal}
              />
            )}

            {activeMenu === 'daftar_peserta' && (
              <ProctorDaftarPesertaView schoolId={schoolId} onToast={showToast} />
            )}

            {activeMenu === 'status_tes' && (
              <ProctorStatusTesView
                schoolId={schoolId}
                onTokenUpdated={() => setMetaVersion((v) => v + 1)}
                onToast={showToast}
                onSuccessModal={showSuccessModal}
              />
            )}

            {activeMenu === 'request_reset_login' && (
              <ProctorRequestResetView
                schoolId={schoolId}
                onRequestsChanged={() => setMetaVersion((v) => v + 1)}
                onToast={showToast}
                onSuccessModal={showSuccessModal}
              />
            )}

            {activeMenu === 'daftar_login' && (
              <ProctorDaftarLoginView
                schoolId={schoolId}
                onToast={showToast}
                onSuccessModal={showSuccessModal}
              />
            )}

            {activeMenu === 'kelompok_tes' && (
              <ProctorKelompokTesView
                schoolId={schoolId}
                onToast={showToast}
                onSuccessModal={showSuccessModal}
              />
            )}

            {activeMenu === 'laporan_pengolahan' && (
              <ProctorLaporanPengolahanView
                schoolId={schoolId}
                onToast={showToast}
                onSuccessModal={showSuccessModal}
              />
            )}
          </div>
        </main>
      </div>

      {/* Centered SweetAlert-Style Feedback Modal (matches screenshot) */}
      <ProctorFeedbackModal modal={feedbackModal} onClose={() => setFeedbackModal(null)} />

      {/* Subtle Toast Notification for non-modal quick feedback */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 bg-slate-900 text-white px-4 py-2.5 rounded-lg shadow-lg text-xs font-medium border border-slate-700 print:hidden">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};

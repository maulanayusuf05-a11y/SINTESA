import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { TutWuriLogo } from '../common/TutWuriLogo';
import { TkaDashboardView } from './views/TkaDashboardView';
import { TkaDataMasterView } from './views/TkaDataMasterView';
import { TkaVerifikasiPendaftaranView } from './views/TkaVerifikasiPendaftaranView';
import { TkaKelolaSekolahView } from './views/TkaKelolaSekolahView';
import { TkaAdministrasiTesView } from './views/TkaAdministrasiTesView';
import { TkaPengaturanAkunView } from './views/TkaPengaturanAkunView';
import { TkaManajemenUjianView } from './views/TkaManajemenUjianView';
import { TkaBankSoalPusatView } from './views/TkaBankSoalPusatView';
import { TkaKalenderUjianView } from './views/TkaKalenderUjianView';
import { TkaMonitoringPlatformView } from './views/TkaMonitoringPlatformView';
import { TkaHasilAnalisisView } from './views/TkaHasilAnalisisView';
import { TkaKeamananSistemView } from './views/TkaKeamananSistemView';
import { TkaInformasiPengumumanView } from './views/TkaInformasiPengumumanView';
import { TkaLogAktivitasView } from './views/TkaLogAktivitasView';
import { TkaPengaturanSistemView } from './views/TkaPengaturanSistemView';
import { tenantStore } from '../../lib/supabase';
import { tkaStore } from '../../lib/tkaStore';
import { SchoolPermissionRequest } from '../../types/tka';
import {
  Menu,
  Home,
  Settings,
  LogOut,
  LayoutDashboard,
  BarChart3,
  Ticket,
  Building2,
  Users,
  ShieldCheck,
  Radio,
  UserCog,
  Bell,
  CheckCircle,
  XCircle,
  Layers,
  KeyRound,
  FileText,
  UserCheck,
  Plus,
  Send,
  ChevronDown,
  Database,
  ShieldAlert,
  ClipboardList,
  ClipboardCheck,
  Tag,
  Sliders,
  CalendarRange,
  Calendar,
  Sparkles,
  BookOpen,
  Activity,
  Megaphone,
  Shield,
  LogIn,
  HardDrive,
} from 'lucide-react';

export const SuperAdminPortal: React.FC = () => {
  const { logout, user } = useAuth();

  // Navigation State
  const [activeMenu, setActiveMenu] = useState<string>('dashboard');
  const [activeSubMenu, setActiveSubMenu] = useState<string>('');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [dataMasterExpanded, setDataMasterExpanded] = useState<boolean>(false);
  const [userMgmtExpanded, setUserMgmtExpanded] = useState<boolean>(false);
  const [examMgmtExpanded, setExamMgmtExpanded] = useState<boolean>(false);
  const [bankSoalExpanded, setBankSoalExpanded] = useState<boolean>(false);
  const [calendarExpanded, setCalendarExpanded] = useState<boolean>(false);
  const [monitoringExpanded, setMonitoringExpanded] = useState<boolean>(false);
  const [resultsExpanded, setResultsExpanded] = useState<boolean>(false);
  const [securityExpanded, setSecurityExpanded] = useState<boolean>(false);
  const [infoExpanded, setInfoExpanded] = useState<boolean>(false);
  const [logsExpanded, setLogsExpanded] = useState<boolean>(false);
  const [settingsExpanded, setSettingsExpanded] = useState<boolean>(false);

  const systemSettings = tkaStore.getSystemSettings();

  // Data
  const schools = tenantStore.getSchools();
  const students = tenantStore.getStudents();

  // Modals state for Alert (Notification) & User (School Permission Requests)
  const [showAlertModal, setShowAlertModal] = useState<boolean>(false);
  const [showPermissionModal, setShowPermissionModal] = useState<boolean>(false);
  const [permissionFilter, setPermissionFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [showNewPermModal, setShowNewPermModal] = useState<boolean>(false);
  const [rejectingPerm, setRejectingPerm] = useState<SchoolPermissionRequest | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>('Persyaratan administratif belum lengkap');
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);

  // New permission form state
  const [permSchoolName, setPermSchoolName] = useState(schools[0]?.name || '');
  const [permNpsn, setPermNpsn] = useState(schools[0]?.npsn || '');
  const [permProctor, setPermProctor] = useState('');
  const [permType, setPermType] = useState<SchoolPermissionRequest['request_type']>('UJIAN_SUSULAN');
  const [permTitle, setPermTitle] = useState('');
  const [permReason, setPermReason] = useState('');
  const [permCount, setPermCount] = useState(5);
  const pendingSchools = schools.filter((s) => s.status === 'pending');
  const pendingCount = pendingSchools.length;

  const tickets = tkaStore.getTickets();
  const openTickets = tickets.filter((t) => t.status === 'open' || t.status === 'in_progress');
  const openTicketCount = openTickets.length;

  const [permissionRequests, setPermissionRequests] = useState<SchoolPermissionRequest[]>(() =>
    tkaStore.getPermissionRequests()
  );
  const pendingPermissions = permissionRequests.filter((p) => p.status === 'pending');
  const pendingPermCount = pendingPermissions.length;

  // Total alert notifications count (Verifikasi pending + Tiket bantuan open + Permohonan izin pending)
  const totalAlertCount = pendingCount + openTicketCount + pendingPermCount;

  const navigateTo = (menu: string, sub = '') => {
    // Map legacy routes cleanly to the restructured parent menu & submenu
    if (menu === 'kelola_sekolah') {
      setActiveMenu('data_master');
      setActiveSubMenu('kelola_sekolah');
      setDataMasterExpanded(true);
      return;
    }
    if (menu === 'verifikasi_pendaftaran') {
      setActiveMenu('data_master');
      setActiveSubMenu('verifikasi_pendaftaran');
      setDataMasterExpanded(true);
      return;
    }
    if (menu === 'data_peserta' || menu === 'peserta') {
      setActiveMenu('data_master');
      setActiveSubMenu('data_peserta');
      setDataMasterExpanded(true);
      return;
    }
    if (menu === 'pengaturan_akun') {
      setActiveMenu('manajemen_pengguna');
      setActiveSubMenu('pengaturan_akun');
      setUserMgmtExpanded(true);
      return;
    }
    if (menu === 'administrasi_pusat' || menu === 'adm_token') {
      setActiveMenu('manajemen_ujian');
      setActiveSubMenu('rilis_token');
      setExamMgmtExpanded(true);
      return;
    }
    if (menu === 'rekap_laporan' || menu === 'monitoring_nasional' || menu === 'rekap_nasional') {
      setActiveMenu('hasil_analisis');
      setActiveSubMenu('rekapitulasi_hasil');
      setResultsExpanded(true);
      return;
    }
    if (menu === 'keamanan_multitenant' || menu === 'multitenant_schools') {
      setActiveMenu('keamanan_sistem');
      setActiveSubMenu('keamanan_multitenant');
      setSecurityExpanded(true);
      return;
    }
    if (menu === 'tiket_bantuan') {
      setActiveMenu('informasi_pengumuman');
      setActiveSubMenu('tiket_bantuan');
      setInfoExpanded(true);
      return;
    }
    if (menu === 'kontrol_ai') {
      setActiveMenu('pengaturan_sistem');
      setActiveSubMenu('kontrol_ai');
      setSettingsExpanded(true);
      return;
    }

    setActiveMenu(menu);
    setActiveSubMenu(sub);

    if (menu === 'data_master') setDataMasterExpanded(true);
    if (menu === 'manajemen_pengguna') setUserMgmtExpanded(true);
    if (menu === 'manajemen_ujian') setExamMgmtExpanded(true);
    if (menu === 'bank_soal_pusat') setBankSoalExpanded(true);
    if (menu === 'kalender_ujian') setCalendarExpanded(true);
    if (menu === 'monitoring_platform') setMonitoringExpanded(true);
    if (menu === 'hasil_analisis') setResultsExpanded(true);
    if (menu === 'keamanan_sistem') setSecurityExpanded(true);
    if (menu === 'informasi_pengumuman') setInfoExpanded(true);
    if (menu === 'log_aktivitas') setLogsExpanded(true);
    if (menu === 'pengaturan_sistem') setSettingsExpanded(true);
  };

  const showToast = (msg: string) => {
    setFeedbackToast(msg);
    setTimeout(() => setFeedbackToast(null), 4000);
  };

  // Handle Approve Permission
  const handleApprovePermission = (perm: SchoolPermissionRequest) => {
    tkaStore.updatePermissionRequest(perm.id, 'approved');
    setPermissionRequests(tkaStore.getPermissionRequests());
    tenantStore.addAuditLog({
      school_id: perm.school_id,
      user_id: user?.id || '20000000-0000-4000-8000-000000000001',
      user_role: 'super_admin',
      user_email: user?.email || 'admin@kemdikbud.edujian.id',
      action: 'APPROVE_PERMISSION',
      entity_type: 'SCHOOL_PERMISSION',
      entity_id: perm.id,
      details: { title: perm.title, school: perm.school_name },
    });
    showToast(`Permohonan izin "${perm.title}" dari ${perm.school_name} telah disetujui!`);
  };

  // Handle Reject Permission (via Modal)
  const handleRejectPermission = (perm: SchoolPermissionRequest) => {
    setRejectingPerm(perm);
    setRejectionReason('Persyaratan administratif belum lengkap');
  };

  const handleConfirmRejectPermission = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingPerm) return;
    const finalReason = rejectionReason.trim() || 'Ditolak oleh Administrator Pusat';
    tkaStore.updatePermissionRequest(rejectingPerm.id, 'rejected', finalReason);
    setPermissionRequests(tkaStore.getPermissionRequests());
    tenantStore.addAuditLog({
      school_id: rejectingPerm.school_id,
      user_id: user?.id || '20000000-0000-4000-8000-000000000001',
      user_role: 'super_admin',
      user_email: user?.email || 'admin@kemdikbud.edujian.id',
      action: 'REJECT_PERMISSION',
      entity_type: 'SCHOOL_PERMISSION',
      entity_id: rejectingPerm.id,
      details: { reason: finalReason, title: rejectingPerm.title, school: rejectingPerm.school_name },
    });
    showToast(`Permohonan izin dari ${rejectingPerm.school_name} telah ditolak.`);
    setRejectingPerm(null);
  };

  // Submit New Permission Request
  const handleCreatePermission = (e: React.FormEvent) => {
    e.preventDefault();
    if (!permTitle.trim() || !permReason.trim() || !permSchoolName.trim()) return;

    const matchedSchool = schools.find(
      (s) => s.npsn === permNpsn.trim() || s.name.toLowerCase() === permSchoolName.trim().toLowerCase()
    );

    tkaStore.addPermissionRequest({
      school_id: matchedSchool?.id || schools[0]?.id || '',
      school_name: permSchoolName.trim(),
      npsn: permNpsn.trim(),
      proctor_or_admin: permProctor.trim() || user?.full_name || 'Operator Sekolah',
      request_type: permType,
      title: permTitle.trim(),
      reason: permReason.trim(),
      student_count: permCount,
    });

    setPermissionRequests(tkaStore.getPermissionRequests());
    setShowNewPermModal(false);
    setPermTitle('');
    setPermReason('');
    showToast('Permohonan izin baru dari sekolah berhasil dicatat ke sistem pusat.');
  };

  const filteredPermissions = permissionRequests.filter((p) => {
    if (permissionFilter === 'all') return true;
    return p.status === permissionFilter;
  });

  return (
    <div className="min-h-screen bg-[#f0f2f5] flex flex-col font-sans text-slate-800 antialiased">
      {/* Toast Feedback */}
      {feedbackToast && (
        <div className="fixed top-16 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl border border-slate-700 text-xs sm:text-sm font-semibold flex items-center gap-2 animate-bounce">
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{feedbackToast}</span>
          <button onClick={() => setFeedbackToast(null)} className="ml-2 text-slate-400 hover:text-white">✕</button>
        </div>
      )}

      {/* 1. TOP HEADER / APP BAR */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 h-14 flex items-center justify-between px-3 sm:px-6 shadow-xs">
        {/* Left: Sidebar toggle + Institution Badge */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition"
            title="Sembunyikan / Tampilkan Menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>

        {/* Right: Alert Symbol, User Permission Symbol, Superadmin Avatar */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* SIMBOL ALERT (Notifikasi Verifikasi Pendaftaran, Tiket Bantuan Admin Sekolah, dll) */}
          <button
            onClick={() => setShowAlertModal(true)}
            className="relative p-2 text-slate-600 hover:text-amber-600 hover:bg-amber-50 rounded-xl transition cursor-pointer border border-transparent hover:border-amber-200"
            title="Pusat Notifikasi & Siaga (Verifikasi Pendaftaran & Tiket Bantuan)"
          >
            <Bell className="w-5 h-5" />
            {totalAlertCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-red-600 text-white text-[10px] font-black flex items-center justify-center shadow-xs animate-pulse">
                {totalAlertCount}
              </span>
            )}
          </button>

          {/* SIMBOL USER (Sekolah yang Meminta Izin) */}
          <button
            onClick={() => setShowPermissionModal(true)}
            className="relative p-2 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition cursor-pointer border border-transparent hover:border-blue-200"
            title="Sekolah yang Meminta Izin (Permohonan Izin Operasional, Sesi & Ujian Susulan)"
          >
            <UserCheck className="w-5 h-5" />
            {pendingPermCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-blue-600 text-white text-[10px] font-black flex items-center justify-center shadow-xs">
                {pendingPermCount}
              </span>
            )}
          </button>

          {/* Super Admin Avatar */}
          <div
            onClick={() => navigateTo('pengaturan_akun')}
            className="w-8 h-8 rounded-full bg-[#f97316] text-white flex items-center justify-center font-bold text-xs shadow-xs cursor-pointer hover:ring-2 hover:ring-orange-300 transition"
            title="Profil Pengguna Super Admin Pusat"
          >
            <span>SA</span>
          </div>
        </div>
      </header>

      {/* 2. BODY LAYOUT: SIDEBAR + MAIN CONTENT */}
      <div className="flex-1 flex overflow-hidden">
        {/* LEFT SIDEBAR: SUPERADMIN NATIONAL AUTHORITY */}
        {sidebarOpen && (
          <aside className="w-72 bg-white border-r border-slate-200 flex flex-col shrink-0 overflow-x-hidden overflow-y-auto no-scrollbar max-h-[calc(100vh-3.5rem)] select-none">
            {/* Kemdikbud Header */}
            <div className="p-4 flex flex-col items-center text-center border-b border-slate-100">
              <TutWuriLogo size={52} className="mb-2 shrink-0" />
              <div className="font-black text-[14px] tracking-wide text-slate-800 uppercase leading-snug break-words">
                {systemSettings.identity.appName || 'SINTESA PUSAT'}
              </div>
              <div className="text-[10px] font-semibold text-slate-500 leading-tight mt-0.5 max-w-[240px]">
                {systemSettings.identity.appSubtitle || 'Sistem Informasi Tes dan Asesmen'}
              </div>
            </div>

            {/* Dark Blue 3-Action Sub-Bar: [Dashboard] [Pengaturan] [Keluar] */}
            <div className="bg-[#1b365d] text-white px-2 py-2 grid grid-cols-3 gap-1 text-[11px] font-medium border-b border-slate-900">
              <button
                onClick={() => navigateTo('dashboard')}
                className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded transition whitespace-nowrap ${
                  activeMenu === 'dashboard'
                    ? 'bg-[#294c7a] font-bold text-white shadow-xs'
                    : 'text-slate-200 hover:bg-[#23426b]'
                }`}
                title="Menuju Dashboard"
              >
                <Home className="w-3.5 h-3.5 shrink-0" />
                <span>Dashboard</span>
              </button>

              <button
                onClick={() => navigateTo('pengaturan_sistem', 'identitas_aplikasi')}
                className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded transition whitespace-nowrap ${
                  activeMenu === 'pengaturan_sistem'
                    ? 'bg-[#294c7a] font-bold text-white shadow-xs'
                    : 'text-slate-200 hover:bg-[#23426b]'
                }`}
                title="Pengaturan Sistem Pusat"
              >
                <Settings className="w-3.5 h-3.5 shrink-0" />
                <span>Pengaturan</span>
              </button>

              <button
                onClick={logout}
                className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded text-slate-200 hover:text-red-300 hover:bg-[#23426b] transition whitespace-nowrap"
                title="Keluar dari Portal"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>Keluar</span>
              </button>
            </div>

            {/* Navigation Menu List */}
            <nav className="p-2 space-y-1 text-xs">
              {/* SECTION 1: PENGAWASAN & DATA MASTER */}
              <div className="px-3 pt-2 pb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                PENGAWASAN & DATA MASTER
              </div>

              {/* Dashboard */}
              <button
                onClick={() => navigateTo('dashboard')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition ${
                  activeMenu === 'dashboard'
                    ? 'bg-blue-50 text-blue-700 font-bold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <LayoutDashboard className="w-4 h-4 text-slate-500 shrink-0" />
                  <span className="leading-snug break-words">Dashboard</span>
                </div>
              </button>

              {/* Manajemen Sekolah */}
              <div className="space-y-0.5">
                <button
                  onClick={() => {
                    if (activeMenu !== 'data_master') {
                      navigateTo('data_master', 'data_sekolah');
                    } else {
                      setDataMasterExpanded(!dataMasterExpanded);
                    }
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition ${
                    activeMenu === 'data_master'
                      ? 'bg-blue-50 text-blue-800 font-bold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <Database className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="leading-snug break-words">Manajemen Sekolah</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {pendingCount > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black">
                        {pendingCount}
                      </span>
                    )}
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                        dataMasterExpanded ? 'rotate-180' : ''
                      }`}
                    />
                  </div>
                </button>

                {dataMasterExpanded && (
                  <div className="pl-6 pr-1 py-1 space-y-1 border-l-2 border-blue-200 ml-4 my-0.5">
                    <button
                      onClick={() => navigateTo('data_master', 'data_sekolah')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'data_master' &&
                        (activeSubMenu === 'data_sekolah' || activeSubMenu === 'schools' || !activeSubMenu)
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Building2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Data Sekolah</span>
                      </div>
                      <span
                        className={`text-[10px] font-mono ${
                          activeMenu === 'data_master' &&
                          (activeSubMenu === 'data_sekolah' || activeSubMenu === 'schools' || !activeSubMenu)
                            ? 'text-blue-100 font-bold'
                            : 'text-slate-400'
                        }`}
                      >
                        {schools.length}
                      </span>
                    </button>

                    <button
                      onClick={() => navigateTo('data_master', 'data_peserta')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'data_master' &&
                        (activeSubMenu === 'data_peserta' || activeSubMenu === 'students')
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Users className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Data Peserta</span>
                      </div>
                      <span
                        className={`text-[10px] font-mono ${
                          activeMenu === 'data_master' &&
                          (activeSubMenu === 'data_peserta' || activeSubMenu === 'students')
                            ? 'text-blue-100 font-bold'
                            : 'text-slate-400'
                        }`}
                      >
                        {students.length}
                      </span>
                    </button>

                    <button
                      onClick={() => navigateTo('data_master', 'verifikasi_pendaftaran')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'data_master' && activeSubMenu === 'verifikasi_pendaftaran'
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Verifikasi Pendaftaran</span>
                      </div>
                      {pendingCount > 0 && (
                        <span
                          className={`text-[10px] font-mono ${
                            activeMenu === 'data_master' && activeSubMenu === 'verifikasi_pendaftaran'
                              ? 'text-blue-100 font-bold'
                              : 'text-amber-600 font-bold'
                          }`}
                        >
                          {pendingCount}
                        </span>
                      )}
                    </button>

                    <button
                      onClick={() => navigateTo('data_master', 'kelola_sekolah')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'data_master' && activeSubMenu === 'kelola_sekolah'
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Sliders className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Kelola Sekolah</span>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              {/* Manajemen Pengguna */}
              <div className="space-y-0.5">
                <button
                  onClick={() => {
                    if (activeMenu !== 'manajemen_pengguna') {
                      navigateTo('manajemen_pengguna', 'data_pengguna');
                    } else {
                      setUserMgmtExpanded(!userMgmtExpanded);
                    }
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition ${
                    activeMenu === 'manajemen_pengguna'
                      ? 'bg-blue-50 text-blue-800 font-bold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <UserCheck className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="leading-snug break-words">Manajemen Pengguna</span>
                  </div>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                      userMgmtExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {userMgmtExpanded && (
                  <div className="pl-6 pr-1 py-1 space-y-1 border-l-2 border-blue-200 ml-4 my-0.5">
                    <button
                      onClick={() => navigateTo('manajemen_pengguna', 'data_pengguna')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'manajemen_pengguna' &&
                        (activeSubMenu === 'data_pengguna' || !activeSubMenu)
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <UserCheck className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Data Pengguna</span>
                      </div>
                      <span
                        className={`text-[10px] font-mono ${
                          activeMenu === 'manajemen_pengguna' &&
                          (activeSubMenu === 'data_pengguna' || !activeSubMenu)
                            ? 'text-blue-100 font-bold'
                            : 'text-slate-400'
                        }`}
                      >
                        {tenantStore.getProfiles().length}
                      </span>
                    </button>

                    <button
                      onClick={() => navigateTo('manajemen_pengguna', 'pengaturan_akun')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'manajemen_pengguna' && activeSubMenu === 'pengaturan_akun'
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <UserCog className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Akun Superadmin</span>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              {/* Monitoring Platform */}
              <div className="space-y-0.5">
                <button
                  onClick={() => {
                    if (activeMenu !== 'monitoring_platform') {
                      navigateTo('monitoring_platform', 'monitoring_sekolah');
                    } else {
                      setMonitoringExpanded(!monitoringExpanded);
                    }
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition ${
                    activeMenu === 'monitoring_platform'
                      ? 'bg-blue-50 text-blue-800 font-bold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <Radio className="w-4 h-4 text-rose-500 shrink-0" />
                    <span className="leading-snug break-words">Monitoring Platform</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                        monitoringExpanded ? 'rotate-180' : ''
                      }`}
                    />
                  </div>
                </button>

                {monitoringExpanded && (
                  <div className="pl-6 pr-1 py-1 space-y-1 border-l-2 border-blue-200 ml-4 my-0.5">
                    <button
                      onClick={() => navigateTo('monitoring_platform', 'monitoring_sekolah')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'monitoring_platform' &&
                        (activeSubMenu === 'monitoring_sekolah' || !activeSubMenu)
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Building2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Monitoring Sekolah</span>
                      </div>
                    </button>

                    <button
                      onClick={() => navigateTo('monitoring_platform', 'monitoring_ujian')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'monitoring_platform' && activeSubMenu === 'monitoring_ujian'
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Radio className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Monitoring Pelaksanaan Ujian</span>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              {/* SECTION 2: AKADEMIK & OPERASIONAL UJIAN */}
              <div className="px-3 pt-4 pb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                AKADEMIK & OPERASIONAL UJIAN
              </div>

              {/* Bank Soal Pusat (Menggantikan Rekap dan Laporan) */}
              <div className="space-y-0.5">
                <button
                  onClick={() => {
                    if (activeMenu !== 'bank_soal_pusat') {
                      navigateTo('bank_soal_pusat', 'mata_pelajaran');
                    } else {
                      setBankSoalExpanded(!bankSoalExpanded);
                    }
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition ${
                    activeMenu === 'bank_soal_pusat'
                      ? 'bg-blue-50 text-blue-800 font-bold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <BookOpen className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="leading-snug break-words">Bank Soal Pusat</span>
                  </div>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                      bankSoalExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {bankSoalExpanded && (
                  <div className="pl-6 pr-1 py-1 space-y-1 border-l-2 border-blue-200 ml-4 my-0.5">
                    <button
                      onClick={() => navigateTo('bank_soal_pusat', 'mata_pelajaran')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'bank_soal_pusat' &&
                        (activeSubMenu === 'mata_pelajaran' || !activeSubMenu)
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <BookOpen className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Mata Pelajaran</span>
                      </div>
                      <span
                        className={`text-[10px] font-mono ${
                          activeMenu === 'bank_soal_pusat' &&
                          (activeSubMenu === 'mata_pelajaran' || !activeSubMenu)
                            ? 'text-blue-100 font-bold'
                            : 'text-slate-400'
                        }`}
                      >
                        {tenantStore.getSubjects().length}
                      </span>
                    </button>

                    <button
                      onClick={() => navigateTo('bank_soal_pusat', 'kategori_soal')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'bank_soal_pusat' && activeSubMenu === 'kategori_soal'
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Tag className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Kategori Soal</span>
                      </div>
                      <span
                        className={`text-[10px] font-mono ${
                          activeMenu === 'bank_soal_pusat' && activeSubMenu === 'kategori_soal'
                            ? 'text-blue-100 font-bold'
                            : 'text-slate-400'
                        }`}
                      >
                        {tkaStore.getQuestionCategories().length}
                      </span>
                    </button>

                    <button
                      onClick={() => navigateTo('bank_soal_pusat', 'kumpulan_soal')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'bank_soal_pusat' && activeSubMenu === 'kumpulan_soal'
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Layers className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Kumpulan Soal</span>
                      </div>
                      <span
                        className={`text-[10px] font-mono ${
                          activeMenu === 'bank_soal_pusat' && activeSubMenu === 'kumpulan_soal'
                            ? 'text-blue-100 font-bold'
                            : 'text-slate-400'
                        }`}
                      >
                        {tkaStore.getCentralQuestions().length}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {/* Manajemen Ujian */}
              <div className="space-y-0.5">
                <button
                  onClick={() => {
                    if (activeMenu !== 'manajemen_ujian') {
                      navigateTo('manajemen_ujian', 'jenis_ujian');
                    } else {
                      setExamMgmtExpanded(!examMgmtExpanded);
                    }
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition ${
                    activeMenu === 'manajemen_ujian'
                      ? 'bg-blue-50 text-blue-800 font-bold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <ClipboardList className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="leading-snug break-words">Manajemen Ujian</span>
                  </div>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                      examMgmtExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {examMgmtExpanded && (
                  <div className="pl-6 pr-1 py-1 space-y-1 border-l-2 border-blue-200 ml-4 my-0.5">
                    <button
                      onClick={() => navigateTo('manajemen_ujian', 'jenis_ujian')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'manajemen_ujian' &&
                        (activeSubMenu === 'jenis_ujian' || !activeSubMenu)
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Tag className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Jenis Ujian</span>
                      </div>
                      <span
                        className={`text-[10px] font-mono ${
                          activeMenu === 'manajemen_ujian' &&
                          (activeSubMenu === 'jenis_ujian' || !activeSubMenu)
                            ? 'text-blue-100 font-bold'
                            : 'text-slate-400'
                        }`}
                      >
                        {tkaStore.getExamTypes().length}
                      </span>
                    </button>

                    <button
                      onClick={() => navigateTo('manajemen_ujian', 'konfigurasi_ujian')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'manajemen_ujian' && activeSubMenu === 'konfigurasi_ujian'
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Sliders className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Konfigurasi Ujian</span>
                      </div>
                      <span
                        className={`text-[10px] font-mono ${
                          activeMenu === 'manajemen_ujian' && activeSubMenu === 'konfigurasi_ujian'
                            ? 'text-blue-100 font-bold'
                            : 'text-slate-400'
                        }`}
                      >
                        {tkaStore.getExamConfigs().length}
                      </span>
                    </button>

                    <button
                      onClick={() => navigateTo('manajemen_ujian', 'rilis_token')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'manajemen_ujian' && activeSubMenu === 'rilis_token'
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <KeyRound className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Rilis Token & Jadwal</span>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              {/* Kalender Ujian */}
              <div className="space-y-0.5">
                <button
                  onClick={() => {
                    if (activeMenu !== 'kalender_ujian') {
                      navigateTo('kalender_ujian', 'periode_ujian');
                    } else {
                      setCalendarExpanded(!calendarExpanded);
                    }
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition ${
                    activeMenu === 'kalender_ujian'
                      ? 'bg-blue-50 text-blue-800 font-bold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <CalendarRange className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="leading-snug break-words">Kalender Ujian</span>
                  </div>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                      calendarExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {calendarExpanded && (
                  <div className="pl-6 pr-1 py-1 space-y-1 border-l-2 border-blue-200 ml-4 my-0.5">
                    <button
                      onClick={() => navigateTo('kalender_ujian', 'periode_ujian')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'kalender_ujian' &&
                        (activeSubMenu === 'periode_ujian' || !activeSubMenu)
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <CalendarRange className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Periode Ujian</span>
                      </div>
                      <span
                        className={`text-[10px] font-mono ${
                          activeMenu === 'kalender_ujian' &&
                          (activeSubMenu === 'periode_ujian' || !activeSubMenu)
                            ? 'text-blue-100 font-bold'
                            : 'text-slate-400'
                        }`}
                      >
                        {tkaStore.getExamPeriods().length}
                      </span>
                    </button>

                    <button
                      onClick={() => navigateTo('kalender_ujian', 'kalender_akademik')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'kalender_ujian' && activeSubMenu === 'kalender_akademik'
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Kalender Akademik Ujian</span>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              {/* Hasil dan Analisis */}
              <div className="space-y-0.5">
                <button
                  onClick={() => {
                    if (activeMenu !== 'hasil_analisis') {
                      navigateTo('hasil_analisis', 'rekapitulasi_hasil');
                    } else {
                      setResultsExpanded(!resultsExpanded);
                    }
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition ${
                    activeMenu === 'hasil_analisis'
                      ? 'bg-blue-50 text-blue-800 font-bold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <BarChart3 className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="leading-snug break-words">Hasil dan Analisis</span>
                  </div>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                      resultsExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {resultsExpanded && (
                  <div className="pl-6 pr-1 py-1 space-y-1 border-l-2 border-blue-200 ml-4 my-0.5">
                    <button
                      onClick={() => navigateTo('hasil_analisis', 'rekapitulasi_hasil')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'hasil_analisis' &&
                        (activeSubMenu === 'rekapitulasi_hasil' || !activeSubMenu)
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Rekapitulasi Hasil</span>
                      </div>
                    </button>

                    <button
                      onClick={() => navigateTo('hasil_analisis', 'analisis_nilai')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'hasil_analisis' && activeSubMenu === 'analisis_nilai'
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Analisis Nilai</span>
                      </div>
                    </button>

                    <button
                      onClick={() => navigateTo('hasil_analisis', 'analisis_butir_soal')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'hasil_analisis' && activeSubMenu === 'analisis_butir_soal'
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Analisis Butir Soal</span>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              {/* SECTION 3: KEAMANAN, INFORMASI & SISTEM */}
              <div className="px-3 pt-4 pb-1 text-[10px] font-bold tracking-wider text-purple-700 uppercase flex items-center justify-between">
                <span>KEAMANAN, INFORMASI & SISTEM</span>
              </div>

              {/* Keamanan Sistem */}
              <div className="space-y-0.5">
                <button
                  onClick={() => {
                    if (activeMenu !== 'keamanan_sistem') {
                      navigateTo('keamanan_sistem', 'kebijakan_keamanan');
                    } else {
                      setSecurityExpanded(!securityExpanded);
                    }
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition ${
                    activeMenu === 'keamanan_sistem'
                      ? 'bg-purple-100 text-purple-900 font-bold'
                      : 'text-slate-700 hover:bg-purple-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <Shield className="w-4 h-4 text-purple-600 shrink-0" />
                    <span className="leading-snug break-words">Keamanan Sistem</span>
                  </div>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                      securityExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {securityExpanded && (
                  <div className="pl-6 pr-1 py-1 space-y-1 border-l-2 border-purple-200 ml-4 my-0.5">
                    <button
                      onClick={() => navigateTo('keamanan_sistem', 'kebijakan_keamanan')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'keamanan_sistem' &&
                        (activeSubMenu === 'kebijakan_keamanan' || !activeSubMenu)
                          ? 'bg-purple-700 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-purple-50'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Shield className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Kebijakan Keamanan</span>
                      </div>
                    </button>

                    <button
                      onClick={() => navigateTo('keamanan_sistem', 'riwayat_insiden')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'keamanan_sistem' && activeSubMenu === 'riwayat_insiden'
                          ? 'bg-purple-700 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-purple-50'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Riwayat Insiden</span>
                      </div>
                    </button>

                    <button
                      onClick={() => navigateTo('keamanan_sistem', 'keamanan_multitenant')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'keamanan_sistem' && activeSubMenu === 'keamanan_multitenant'
                          ? 'bg-purple-700 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-purple-50'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Layers className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Keamanan Multi-Tenant</span>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              {/* Informasi dan Pengumuman */}
              <div className="space-y-0.5">
                <button
                  onClick={() => {
                    if (activeMenu !== 'informasi_pengumuman') {
                      navigateTo('informasi_pengumuman', 'pengumuman');
                    } else {
                      setInfoExpanded(!infoExpanded);
                    }
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition ${
                    activeMenu === 'informasi_pengumuman'
                      ? 'bg-blue-50 text-blue-800 font-bold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <Megaphone className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="leading-snug break-words">Informasi dan Pengumuman</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {openTicketCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-bold">
                        {openTicketCount}
                      </span>
                    )}
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                        infoExpanded ? 'rotate-180' : ''
                      }`}
                    />
                  </div>
                </button>

                {infoExpanded && (
                  <div className="pl-6 pr-1 py-1 space-y-1 border-l-2 border-blue-200 ml-4 my-0.5">
                    <button
                      onClick={() => navigateTo('informasi_pengumuman', 'pengumuman')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'informasi_pengumuman' &&
                        (activeSubMenu === 'pengumuman' || !activeSubMenu)
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Megaphone className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Pengumuman</span>
                      </div>
                    </button>

                    <button
                      onClick={() => navigateTo('informasi_pengumuman', 'panduan_bantuan')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'informasi_pengumuman' && activeSubMenu === 'panduan_bantuan'
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <BookOpen className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Panduan dan Bantuan</span>
                      </div>
                    </button>

                    <button
                      onClick={() => navigateTo('informasi_pengumuman', 'tiket_bantuan')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'informasi_pengumuman' && activeSubMenu === 'tiket_bantuan'
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Ticket className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Tiket Bantuan Sekolah</span>
                      </div>
                      {openTicketCount > 0 && (
                        <span
                          className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                            activeMenu === 'informasi_pengumuman' && activeSubMenu === 'tiket_bantuan'
                              ? 'bg-white text-blue-700'
                              : 'bg-red-500 text-white'
                          }`}
                        >
                          {openTicketCount}
                        </span>
                      )}
                    </button>
                  </div>
                )}
              </div>

              {/* Log Aktivitas */}
              <div className="space-y-0.5">
                <button
                  onClick={() => {
                    if (activeMenu !== 'log_aktivitas') {
                      navigateTo('log_aktivitas', 'log_login');
                    } else {
                      setLogsExpanded(!logsExpanded);
                    }
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition ${
                    activeMenu === 'log_aktivitas'
                      ? 'bg-blue-50 text-blue-800 font-bold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <Activity className="w-4 h-4 text-slate-600 shrink-0" />
                    <span className="leading-snug break-words">Log Aktivitas</span>
                  </div>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                      logsExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {logsExpanded && (
                  <div className="pl-6 pr-1 py-1 space-y-1 border-l-2 border-blue-200 ml-4 my-0.5">
                    <button
                      onClick={() => navigateTo('log_aktivitas', 'log_login')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'log_aktivitas' &&
                        (activeSubMenu === 'log_login' || !activeSubMenu)
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <LogIn className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Log Login</span>
                      </div>
                    </button>

                    <button
                      onClick={() => navigateTo('log_aktivitas', 'log_pengguna')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'log_aktivitas' && activeSubMenu === 'log_pengguna'
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Activity className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Log Aktivitas Pengguna</span>
                      </div>
                    </button>

                    <button
                      onClick={() => navigateTo('log_aktivitas', 'log_perubahan_data')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'log_aktivitas' && activeSubMenu === 'log_perubahan_data'
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Database className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Log Perubahan Data</span>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              {/* Pengaturan Sistem */}
              <div className="space-y-0.5">
                <button
                  onClick={() => {
                    if (activeMenu !== 'pengaturan_sistem') {
                      navigateTo('pengaturan_sistem', 'identitas_aplikasi');
                    } else {
                      setSettingsExpanded(!settingsExpanded);
                    }
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition ${
                    activeMenu === 'pengaturan_sistem'
                      ? 'bg-blue-50 text-blue-800 font-bold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <Settings className="w-4 h-4 text-slate-600 shrink-0" />
                    <span className="leading-snug break-words">Pengaturan Sistem</span>
                  </div>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                      settingsExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {settingsExpanded && (
                  <div className="pl-6 pr-1 py-1 space-y-1 border-l-2 border-blue-200 ml-4 my-0.5">
                    <button
                      onClick={() => navigateTo('pengaturan_sistem', 'identitas_aplikasi')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'pengaturan_sistem' &&
                        (activeSubMenu === 'identitas_aplikasi' || !activeSubMenu)
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Building2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Identitas Aplikasi</span>
                      </div>
                    </button>

                    <button
                      onClick={() => navigateTo('pengaturan_sistem', 'konfigurasi_umum')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'pengaturan_sistem' && activeSubMenu === 'konfigurasi_umum'
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Sliders className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Konfigurasi Umum</span>
                      </div>
                    </button>

                    <button
                      onClick={() => navigateTo('pengaturan_sistem', 'kontrol_ai')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'pengaturan_sistem' && activeSubMenu === 'kontrol_ai'
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Kontrol Layanan AI</span>
                      </div>
                    </button>

                    <button
                      onClick={() => navigateTo('pengaturan_sistem', 'penyimpanan_backup')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'pengaturan_sistem' && activeSubMenu === 'penyimpanan_backup'
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <HardDrive className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Penyimpanan dan Backup</span>
                      </div>
                    </button>

                    <button
                      onClick={() => navigateTo('pengaturan_sistem', 'notifikasi_sistem')}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition ${
                        activeMenu === 'pengaturan_sistem' && activeSubMenu === 'notifikasi_sistem'
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Bell className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Notifikasi Sistem</span>
                      </div>
                    </button>
                  </div>
                )}
              </div>
            </nav>
          </aside>
        )}

        {/* 3. CENTER / MAIN VIEW AREA */}
        <main className="flex-1 p-4 sm:p-6 lg:p-7 overflow-y-auto max-w-7xl w-full mx-auto">
          {activeMenu === 'dashboard' && (
            <TkaDashboardView onNavigate={(menu, sub) => navigateTo(menu, sub)} />
          )}

          {activeMenu === 'data_master' && activeSubMenu === 'verifikasi_pendaftaran' && (
            <TkaVerifikasiPendaftaranView onSchoolApproved={() => {}} />
          )}

          {activeMenu === 'data_master' && activeSubMenu === 'kelola_sekolah' && (
            <TkaKelolaSekolahView />
          )}

          {activeMenu === 'data_master' &&
            activeSubMenu !== 'verifikasi_pendaftaran' &&
            activeSubMenu !== 'kelola_sekolah' && (
              <TkaDataMasterView
                subTab={activeSubMenu || 'data_sekolah'}
                onNavigate={(sub) => navigateTo('data_master', sub)}
              />
            )}

          {activeMenu === 'manajemen_pengguna' && activeSubMenu === 'pengaturan_akun' && (
            <TkaPengaturanAkunView />
          )}

          {activeMenu === 'manajemen_pengguna' && activeSubMenu !== 'pengaturan_akun' && (
            <TkaDataMasterView
              subTab="data_pengguna"
              standaloneSection="manajemen_pengguna"
              onNavigate={() => navigateTo('manajemen_pengguna', 'data_pengguna')}
            />
          )}

          {activeMenu === 'manajemen_ujian' && activeSubMenu === 'rilis_token' && (
            <TkaAdministrasiTesView subTab="token" />
          )}

          {activeMenu === 'manajemen_ujian' && activeSubMenu !== 'rilis_token' && (
            <TkaManajemenUjianView
              subTab={activeSubMenu || 'jenis_ujian'}
              onNavigate={(sub) => {
                if (sub === 'periode_ujian') {
                  navigateTo('kalender_ujian', 'periode_ujian');
                } else {
                  navigateTo('manajemen_ujian', sub);
                }
              }}
            />
          )}

          {activeMenu === 'bank_soal_pusat' && (
            <TkaBankSoalPusatView
              subTab={activeSubMenu || 'mata_pelajaran'}
              onNavigate={(sub) => navigateTo('bank_soal_pusat', sub)}
            />
          )}

          {activeMenu === 'kalender_ujian' && (
            <TkaKalenderUjianView
              subTab={activeSubMenu || 'periode_ujian'}
              onNavigate={(sub) => navigateTo('kalender_ujian', sub)}
            />
          )}

          {activeMenu === 'monitoring_platform' && (
            <TkaMonitoringPlatformView
              subTab={activeSubMenu || 'monitoring_sekolah'}
              onNavigate={(sub) => navigateTo('monitoring_platform', sub)}
            />
          )}

          {activeMenu === 'hasil_analisis' && (
            <TkaHasilAnalisisView
              subTab={activeSubMenu || 'rekapitulasi_hasil'}
              onNavigate={(sub) => navigateTo('hasil_analisis', sub)}
            />
          )}

          {activeMenu === 'keamanan_sistem' && (
            <TkaKeamananSistemView
              subTab={activeSubMenu || 'kebijakan_keamanan'}
              onNavigate={(sub) => navigateTo('keamanan_sistem', sub)}
            />
          )}

          {activeMenu === 'informasi_pengumuman' && (
            <TkaInformasiPengumumanView
              subTab={activeSubMenu || 'pengumuman'}
              onNavigate={(sub) => navigateTo('informasi_pengumuman', sub)}
            />
          )}

          {activeMenu === 'log_aktivitas' && (
            <TkaLogAktivitasView
              subTab={activeSubMenu || 'log_login'}
              onNavigate={(sub) => navigateTo('log_aktivitas', sub)}
            />
          )}

          {activeMenu === 'pengaturan_sistem' && (
            <TkaPengaturanSistemView
              subTab={activeSubMenu || 'identitas_aplikasi'}
              onNavigate={(sub) => navigateTo('pengaturan_sistem', sub)}
            />
          )}
        </main>
      </div>

      {/* ========================================================================= */}
      {/* MODAL 1: PUSAT NOTIFIKASI & SIAGA (DIPICU OLEH SIMBOL ALERT)             */}
      {/* ========================================================================= */}
      {showAlertModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden text-slate-800 animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
                  <Bell className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-base font-bold tracking-tight">Pusat Notifikasi & Siaga SINTESA</h3>
                  <p className="text-xs text-amber-100">
                    Notifikasi verifikasi pendaftaran sekolah, usulan tiket bantuan, dan permohonan izin
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowAlertModal(false)}
                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center text-sm transition"
              >
                ✕
              </button>
            </div>

            {/* Quick KPI Counters */}
            <div className="grid grid-cols-3 gap-2 p-4 bg-amber-50/50 border-b border-amber-100 text-center">
              <div className="p-2.5 bg-white rounded-xl border border-amber-200/80 shadow-xs">
                <div className="text-[10px] font-bold text-amber-700 uppercase">Verifikasi Pending</div>
                <div className="text-lg font-black text-amber-950 mt-0.5">{pendingCount} Sekolah</div>
              </div>
              <div className="p-2.5 bg-white rounded-xl border border-amber-200/80 shadow-xs">
                <div className="text-[10px] font-bold text-red-700 uppercase">Tiket Bantuan Aktif</div>
                <div className="text-lg font-black text-red-950 mt-0.5">{openTicketCount} Tiket</div>
              </div>
              <div className="p-2.5 bg-white rounded-xl border border-amber-200/80 shadow-xs">
                <div className="text-[10px] font-bold text-blue-700 uppercase">Permohonan Izin</div>
                <div className="text-lg font-black text-blue-950 mt-0.5">{pendingPermCount} Permintaan</div>
              </div>
            </div>

            {/* Notification Items List */}
            <div className="p-5 overflow-y-auto space-y-4 flex-1 text-xs">
              {/* SECTION A: VERIFIKASI PENDAFTARAN SEKOLAH */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                  <span className="flex items-center gap-1.5 text-amber-800">
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                    <span>Verifikasi Pendaftaran Satuan Pendidikan ({pendingCount})</span>
                  </span>
                  <button
                    onClick={() => {
                      setShowAlertModal(false);
                      navigateTo('verifikasi_pendaftaran');
                    }}
                    className="text-blue-600 hover:text-blue-800 font-semibold"
                  >
                    Buka Halaman Verifikasi →
                  </button>
                </div>

                {pendingSchools.length === 0 ? (
                  <div className="p-3 bg-slate-50 rounded-xl text-slate-400 text-center text-xs">
                    Semua sekolah telah diverifikasi. Tidak ada pendaftaran pending.
                  </div>
                ) : (
                  pendingSchools.map((sch) => (
                    <div
                      key={sch.id}
                      className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-xl flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-bold text-slate-900 text-xs sm:text-sm">{sch.name}</div>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          NPSN: <span className="font-mono font-semibold">{sch.npsn}</span> • {sch.city_regency}, {sch.province}
                        </div>
                        <div className="text-[10px] text-amber-700 font-medium mt-1">
                          Menunggu verifikasi keabsahan data & penetapan status aktif
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setShowAlertModal(false);
                          navigateTo('verifikasi_pendaftaran');
                        }}
                        className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold shrink-0 transition"
                      >
                        Periksa Berkas
                      </button>
                    </div>
                  ))
                )}
              </div>

              {/* SECTION B: ADMIN SEKOLAH YANG MENGUSULKAN TIKET BANTUAN */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                  <span className="flex items-center gap-1.5 text-red-800">
                    <Ticket className="w-3.5 h-3.5 text-red-600" />
                    <span>Usulan Tiket Bantuan dari Admin Sekolah ({openTicketCount})</span>
                  </span>
                  <button
                    onClick={() => {
                      setShowAlertModal(false);
                      navigateTo('tiket_bantuan');
                    }}
                    className="text-blue-600 hover:text-blue-800 font-semibold"
                  >
                    Buka Posko Tiket →
                  </button>
                </div>

                {openTickets.length === 0 ? (
                  <div className="p-3 bg-slate-50 rounded-xl text-slate-400 text-center text-xs">
                    Tidak ada tiket bantuan yang berstatus terbuka saat ini.
                  </div>
                ) : (
                  openTickets.map((tkt) => (
                    <div
                      key={tkt.id}
                      className="p-3.5 bg-red-50/60 border border-red-200 rounded-xl flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] font-bold bg-red-100 text-red-800 px-1.5 py-0.5 rounded">
                            {tkt.id}
                          </span>
                          <span className="font-bold text-slate-900 text-xs">{tkt.school_name}</span>
                        </div>
                        <div className="font-semibold text-slate-800 text-xs">{tkt.subject}</div>
                        <div className="text-[11px] text-slate-600 line-clamp-1">{tkt.description}</div>
                        <div className="text-[10px] text-slate-400">
                          Diajukan oleh: <span className="font-medium text-slate-700">{tkt.proctor_name}</span>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setShowAlertModal(false);
                          navigateTo('tiket_bantuan');
                        }}
                        className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold shrink-0 transition"
                      >
                        Tanggapi
                      </button>
                    </div>
                  ))
                )}
              </div>

              {/* SECTION C: PERMOHONAN IZIN SEKOLAH PREVIEW */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                  <span className="flex items-center gap-1.5 text-blue-800">
                    <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                    <span>Permohonan Izin Sekolah ({pendingPermCount})</span>
                  </span>
                  <button
                    onClick={() => {
                      setShowAlertModal(false);
                      setShowPermissionModal(true);
                    }}
                    className="text-blue-600 hover:text-blue-800 font-semibold"
                  >
                    Buka Detail Izin Sekolah →
                  </button>
                </div>

                {pendingPermissions.map((perm) => (
                  <div
                    key={perm.id}
                    className="p-3 bg-blue-50/60 border border-blue-200 rounded-xl flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-bold text-slate-900">{perm.school_name}</div>
                      <div className="text-[11px] text-slate-700">{perm.title}</div>
                      <div className="text-[10px] text-blue-700 font-medium mt-0.5">
                        Tipe: {perm.request_type.replace(/_/g, ' ')} • {perm.student_count || 0} Siswa
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setShowAlertModal(false);
                        setShowPermissionModal(true);
                      }}
                      className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shrink-0"
                    >
                      Tinjau
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <span className="text-[11px] text-slate-500">
                Pusat Komando Asesmen Pendidikan & Sistem Siaga Real-Time
              </span>
              <button
                onClick={() => setShowAlertModal(false)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold text-xs rounded-lg transition"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: SEKOLAH YANG MEMINTA IZIN (DIPICU OLEH SIMBOL USER)             */}
      {/* ========================================================================= */}
      {showPermissionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden text-slate-800 animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-800 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                  <UserCheck className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="text-base font-bold tracking-tight">
                    Sekolah yang Meminta Izin (Permohonan Izin Satuan Pendidikan)
                  </h3>
                  <p className="text-xs text-blue-100">
                    Otoritas Super Admin Pusat untuk menyetujui ujian susulan, sesi tambahan, reset massal, & dispensasi
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowNewPermModal(true)}
                  className="px-3 py-1.5 bg-white text-blue-800 hover:bg-blue-50 rounded-lg text-xs font-bold flex items-center gap-1 shadow-xs transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Permohonan</span>
                </button>
                <button
                  onClick={() => setShowPermissionModal(false)}
                  className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center text-sm transition"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Filter Tabs */}
            <div className="px-6 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2 text-xs">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPermissionFilter('all')}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                    permissionFilter === 'all'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Semua ({permissionRequests.length})
                </button>
                <button
                  onClick={() => setPermissionFilter('pending')}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                    permissionFilter === 'pending'
                      ? 'bg-amber-500 text-slate-950 font-bold shadow-xs'
                      : 'text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Menunggu Persetujuan ({pendingPermCount})
                </button>
                <button
                  onClick={() => setPermissionFilter('approved')}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                    permissionFilter === 'approved'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Disetujui ({permissionRequests.filter((p) => p.status === 'approved').length})
                </button>
                <button
                  onClick={() => setPermissionFilter('rejected')}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                    permissionFilter === 'rejected'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Ditolak ({permissionRequests.filter((p) => p.status === 'rejected').length})
                </button>
              </div>

              <span className="text-[11px] text-slate-500 font-medium">
                Persetujuan langsung berlaku otomatis ke server proktor sekolah
              </span>
            </div>

            {/* List of Requests */}
            <div className="p-6 overflow-y-auto space-y-4 flex-1 text-xs">
              {filteredPermissions.length === 0 ? (
                <div className="p-12 text-center text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  <UserCheck className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                  <div className="font-semibold text-slate-600">Tidak ada permohonan izin dalam filter ini</div>
                  <div className="text-slate-400 text-[11px] mt-0.5">
                    Permohonan dispensasi atau ujian susulan dari sekolah akan muncul di sini.
                  </div>
                </div>
              ) : (
                filteredPermissions.map((perm) => (
                  <div
                    key={perm.id}
                    className={`p-4 rounded-xl border transition shadow-xs space-y-3 ${
                      perm.status === 'pending'
                        ? 'bg-amber-50/50 border-amber-200'
                        : perm.status === 'approved'
                        ? 'bg-white border-emerald-200'
                        : 'bg-white border-rose-200'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                          {perm.id}
                        </span>
                        <span className="font-bold text-slate-900 text-sm">{perm.school_name}</span>
                        <span className="font-mono text-[11px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                          NPSN: {perm.npsn}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            perm.status === 'pending'
                              ? 'bg-amber-100 text-amber-800 border border-amber-300 animate-pulse'
                              : perm.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              : 'bg-rose-100 text-rose-800 border border-rose-300'
                          }`}
                        >
                          {perm.status === 'pending'
                            ? 'Menunggu Persetujuan'
                            : perm.status === 'approved'
                            ? 'Telah Disetujui'
                            : 'Ditolak'}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">
                          {perm.request_type.replace(/_/g, ' ')}
                        </span>
                        <span className="font-bold text-slate-800 text-xs sm:text-sm">{perm.title}</span>
                      </div>
                      <p className="text-slate-600 leading-relaxed text-xs">{perm.reason}</p>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                      <div className="flex items-center gap-3">
                        <span>
                          Pengaju: <strong className="text-slate-700">{perm.proctor_or_admin}</strong>
                        </span>
                        {perm.student_count && (
                          <span>
                            Siswa: <strong className="text-slate-700">{perm.student_count} anak</strong>
                          </span>
                        )}
                        <span>
                          Waktu: {new Date(perm.submitted_at).toLocaleDateString('id-ID')}
                        </span>
                      </div>

                      {/* Action buttons if pending */}
                      {perm.status === 'pending' && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => handleRejectPermission(perm)}
                            className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 rounded-lg font-bold transition flex items-center gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Tolak</span>
                          </button>
                          <button
                            onClick={() => handleApprovePermission(perm)}
                            className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold shadow-xs transition flex items-center gap-1"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>Setujui Izin</span>
                          </button>
                        </div>
                      )}

                      {perm.status === 'approved' && (
                        <div className="flex items-center gap-1 text-emerald-700 font-semibold">
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>Izin Aktif & Terdistribusi ke Proktor</span>
                        </div>
                      )}

                      {perm.status === 'rejected' && perm.rejection_note && (
                        <div className="text-rose-600 font-medium">
                          Alasan: {perm.rejection_note}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <span className="text-[11px] text-slate-500">
                Pusat Layanan Dispensasi & Regulasi Asesmen Sekolah Dasar
              </span>
              <button
                onClick={() => setShowPermissionModal(false)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold text-xs rounded-lg transition"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: FORM SIMULASI PERMOHONAN IZIN BARU DARI SEKOLAH                  */}
      {/* ========================================================================= */}
      {showNewPermModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreatePermission}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 text-slate-800 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Catat Permohonan Izin Sekolah
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNewPermModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Nama Sekolah</label>
                  <input
                    type="text"
                    required
                    value={permSchoolName}
                    onChange={(e) => setPermSchoolName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">NPSN</label>
                  <input
                    type="text"
                    required
                    value={permNpsn}
                    onChange={(e) => setPermNpsn(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Jenis Izin</label>
                  <select
                    value={permType}
                    onChange={(e) => setPermType(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="UJIAN_SUSULAN">Ujian Susulan</option>
                    <option value="SESI_TAMBAHAN">Sesi Tambahan</option>
                    <option value="RESET_LOGIN_MASSAL">Reset Kunci Massal</option>
                    <option value="MODA_ASESMEN">Perubahan Moda Asesmen</option>
                    <option value="DISPENSASI_LAB">Dispensasi Kapasitas Lab</option>
                    <option value="TOKEN_DARURAT">Token Darurat Khusus</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Jumlah Siswa Terkait</label>
                  <input
                    type="number"
                    min={1}
                    value={permCount}
                    onChange={(e) => setPermCount(parseInt(e.target.value) || 1)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Judul Permohonan</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Permohonan Ujian Susulan Siswa Rawat Inap"
                  value={permTitle}
                  onChange={(e) => setPermTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Alasan & Rincian</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Jelaskan kendala teknis atau alasan permohonan izin ini diajukan ke Super Admin Pusat..."
                  value={permReason}
                  onChange={(e) => setPermReason(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                ></textarea>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowNewPermModal(false)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Kirim Permohonan Izin</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 4: KONFIRMASI PENOLAKAN PERMOHONAN IZIN */}
      {rejectingPerm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <form
            onSubmit={handleConfirmRejectPermission}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 text-slate-800 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <XCircle className="w-5 h-5 text-rose-600" />
                <h3 className="text-sm font-bold text-slate-900">Tolak Permohonan Izin</h3>
              </div>
              <button
                type="button"
                onClick={() => setRejectingPerm(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>
            <div className="text-xs text-slate-600">
              Masukkan alasan penolakan untuk permohonan <strong>{rejectingPerm.title}</strong> dari{' '}
              <strong>{rejectingPerm.school_name}</strong>:
            </div>
            <textarea
              rows={3}
              required
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-rose-500"
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setRejectingPerm(null)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold shadow-xs"
              >
                Konfirmasi Penolakan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

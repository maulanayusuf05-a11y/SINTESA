import React, { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { TutWuriLogo } from '../common/TutWuriLogo';
import { tenantStore } from '../../lib/supabase';
import { tkaStore, DOWNLOAD_FILES } from '../../lib/tkaStore';
import { schoolAdminStore } from '../../lib/schoolAdminStore';
import { DownloadableFile, Announcement, HelpdeskTicket } from '../../types/tka';
import { ClassRoom, Student, Proctor, Exam, ExamToken } from '../../types/database';
import { SchoolDataMasterView } from './views/SchoolDataMasterView';
import { SchoolBankSoalView } from './views/SchoolBankSoalView';
import { SchoolManajemenUjianView } from './views/SchoolManajemenUjianView';
import { SchoolPenugasanView } from './views/SchoolPenugasanView';
import { SchoolMonitoringView } from './views/SchoolMonitoringView';
import { SchoolRekapLaporanView } from './views/SchoolRekapLaporanView';
import { SchoolInformasiView } from './views/SchoolInformasiView';
import { SchoolPengaturanView } from './views/SchoolPengaturanView';
import {
  Menu,
  ChevronDown,
  ChevronRight,
  Home,
  Settings,
  LogOut,
  LayoutDashboard,
  Users,
  BarChart2,
  MonitorCheck,
  RefreshCw,
  Ticket,
  Building2,
  ShieldCheck,
  UserCog,
  MessageSquare,
  Mail,
  Calendar,
  Clock,
  Download,
  Folder,
  FileText,
  Headphones,
  CheckCircle,
  KeyRound,
  Database,
  Layers,
  UserCheck,
  ClipboardList,
  BookOpen,
  DoorOpen,
  Briefcase,
  Activity,
  Sliders,
  TrendingUp,
  ListChecks,
  Megaphone,
  Bell,
} from 'lucide-react';

type MenuKey =
  | 'dashboard'
  | 'data_master'
  | 'manajemen_ujian'
  | 'penugasan'
  | 'monitoring_ujian'
  | 'hasil_ujian'
  | 'informasi'
  | 'pengaturan';

export const SchoolAdminPortal: React.FC = () => {
  const { user, currentSchool, logout, syncAllFromSupabase } = useAuth();
  const schoolId = currentSchool?.id || '';

  // Navigation State
  const [activeMenu, setActiveMenu] = useState<MenuKey>('dashboard');
  const [activeSubMenu, setActiveSubMenu] = useState<string>('');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    data_master: false,
    manajemen_ujian: false,
    penugasan: false,
    monitoring_ujian: false,
    hasil_ujian: false,
    informasi: false,
    pengaturan: false,
  });
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);

  // DATA DARI SUPERADMIN (DITERIMA OLEH SEKOLAH)
  const [announcements, setAnnouncements] = useState<Announcement[]>(() =>
    tkaStore.getAnnouncements()
  );
  const [activeSchoolTokens, setActiveSchoolTokens] = useState<ExamToken[]>(() =>
    tenantStore.getTokens(schoolId).filter((t) => t.is_active)
  );
  const [allTickets, setAllTickets] = useState<HelpdeskTicket[]>(() =>
    tkaStore.getTickets(schoolId)
  );

  // DATA LOKAL SEKOLAH (TERISOLASI)
  const [classes, setClasses] = useState<ClassRoom[]>(() => tenantStore.getClasses(schoolId));
  const [students, setStudents] = useState<Student[]>(() => tenantStore.getStudents(schoolId));
  const [proctors, setProctors] = useState<Proctor[]>(() => tenantStore.getProctors(schoolId));
  const [exams, setExams] = useState<Exam[]>(() => tenantStore.getExams(schoolId));

  // Refresh KPI data whenever returning to dashboard
  useEffect(() => {
    if (!schoolId || activeMenu !== 'dashboard') return;
    setClasses(tenantStore.getClasses(schoolId));
    setStudents(tenantStore.getStudents(schoolId));
    setProctors(tenantStore.getProctors(schoolId));
    setExams(tenantStore.getExams(schoolId));
    setAllTickets(tkaStore.getTickets(schoolId));
    setAnnouncements(tkaStore.getAnnouncements());
    setActiveSchoolTokens(tenantStore.getTokens(schoolId).filter((t) => t.is_active));
  }, [schoolId, activeMenu]);

  // Refresh otomatis saat menerima pembaruan Supabase Realtime atau tab lain
  useEffect(() => {
    if (!schoolId) return;
    const reloadSchoolPortal = () => {
      setClasses(tenantStore.getClasses(schoolId));
      setStudents(tenantStore.getStudents(schoolId));
      setProctors(tenantStore.getProctors(schoolId));
      setExams(tenantStore.getExams(schoolId));
      setAllTickets(tkaStore.getTickets(schoolId));
      setAnnouncements(tkaStore.getAnnouncements());
      setActiveSchoolTokens(tenantStore.getTokens(schoolId).filter((t) => t.is_active));
      setLastSyncTime(new Date().toLocaleTimeString('id-ID') + ' WIB');
    };
    window.addEventListener('sintesa-realtime-sync', reloadSchoolPortal);
    window.addEventListener('storage', reloadSchoolPortal);
    return () => {
      window.removeEventListener('sintesa-realtime-sync', reloadSchoolPortal);
      window.removeEventListener('storage', reloadSchoolPortal);
    };
  }, [schoolId]);

  // Sync state with Superadmin
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState(
    () => new Date().toLocaleTimeString('id-ID') + ' WIB'
  );
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  // Modals & form state
  const [selectedFile, setSelectedFile] = useState<DownloadableFile | null>(null);
  const [showContactModal, setShowContactModal] = useState<string | null>(null);

  // Ticket creation to Superadmin
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketCategory, setTicketCategory] =
    useState<HelpdeskTicket['category']>('RESET_LOGIN');
  const [ticketDescription, setTicketDescription] = useState('');

  const navigateTo = (menu: MenuKey, sub = '') => {
    setActiveMenu(menu);
    setActiveSubMenu(sub);
    if (menu !== 'dashboard') {
      setExpandedGroups((prev) => ({ ...prev, [menu]: true }));
    }
  };

  const handleGroupClick = (menu: Exclude<MenuKey, 'dashboard'>, defaultSub: string) => {
    if (activeMenu !== menu) {
      navigateTo(menu, defaultSub);
    } else {
      setExpandedGroups((prev) => ({ ...prev, [menu]: !prev[menu] }));
    }
  };

  // Perform Bidirectional Sync with SuperAdmin & Supabase
  const handlePerformSync = async () => {
    setIsSyncing(true);
    await syncAllFromSupabase();
    setAllTickets(tkaStore.getTickets(schoolId));
    setStudents(tenantStore.getStudents(schoolId));
    setProctors(tenantStore.getProctors(schoolId));
    setClasses(tenantStore.getClasses(schoolId));
    setExams(tenantStore.getExams(schoolId));
    setAnnouncements(tkaStore.getAnnouncements());
    setActiveSchoolTokens(tenantStore.getTokens(schoolId).filter((t) => t.is_active));

    const nowStr = new Date().toLocaleTimeString('id-ID') + ' WIB';
    setLastSyncTime(nowStr);
    setIsSyncing(false);
    setSyncFeedback(
      'Sinkronisasi Berhasil! Data sekolah Anda telah selaras dengan database pusat.'
    );
    setTimeout(() => setSyncFeedback(null), 4500);
  };

  // Create Ticket to SuperAdmin
  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketSubject.trim() || !ticketDescription.trim()) return;

    const newT = tkaStore.addTicket({
      school_id: schoolId,
      school_name: currentSchool?.name || 'Sekolah Terdaftar',
      proctor_name: user?.full_name || 'Admin Sekolah',
      subject: ticketSubject.trim(),
      category: ticketCategory,
      priority: 'high',
      status: 'open',
      description: ticketDescription.trim(),
    });

    setAllTickets(tkaStore.getTickets(schoolId));
    setShowTicketModal(false);
    setTicketSubject('');
    setTicketDescription('');
    setSyncFeedback(`Tiket bantuan "${newT.id}" telah dikirim ke Posko Super Admin Pusat!`);
    setTimeout(() => setSyncFeedback(null), 4500);
  };

  const openTicketCount = allTickets.filter(
    (t) => t.status === 'open' || t.status === 'in_progress'
  ).length;
  const activeSchedules = schoolAdminStore
    .getExamSchedules(schoolId)
    .filter((s) => s.is_active);
  const schoolAnnouncements = schoolAdminStore.getSchoolAnnouncements(schoolId);

  const renderSubButton = (
    menu: MenuKey,
    subKey: string,
    label: string,
    IconComponent: React.ComponentType<{ className?: string }>
  ) => {
    const isActive = activeMenu === menu && activeSubMenu === subKey;
    return (
      <button
        key={subKey}
        onClick={() => navigateTo(menu, subKey)}
        className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-left transition ${
          isActive
            ? 'bg-blue-600 text-white font-semibold shadow-xs'
            : 'text-slate-600 hover:bg-slate-100'
        }`}
      >
        <IconComponent className="w-3.5 h-3.5 shrink-0" />
        <span className="leading-snug">{label}</span>
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-[#f0f2f5] flex flex-col font-sans text-slate-800 antialiased">
      {/* 1. TOP HEADER: APP BAR */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 h-14 flex items-center justify-between px-3 sm:px-6 shadow-xs">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition"
            title="Sembunyikan / Tampilkan Menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          <span className="hidden md:inline text-xs font-semibold text-slate-600">
            Admin Sekolah
          </span>

          <div
            onClick={() => navigateTo('informasi', 'pengumuman')}
            className="relative p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
            title="Pengumuman & Tiket Bantuan Pusat"
          >
            <MessageSquare className="w-5 h-5" />
            {openTicketCount > 0 && (
              <span className="absolute top-0 right-0 w-4 h-4 rounded-full bg-blue-600 text-white text-[9px] font-bold flex items-center justify-center">
                {openTicketCount}
              </span>
            )}
          </div>

          <div
            onClick={() => navigateTo('pengaturan', 'pengaturan_akun')}
            className="w-8 h-8 rounded-full bg-[#1b72e8] text-white flex items-center justify-center font-bold text-xs shadow-xs cursor-pointer hover:ring-2 hover:ring-blue-300 transition"
            title="Pengaturan Akun Admin Sekolah"
          >
            <span>
              {(user?.full_name || 'AS')
                .split(' ')
                .filter(Boolean)
                .slice(0, 2)
                .map((w) => w[0])
                .join('')
                .toUpperCase()}
            </span>
          </div>
        </div>
      </header>

      {/* 2. BODY LAYOUT: SIDEBAR + MAIN CONTENT */}
      <div className="flex-1 flex overflow-hidden">
        {/* LEFT SIDEBAR: 8 HIERARCHICAL MENUS */}
        {sidebarOpen && (
          <aside className="w-72 bg-white border-r border-slate-200 flex flex-col shrink-0 overflow-x-hidden overflow-y-auto no-scrollbar max-h-[calc(100vh-3.5rem)] select-none">
            {/* Logo & School Header */}
            <div className="p-4 flex flex-col items-center text-center border-b border-slate-100">
              {currentSchool?.logo_url ? (
                <img
                  src={currentSchool.logo_url}
                  alt={`Logo ${currentSchool.name}`}
                  className="w-[50px] h-[50px] object-contain mb-2 shrink-0 rounded-lg"
                />
              ) : (
                <TutWuriLogo size={50} className="mb-2 shrink-0" />
              )}
              <div className="font-black text-[13px] tracking-tight text-slate-900 uppercase leading-snug break-words">
                {currentSchool?.name || 'ADMIN SEKOLAH'}
              </div>
            </div>

            {/* Dark Blue 3-Action Sub-Bar */}
            <div className="bg-[#1b365d] text-white px-2 py-2 grid grid-cols-3 gap-1 text-[11px] font-medium border-b border-slate-900">
              <button
                onClick={() => navigateTo('dashboard')}
                className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded transition whitespace-nowrap ${
                  activeMenu === 'dashboard'
                    ? 'bg-[#294c7a] font-bold text-white shadow-xs'
                    : 'text-slate-200 hover:bg-[#23426b]'
                }`}
                title="Menuju Dashboard Sekolah"
              >
                <Home className="w-3.5 h-3.5 shrink-0" />
                <span>Beranda</span>
              </button>

              <button
                onClick={() => navigateTo('pengaturan', 'pengaturan_akun')}
                className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded transition whitespace-nowrap ${
                  activeMenu === 'pengaturan' && activeSubMenu === 'pengaturan_akun'
                    ? 'bg-[#294c7a] font-bold text-white shadow-xs'
                    : 'text-slate-200 hover:bg-[#23426b]'
                }`}
                title="Pengaturan Akun"
              >
                <Settings className="w-3.5 h-3.5 shrink-0" />
                <span>Akun</span>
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

            {/* Navigation Menus */}
            <nav className="p-2 space-y-1 text-xs">
              {/* 1. Dashboard */}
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

              {/* 2. Data Master */}
              <div className="space-y-0.5">
                <button
                  onClick={() => handleGroupClick('data_master', 'profil_sekolah')}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition ${
                    activeMenu === 'data_master'
                      ? 'bg-blue-50 text-blue-700 font-bold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <Database className="w-4 h-4 text-slate-500 shrink-0" />
                    <span className="leading-snug break-words">Data Master</span>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                      expandedGroups.data_master ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {expandedGroups.data_master && (
                  <div className="pl-6 pr-1 py-1 space-y-1 border-l-2 border-blue-200 ml-4 my-0.5">
                    {renderSubButton('data_master', 'profil_sekolah', 'Profil Sekolah', Building2)}
                    {renderSubButton('data_master', 'data_kelas', 'Data Kelas', Layers)}
                    {renderSubButton('data_master', 'data_siswa', 'Data Siswa', Users)}
                    {renderSubButton('data_master', 'data_pengawas', 'Data Pengawas', UserCheck)}
                  </div>
                )}
              </div>

              {/* 3. Manajemen Ujian */}
              <div className="space-y-0.5">
                <button
                  onClick={() => handleGroupClick('manajemen_ujian', 'data_ujian')}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition ${
                    activeMenu === 'manajemen_ujian'
                      ? 'bg-blue-50 text-blue-700 font-bold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <ClipboardList className="w-4 h-4 text-slate-500 shrink-0" />
                    <span className="leading-snug break-words">Manajemen Ujian</span>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                      expandedGroups.manajemen_ujian ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {expandedGroups.manajemen_ujian && (
                  <div className="pl-6 pr-1 py-1 space-y-1 border-l-2 border-blue-200 ml-4 my-0.5">
                    {renderSubButton('manajemen_ujian', 'data_ujian', 'Data Ujian', FileText)}
                    {renderSubButton('manajemen_ujian', 'bank_soal', 'Bank Soal', BookOpen)}
                    {renderSubButton('manajemen_ujian', 'jadwal_ujian', 'Jadwal Ujian', Calendar)}
                    {renderSubButton(
                      'manajemen_ujian',
                      'sesi_ruang',
                      'Sesi dan Ruang Ujian',
                      DoorOpen
                    )}
                  </div>
                )}
              </div>

              {/* 4. Penugasan */}
              <div className="space-y-0.5">
                <button
                  onClick={() => handleGroupClick('penugasan', 'penugasan_pengawas')}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition ${
                    activeMenu === 'penugasan'
                      ? 'bg-blue-50 text-blue-700 font-bold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <Briefcase className="w-4 h-4 text-slate-500 shrink-0" />
                    <span className="leading-snug break-words">Penugasan</span>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                      expandedGroups.penugasan ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {expandedGroups.penugasan && (
                  <div className="pl-6 pr-1 py-1 space-y-1 border-l-2 border-blue-200 ml-4 my-0.5">
                    {renderSubButton(
                      'penugasan',
                      'penugasan_pengawas',
                      'Penugasan Pengawas',
                      UserCheck
                    )}
                    {renderSubButton(
                      'penugasan',
                      'pembagian_peserta',
                      'Pembagian Peserta Ujian',
                      Users
                    )}
                  </div>
                )}
              </div>

              {/* 5. Monitoring Ujian */}
              <div className="space-y-0.5">
                <button
                  onClick={() => handleGroupClick('monitoring_ujian', 'monitoring_pelaksanaan')}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition ${
                    activeMenu === 'monitoring_ujian'
                      ? 'bg-blue-50 text-blue-700 font-bold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <MonitorCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="leading-snug break-words">Monitoring Ujian</span>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                      expandedGroups.monitoring_ujian ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {expandedGroups.monitoring_ujian && (
                  <div className="pl-6 pr-1 py-1 space-y-1 border-l-2 border-blue-200 ml-4 my-0.5">
                    {renderSubButton(
                      'monitoring_ujian',
                      'monitoring_pelaksanaan',
                      'Monitoring Pelaksanaan',
                      MonitorCheck
                    )}
                    {renderSubButton(
                      'monitoring_ujian',
                      'monitoring_peserta',
                      'Monitoring Peserta',
                      Activity
                    )}
                    {renderSubButton('monitoring_ujian', 'kendali_ujian', 'Kendali Ujian & Rilis Token', Sliders)}
                  </div>
                )}
              </div>

              {/* 6. Hasil Ujian */}
              <div className="space-y-0.5">
                <button
                  onClick={() => handleGroupClick('hasil_ujian', 'rekapitulasi_hasil')}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition ${
                    activeMenu === 'hasil_ujian'
                      ? 'bg-blue-50 text-blue-700 font-bold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <BarChart2 className="w-4 h-4 text-slate-500 shrink-0" />
                    <span className="leading-snug break-words">Hasil Ujian</span>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                      expandedGroups.hasil_ujian ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {expandedGroups.hasil_ujian && (
                  <div className="pl-6 pr-1 py-1 space-y-1 border-l-2 border-blue-200 ml-4 my-0.5">
                    {renderSubButton(
                      'hasil_ujian',
                      'rekapitulasi_hasil',
                      'Rekapitulasi Hasil',
                      BarChart2
                    )}
                    {renderSubButton('hasil_ujian', 'analisis_nilai', 'Analisis Nilai', TrendingUp)}
                    {renderSubButton(
                      'hasil_ujian',
                      'analisis_butir_soal',
                      'Analisis Butir Soal',
                      ListChecks
                    )}
                    {renderSubButton('hasil_ujian', 'laporan_ujian', 'Laporan Ujian', FileText)}
                  </div>
                )}
              </div>

              {/* 7. Informasi */}
              <div className="space-y-0.5">
                <button
                  onClick={() => handleGroupClick('informasi', 'pengumuman')}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition ${
                    activeMenu === 'informasi'
                      ? 'bg-blue-50 text-blue-700 font-bold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <Megaphone className="w-4 h-4 text-slate-500 shrink-0" />
                    <span className="leading-snug break-words">Informasi</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {openTicketCount > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-blue-600 text-white text-[10px] font-bold">
                        {openTicketCount}
                      </span>
                    )}
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                        expandedGroups.informasi ? 'rotate-180' : ''
                      }`}
                    />
                  </div>
                </button>
                {expandedGroups.informasi && (
                  <div className="pl-6 pr-1 py-1 space-y-1 border-l-2 border-blue-200 ml-4 my-0.5">
                    {renderSubButton('informasi', 'pengumuman', 'Pengumuman', Bell)}
                    {renderSubButton('informasi', 'panduan_ujian', 'Panduan Ujian', BookOpen)}
                  </div>
                )}
              </div>

              {/* 8. Pengaturan */}
              <div className="space-y-0.5">
                <button
                  onClick={() => handleGroupClick('pengaturan', 'pengaturan_akun')}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition ${
                    activeMenu === 'pengaturan'
                      ? 'bg-blue-50 text-blue-700 font-bold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <Settings className="w-4 h-4 text-slate-500 shrink-0" />
                    <span className="leading-snug break-words">Pengaturan</span>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                      expandedGroups.pengaturan ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {expandedGroups.pengaturan && (
                  <div className="pl-6 pr-1 py-1 space-y-1 border-l-2 border-blue-200 ml-4 my-0.5">
                    {renderSubButton('pengaturan', 'pengaturan_akun', 'Pengaturan Akun', UserCog)}
                    {renderSubButton(
                      'pengaturan',
                      'pengaturan_sekolah',
                      'Pengaturan Sekolah',
                      Building2
                    )}
                  </div>
                )}
              </div>
            </nav>
          </aside>
        )}

        {/* 3. CENTER / MAIN VIEW AREA */}
        <main className="flex-1 p-4 sm:p-6 lg:p-7 overflow-y-auto max-w-7xl w-full mx-auto">
          {syncFeedback && (
            <div className="mb-4 p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-between shadow-xs">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{syncFeedback}</span>
              </div>
              <button
                onClick={() => setSyncFeedback(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>
          )}

          {/* 1. DASHBOARD */}
          {activeMenu === 'dashboard' && (
            <div className="space-y-4">
              {/* Header Banner */}
              <div className="bg-gradient-to-r from-blue-700 via-indigo-800 to-slate-900 rounded-2xl p-6 text-white shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl sm:text-2xl font-black tracking-tight">
                    {currentSchool?.name || 'Sekolah Terdaftar'}
                  </h1>
                  <p className="text-xs text-blue-100 max-w-2xl mt-1">
                    Ringkasan aktivitas operasional, peserta didik, penjadwalan, dan pemantauan asesmen untuk{' '}
                    <strong>{currentSchool?.name || 'sekolah Anda'}</strong>.
                  </p>
                </div>

                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <button
                    onClick={handlePerformSync}
                    disabled={isSyncing}
                    className="px-3.5 py-2 bg-white/15 hover:bg-white/25 backdrop-blur-xs text-white border border-white/25 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs transition disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`w-4 h-4 text-emerald-300 ${isSyncing ? 'animate-spin' : ''}`}
                    />
                    <span>{isSyncing ? 'Menyinkronkan...' : 'Sinkronkan Database'}</span>
                  </button>
                  <span className="text-[10px] text-blue-200">Sinkron terakhir: {lastSyncTime}</span>
                </div>
              </div>

              {/* 4 Stats Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div
                  onClick={() => navigateTo('data_master', 'data_siswa')}
                  className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between cursor-pointer hover:border-blue-300 transition"
                >
                  <div>
                    <div className="text-[11px] font-semibold text-slate-500 uppercase">
                      Data Siswa
                    </div>
                    <div className="text-xl font-bold text-slate-900 mt-0.5">
                      {students.length} Siswa
                    </div>
                    <div className="text-[10px] text-emerald-600 font-medium">
                      Kelola peserta didik →
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Users className="w-5 h-5" />
                  </div>
                </div>

                <div
                  onClick={() => navigateTo('data_master', 'data_kelas')}
                  className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between cursor-pointer hover:border-blue-300 transition"
                >
                  <div>
                    <div className="text-[11px] font-semibold text-slate-500 uppercase">
                      Rombel Kelas
                    </div>
                    <div className="text-xl font-bold text-slate-900 mt-0.5">
                      {classes.length} Kelas
                    </div>
                    <div className="text-[10px] text-blue-600 font-medium">
                      Tingkat 1 s/d 6 SD →
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                    <Building2 className="w-5 h-5" />
                  </div>
                </div>

                <div
                  onClick={() => navigateTo('data_master', 'data_pengawas')}
                  className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between cursor-pointer hover:border-blue-300 transition"
                >
                  <div>
                    <div className="text-[11px] font-semibold text-slate-500 uppercase">
                      Pengawas / Proktor
                    </div>
                    <div className="text-xl font-bold text-slate-900 mt-0.5">
                      {proctors.length} Orang
                    </div>
                    <div className="text-[10px] text-amber-600 font-medium">
                      {exams.length} paket ujian aktif →
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                    <UserCheck className="w-5 h-5" />
                  </div>
                </div>

                <div
                  onClick={() => navigateTo('monitoring_ujian', 'kendali_ujian')}
                  className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between cursor-pointer hover:border-blue-300 transition"
                >
                  <div>
                    <div className="text-[11px] font-semibold text-slate-500 uppercase">
                      Token Ujian Sekolah
                    </div>
                    <div className="text-xl font-mono font-bold text-blue-700 mt-0.5">
                      {activeSchoolTokens[0]?.token_code || 'BELUM RILIS'}
                    </div>
                    <div className="text-[10px] text-slate-500 font-medium">
                      {activeSchoolTokens.length > 0
                        ? `${activeSchoolTokens.length} token aktif • Kelola & rilis →`
                        : 'Klik untuk rilis token sekolah →'}
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
                    <KeyRound className="w-5 h-5" />
                  </div>
                </div>
              </div>

              {/* Ringkasan Jadwal & Informasi */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left (8 cols): Jadwal Ujian & Pengumuman */}
                <div className="lg:col-span-8 space-y-4">
                  {/* Ringkasan Jadwal & Paket Ujian */}
                  <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xs font-bold text-slate-800 uppercase tracking-tight flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-blue-600" />
                        <span>Jadwal & Aktivitas Ujian Sekolah</span>
                      </h2>
                      <button
                        onClick={() => navigateTo('manajemen_ujian', 'jadwal_ujian')}
                        className="text-[11px] font-semibold text-blue-600 hover:text-blue-800"
                      >
                        Kelola Jadwal →
                      </button>
                    </div>
                    {activeSchedules.length === 0 ? (
                      <div className="text-xs text-slate-400 py-3 text-center bg-slate-50 rounded-lg border border-dashed border-slate-200">
                        Belum ada jadwal ujian aktif. Tambahkan paket ujian dan jadwal di menu{' '}
                        <strong>Manajemen Ujian</strong>.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100 text-xs">
                        {activeSchedules.slice(0, 4).map((sc) => (
                          <div key={sc.id} className="py-2 flex items-center justify-between gap-3">
                            <div>
                              <div className="font-bold text-slate-800">{sc.exam_title}</div>
                              <div className="text-[11px] text-slate-500">
                                {sc.subject_name || 'Umum'} • Kelas {sc.grade_level}
                              </div>
                            </div>
                            <div className="text-right font-mono text-[11px] text-blue-700 font-semibold">
                              <div>{sc.exam_date}</div>
                              <div className="text-slate-500">
                                {sc.start_time} - {sc.end_time} WIB
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Pengumuman Internal Terbaru */}
                  {schoolAnnouncements.length > 0 && (
                    <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <h2 className="text-xs font-bold text-slate-800 uppercase tracking-tight flex items-center gap-2">
                          <Bell className="w-4 h-4 text-amber-600" />
                          <span>Pengumuman Internal Sekolah</span>
                        </h2>
                        <button
                          onClick={() => navigateTo('informasi', 'pengumuman')}
                          className="text-[11px] font-semibold text-blue-600 hover:text-blue-800"
                        >
                          Lihat Semua →
                        </button>
                      </div>
                      <div className="space-y-2 text-xs">
                        {schoolAnnouncements.slice(0, 2).map((ann) => (
                          <div
                            key={ann.id}
                            className="p-3 bg-slate-50 border border-slate-200 rounded-lg"
                          >
                            <div className="font-bold text-slate-900">{ann.title}</div>
                            <div className="text-slate-600 line-clamp-2 mt-0.5">{ann.content}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Pengumuman Resmi Pusat */}
                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-pulse"></div>
                      <h2 className="text-sm font-bold text-slate-800 uppercase tracking-tight">
                        Instruksi Resmi dari Super Admin Pusat
                      </h2>
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-200">
                      Tersinkronisasi
                    </span>
                  </div>

                  {announcements.length === 0 ? (
                    <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-400 shadow-xs">
                      Belum ada instruksi atau pengumuman resmi yang diterbitkan oleh Super Admin Pusat.
                    </div>
                  ) : (
                    announcements.map((item) => (
                      <div
                        key={item.id}
                        className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden"
                      >
                        <div className="bg-[#1f73b7] text-white px-4 py-3 flex items-start gap-3">
                          <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center shrink-0 mt-0.5">
                            <Mail className="w-4 h-4 text-white" />
                          </div>
                          <div className="flex-1">
                            <h3 className="text-xs sm:text-sm font-bold uppercase tracking-tight leading-snug">
                              {item.title}
                            </h3>
                            <div className="flex items-center gap-3 text-[11px] text-blue-100 mt-1">
                              <span className="font-medium">{item.author}</span>
                              <span className="opacity-70">•</span>
                              <span className="flex items-center gap-1">
                                <Calendar className="w-3 h-3 opacity-80" />
                                <span>{item.date}</span>
                              </span>
                              <span className="opacity-70">•</span>
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3 opacity-80" />
                                <span>{item.time} WIB</span>
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="p-4 text-xs text-slate-700 leading-relaxed whitespace-pre-line space-y-2 max-h-72 overflow-y-auto">
                          {item.content}
                        </div>

                        <div className="px-4 py-2.5 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                          <span className="flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                            <span>
                              Diterbitkan resmi oleh SINTESA Pusat (Sistem Informasi Tes dan Asesmen)
                            </span>
                          </span>
                          <button
                            onClick={() =>
                              navigateTo('monitoring_ujian', 'monitoring_pelaksanaan')
                            }
                            className="text-blue-600 font-semibold hover:text-blue-800 flex items-center gap-1"
                          >
                            <span>Monitoring Ujian</span>
                            <ChevronRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Right (4 cols): Kontak Posko & Dokumen */}
                <div className="lg:col-span-4 space-y-4">
                  <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
                      <Headphones className="w-4 h-4 text-blue-600" />
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                        Kontak Posko Pusat
                      </h3>
                    </div>

                    <div className="p-3 divide-y divide-slate-100 text-xs">
                      <div
                        onClick={() => setShowContactModal('Tim Teknis Cabang Dinas')}
                        className="py-3 px-2 flex items-center gap-3 hover:bg-slate-50 rounded-lg cursor-pointer transition group"
                      >
                        <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 border border-blue-200">
                          <Headphones className="w-5 h-5 text-blue-700" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-bold text-slate-800 group-hover:text-blue-600 transition truncate">
                            Tim Teknis Cabang Dinas
                          </div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                            <span>Online</span>
                            <span>•</span>
                            <span className="text-blue-600 font-medium">Bantuan Cepat</span>
                          </div>
                        </div>
                      </div>

                      <div
                        onClick={() => setShowContactModal('Posko Pusat Pusmendik')}
                        className="py-3 px-2 flex items-center gap-3 hover:bg-slate-50 rounded-lg cursor-pointer transition group"
                      >
                        <div className="w-10 h-10 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center shrink-0 border border-purple-200">
                          <Headphones className="w-5 h-5 text-purple-700" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-bold text-slate-800 group-hover:text-blue-600 transition truncate">
                            Posko Pusat Pusmendik
                          </div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                            <span className="w-2 h-2 rounded-full bg-blue-500 animate-ping"></span>
                            <span>24 Jam Siaga</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
                      <Download className="w-4 h-4 text-blue-600" />
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                        Unduh Juknis & Pedoman
                      </h3>
                    </div>

                    <div className="p-3 divide-y divide-slate-100 text-xs">
                      {DOWNLOAD_FILES.length === 0 ? (
                        <div className="py-6 text-center text-slate-400">
                          Belum ada dokumen pedoman yang tersedia saat ini.
                        </div>
                      ) : (
                        DOWNLOAD_FILES.map((file) => (
                          <div
                            key={file.id}
                            onClick={() => setSelectedFile(file)}
                            className="py-2.5 px-2 flex items-center gap-3 hover:bg-slate-50 rounded-lg cursor-pointer transition group"
                          >
                            {file.category === 'folder' ? (
                              <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                                <Folder className="w-5 h-5 fill-amber-500 text-amber-600" />
                              </div>
                            ) : (
                              <div className="w-8 h-8 rounded-lg bg-red-100 text-red-700 flex items-center justify-center shrink-0 font-bold text-[9px]">
                                <span className="bg-red-600 text-white px-1 py-0.5 rounded-xs font-mono">
                                  PDF
                                </span>
                              </div>
                            )}

                            <div className="flex-1 min-w-0">
                              <div className="font-semibold text-slate-800 group-hover:text-blue-600 transition truncate text-xs">
                                {file.name}
                              </div>
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                {file.size} • {file.date}
                              </div>
                            </div>

                            <Download className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 transition shrink-0" />
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. DATA MASTER */}
          {activeMenu === 'data_master' && (
            <SchoolDataMasterView
              key={`${activeMenu}-${activeSubMenu}`}
              schoolId={schoolId}
              subTab={activeSubMenu || 'profil_sekolah'}
            />
          )}

          {/* 3. MANAJEMEN UJIAN */}
          {activeMenu === 'manajemen_ujian' && (
            activeSubMenu === 'data_ujian' || activeSubMenu === 'bank_soal' ? (
              <SchoolBankSoalView
                key={`${activeMenu}-${activeSubMenu}`}
                schoolId={schoolId}
                initialViewMode={activeSubMenu === 'data_ujian' ? 'exams' : 'banks'}
              />
            ) : (
              <SchoolManajemenUjianView
                key={`${activeMenu}-${activeSubMenu}`}
                schoolId={schoolId}
                subTab={activeSubMenu || 'jadwal_ujian'}
              />
            )
          )}

          {/* 4. PENUGASAN */}
          {activeMenu === 'penugasan' && (
            <SchoolPenugasanView
              key={`${activeMenu}-${activeSubMenu}`}
              schoolId={schoolId}
              subTab={activeSubMenu || 'penugasan_pengawas'}
            />
          )}

          {/* 5. MONITORING UJIAN */}
          {activeMenu === 'monitoring_ujian' && (
            <SchoolMonitoringView
              key={`${activeMenu}-${activeSubMenu}`}
              schoolId={schoolId}
              subTab={activeSubMenu || 'monitoring_pelaksanaan'}
            />
          )}

          {/* 6. HASIL UJIAN */}
          {activeMenu === 'hasil_ujian' && (
            <SchoolRekapLaporanView
              key={`${activeMenu}-${activeSubMenu}`}
              schoolId={schoolId}
              subTab={activeSubMenu || 'rekapitulasi_hasil'}
            />
          )}

          {/* 7. INFORMASI */}
          {activeMenu === 'informasi' && (
            <SchoolInformasiView
              key={`${activeMenu}-${activeSubMenu}`}
              schoolId={schoolId}
              subTab={activeSubMenu || 'pengumuman'}
            />
          )}

          {/* 8. PENGATURAN */}
          {activeMenu === 'pengaturan' && (
            <SchoolPengaturanView
              key={`${activeMenu}-${activeSubMenu}`}
              schoolId={schoolId}
              subTab={activeSubMenu || 'pengaturan_akun'}
            />
          )}
        </main>
      </div>

      {/* MODAL BUAT TIKET KE SUPERADMIN */}
      {showTicketModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreateTicket}
            className="bg-white rounded-2xl max-w-md w-full p-6 text-slate-800 space-y-4 text-xs animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Ticket className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-sm text-slate-900">Buat Tiket Bantuan ke Pusat</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTicketModal(false)}
                className="text-slate-400 hover:text-slate-600 text-base font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-semibold mb-1 text-slate-700">Kategori Kendala *</label>
                <select
                  value={ticketCategory}
                  onChange={(e) => setTicketCategory(e.target.value as HelpdeskTicket['category'])}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800"
                >
                  <option value="RESET_LOGIN">Reset Login Siswa Terputus</option>
                  <option value="TOKEN">Kendala Token / Alokasi Sesi</option>
                  <option value="JARINGAN">Kendala Jaringan / Permohonan VHD</option>
                  <option value="SERVER_OFFLINE">Sinkronisasi Server Gagal</option>
                  <option value="LAINNYA">Lainnya</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700">Subjek Kendala *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Siswa terputus saat subtes numerasi"
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700">
                  Rincian / Deskripsi Masalah *
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder="Jelaskan detail kendala, nomor peserta siswa yang terdampak, atau kode error..."
                  value={ticketDescription}
                  onChange={(e) => setTicketDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowTicketModal(false)}
                className="px-3.5 py-1.5 border border-slate-300 rounded-lg text-slate-700 font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold shadow-xs transition"
              >
                Kirim Tiket ke Pusat
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL UNDUH BERKAS PREVIEW */}
      {selectedFile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 text-slate-800 space-y-4 text-center animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 bg-blue-100 text-blue-700 rounded-full flex items-center justify-center mx-auto">
              <Download className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-sm text-slate-900">{selectedFile.name}</h3>
            <p className="text-xs text-slate-500">{selectedFile.description}</p>
            <div className="p-2 bg-slate-50 rounded border border-slate-200 text-[11px] text-slate-600">
              Ukuran: {selectedFile.size} • Versi: {selectedFile.version || 'Resmi Pusmendik'}
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setSelectedFile(null)}
                className="flex-1 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700"
              >
                Tutup
              </button>
              <button
                onClick={() => {
                  const fileName = selectedFile.name;
                  setSelectedFile(null);
                  setSyncFeedback(`Berkas "${fileName}" belum tersedia untuk diunduh secara langsung.`);
                  setTimeout(() => setSyncFeedback(null), 4000);
                }}
                className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold"
              >
                Unduh Sekarang
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONTAK POSKO */}
      {showContactModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 text-slate-800 space-y-4 text-center animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 bg-indigo-100 text-indigo-700 rounded-full flex items-center justify-center mx-auto">
              <Headphones className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-sm text-slate-900">{showContactModal}</h3>
            <p className="text-xs text-slate-500">
              Layanan dukungan teknis penyelenggaraan tes SINTESA tersedia melalui menu Tiket Bantuan.
            </p>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1 text-xs text-slate-600">
              Silakan buat tiket bantuan baru agar tim teknis pusat dapat menindaklanjuti kendala sekolah Anda secara tercatat.
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setShowContactModal(null);
                  navigateTo('informasi', 'pengumuman');
                }}
                className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold"
              >
                Buka Tiket Bantuan
              </button>
              <button
                onClick={() => setShowContactModal(null)}
                className="flex-1 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-bold"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

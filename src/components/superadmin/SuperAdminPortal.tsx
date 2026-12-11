import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { TutWuriLogo } from '../common/TutWuriLogo';
import { TkaDashboardView } from './views/TkaDashboardView';
import { TkaDataMasterView } from './views/TkaDataMasterView';
import { TkaVerifikasiPendaftaranView } from './views/TkaVerifikasiPendaftaranView';
import { TkaKelolaSekolahView } from './views/TkaKelolaSekolahView';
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
  FileText,
  UserCheck,
  Plus,
  Send,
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
  HardDrive,
} from 'lucide-react';

export const SuperAdminPortal: React.FC = () => {
  const { logout, user } = useAuth();

  // Navigation State (7 menu utama datar tanpa akordion berlapis)
  const [activeMenu, setActiveMenu] = useState<string>('dashboard');
  const [activeSubMenu, setActiveSubMenu] = useState<string>('');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [, setRefreshTick] = useState<number>(0);

  const systemSettings = tkaStore.getSystemSettings();

  // Data
  const schools = tenantStore.getSchools();
  const students = tenantStore.getStudents();

  // Modals state for Alert (Notification) & User (Verifikasi Sekolah + Permohonan Izin)
  const [showAlertModal, setShowAlertModal] = useState<boolean>(false);
  const [showPermissionModal, setShowPermissionModal] = useState<boolean>(false);
  const [userModalTab, setUserModalTab] = useState<'verifikasi' | 'izin'>('verifikasi');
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
  const totalUserBadgeCount = pendingCount + pendingPermCount;

  const navigateTo = (menu: string, sub = '') => {
    // 1. Beranda
    if (menu === 'dashboard') {
      setActiveMenu('dashboard');
      setActiveSubMenu('');
      return;
    }

    // Verifikasi Sekolah -> dibuka melalui modal ikon User di header kanan atas
    if (menu === 'verifikasi_sekolah' || menu === 'verifikasi_pendaftaran') {
      setUserModalTab('verifikasi');
      setShowPermissionModal(true);
      return;
    }

    // 2. Sekolah & Pengguna (termasuk rute lama)
    if (
      menu === 'sekolah_pengguna' ||
      menu === 'data_master' ||
      menu === 'manajemen_pengguna' ||
      menu === 'kelola_sekolah' ||
      menu === 'data_peserta' ||
      menu === 'peserta' ||
      menu === 'pengaturan_akun'
    ) {
      if (sub === 'verifikasi_pendaftaran') {
        setUserModalTab('verifikasi');
        setShowPermissionModal(true);
        return;
      }
      setActiveMenu('sekolah_pengguna');
      if (menu === 'kelola_sekolah') setActiveSubMenu('kelola_sekolah');
      else if (menu === 'data_peserta' || menu === 'peserta') setActiveSubMenu('data_peserta');
      else if (menu === 'pengaturan_akun') setActiveSubMenu('pengaturan_akun');
      else if (menu === 'manajemen_pengguna') setActiveSubMenu(sub || 'data_pengguna');
      else setActiveSubMenu(sub || 'data_sekolah');
      return;
    }

    // 4. Bank Soal Pusat
    if (menu === 'bank_soal_pusat') {
      setActiveMenu('bank_soal_pusat');
      setActiveSubMenu(sub || 'paket_soal');
      return;
    }

    // 5. Paket & Jadwal Ujian
    if (menu === 'paket_ujian' || menu === 'manajemen_ujian' || menu === 'kalender_ujian') {
      setActiveMenu('paket_ujian');
      if (sub === 'konfigurasi_ujian' || sub === 'konfigurasi') {
        setActiveSubMenu('paket_ujian');
      } else if (menu === 'kalender_ujian') {
        setActiveSubMenu(sub || 'periode_ujian');
      } else {
        setActiveSubMenu(sub || 'paket_ujian');
      }
      return;
    }

    // 6. Pantau & Hasil Ujian
    if (
      menu === 'pantau_hasil' ||
      menu === 'monitoring_platform' ||
      menu === 'hasil_analisis' ||
      menu === 'administrasi_pusat' ||
      menu === 'adm_token' ||
      menu === 'rekap_laporan' ||
      menu === 'monitoring_nasional' ||
      menu === 'rekap_nasional'
    ) {
      setActiveMenu('pantau_hasil');
      if (menu === 'administrasi_pusat' || menu === 'adm_token') {
        setActiveSubMenu('monitoring_ujian');
      } else if (menu === 'rekap_laporan' || menu === 'monitoring_nasional' || menu === 'rekap_nasional') {
        setActiveSubMenu('rekapitulasi_hasil');
      } else if (menu === 'monitoring_platform') {
        setActiveSubMenu(sub || 'monitoring_ujian');
      } else if (menu === 'hasil_analisis') {
        setActiveSubMenu(sub || 'rekapitulasi_hasil');
      } else {
        setActiveSubMenu(sub || 'monitoring_ujian');
      }
      return;
    }

    // 7. Pengumuman & Bantuan
    if (menu === 'pengumuman_bantuan' || menu === 'informasi_pengumuman' || menu === 'tiket_bantuan') {
      setActiveMenu('pengumuman_bantuan');
      if (menu === 'tiket_bantuan') setActiveSubMenu('tiket_bantuan');
      else setActiveSubMenu(sub || 'pengumuman');
      return;
    }

    // 8. Pengaturan & Keamanan
    if (
      menu === 'pengaturan_sistem' ||
      menu === 'kontrol_ai' ||
      menu === 'keamanan_sistem' ||
      menu === 'keamanan_multitenant' ||
      menu === 'multitenant_schools' ||
      menu === 'log_aktivitas'
    ) {
      setActiveMenu('pengaturan_sistem');
      if (menu === 'kontrol_ai') setActiveSubMenu('kontrol_ai');
      else if (menu === 'keamanan_multitenant' || menu === 'multitenant_schools') setActiveSubMenu('keamanan_multitenant');
      else if (menu === 'keamanan_sistem') setActiveSubMenu(sub || 'kebijakan_keamanan');
      else if (menu === 'log_aktivitas') setActiveSubMenu(sub || 'log_login');
      else setActiveSubMenu(sub || 'identitas_aplikasi');
      return;
    }

    setActiveMenu('dashboard');
    setActiveSubMenu('');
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

          {/* SIMBOL USER (Verifikasi Pendaftaran Sekolah & Permohonan Izin Sekolah) */}
          <button
            onClick={() => {
              setUserModalTab(pendingCount > 0 ? 'verifikasi' : pendingPermCount > 0 ? 'izin' : 'verifikasi');
              setShowPermissionModal(true);
            }}
            className="relative p-2 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition cursor-pointer border border-transparent hover:border-blue-200"
            title="Verifikasi Sekolah & Permohonan Izin Satuan Pendidikan"
          >
            <UserCheck className="w-5 h-5" />
            {totalUserBadgeCount > 0 && (
              <span
                className={`absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full text-[10px] font-black flex items-center justify-center shadow-xs ${
                  pendingCount > 0 ? 'bg-amber-500 text-slate-950' : 'bg-blue-600 text-white'
                }`}
              >
                {totalUserBadgeCount}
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

            {/* Navigation Menu List — 7 Menu Datar Praktis */}
            <nav className="p-2.5 space-y-1 text-xs">
              {/* SECTION 1: MENU UTAMA */}
              <div className="px-3 pt-2 pb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                MENU UTAMA
              </div>

              {/* 1. Beranda */}
              <button
                onClick={() => navigateTo('dashboard')}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition ${
                  activeMenu === 'dashboard'
                    ? 'bg-blue-600 text-white font-bold shadow-xs'
                    : 'text-slate-700 hover:bg-slate-50 font-medium'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <LayoutDashboard className={`w-4 h-4 shrink-0 ${activeMenu === 'dashboard' ? 'text-white' : 'text-blue-600'}`} />
                  <span className="truncate">Beranda</span>
                </div>
              </button>

              {/* 2. Sekolah & Pengguna */}
              <button
                onClick={() => navigateTo('sekolah_pengguna', 'data_sekolah')}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition ${
                  activeMenu === 'sekolah_pengguna'
                    ? 'bg-blue-600 text-white font-bold shadow-xs'
                    : 'text-slate-700 hover:bg-slate-50 font-medium'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <Building2 className={`w-4 h-4 shrink-0 ${activeMenu === 'sekolah_pengguna' ? 'text-white' : 'text-blue-600'}`} />
                  <span className="truncate">Sekolah & Pengguna</span>
                </div>
                <span
                  className={`text-[10px] font-mono shrink-0 ${
                    activeMenu === 'sekolah_pengguna' ? 'text-blue-100 font-bold' : 'text-slate-400'
                  }`}
                >
                  {schools.length}
                </span>
              </button>

              {/* 4. Bank Soal Pusat */}
              <button
                onClick={() => navigateTo('bank_soal_pusat', 'paket_soal')}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition ${
                  activeMenu === 'bank_soal_pusat'
                    ? 'bg-blue-600 text-white font-bold shadow-xs'
                    : 'text-slate-700 hover:bg-slate-50 font-medium'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <BookOpen className={`w-4 h-4 shrink-0 ${activeMenu === 'bank_soal_pusat' ? 'text-white' : 'text-indigo-600'}`} />
                  <span className="truncate">Bank Soal Pusat</span>
                </div>
                <span
                  className={`text-[10px] font-mono shrink-0 ${
                    activeMenu === 'bank_soal_pusat' ? 'text-blue-100 font-bold' : 'text-slate-400'
                  }`}
                >
                  {tkaStore.getCentralQuestionPackages().length}
                </span>
              </button>

              {/* 5. Paket & Jadwal Ujian */}
              <button
                onClick={() => navigateTo('paket_ujian', 'paket_ujian')}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition ${
                  activeMenu === 'paket_ujian'
                    ? 'bg-blue-600 text-white font-bold shadow-xs'
                    : 'text-slate-700 hover:bg-slate-50 font-medium'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <ClipboardList className={`w-4 h-4 shrink-0 ${activeMenu === 'paket_ujian' ? 'text-white' : 'text-emerald-600'}`} />
                  <span className="truncate">Paket & Jadwal Ujian</span>
                </div>
                <span
                  className={`text-[10px] font-mono shrink-0 ${
                    activeMenu === 'paket_ujian' ? 'text-blue-100 font-bold' : 'text-slate-400'
                  }`}
                >
                  {tkaStore.getCentralExams().length}
                </span>
              </button>

              {/* 6. Pantau & Hasil Ujian */}
              <button
                onClick={() => navigateTo('pantau_hasil', 'monitoring_ujian')}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition ${
                  activeMenu === 'pantau_hasil'
                    ? 'bg-blue-600 text-white font-bold shadow-xs'
                    : 'text-slate-700 hover:bg-slate-50 font-medium'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <BarChart3 className={`w-4 h-4 shrink-0 ${activeMenu === 'pantau_hasil' ? 'text-white' : 'text-rose-500'}`} />
                  <span className="truncate">Pantau & Hasil Ujian</span>
                </div>
                <span className={`w-2 h-2 rounded-full shrink-0 ${activeMenu === 'pantau_hasil' ? 'bg-emerald-300' : 'bg-rose-500 animate-pulse'}`} />
              </button>

              {/* SECTION 2: DUKUNGAN & SISTEM */}
              <div className="px-3 pt-4 pb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                DUKUNGAN & SISTEM
              </div>

              {/* 7. Pengumuman & Bantuan */}
              <button
                onClick={() => navigateTo('pengumuman_bantuan', 'pengumuman')}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition ${
                  activeMenu === 'pengumuman_bantuan'
                    ? 'bg-blue-600 text-white font-bold shadow-xs'
                    : 'text-slate-700 hover:bg-slate-50 font-medium'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <Megaphone className={`w-4 h-4 shrink-0 ${activeMenu === 'pengumuman_bantuan' ? 'text-white' : 'text-blue-600'}`} />
                  <span className="truncate">Pengumuman & Bantuan</span>
                </div>
                {openTicketCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      activeMenu === 'pengumuman_bantuan'
                        ? 'bg-white text-blue-700'
                        : 'bg-red-500 text-white'
                    }`}
                  >
                    {openTicketCount}
                  </span>
                )}
              </button>

              {/* 8. Pengaturan & Keamanan */}
              <button
                onClick={() => navigateTo('pengaturan_sistem', 'identitas_aplikasi')}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition ${
                  activeMenu === 'pengaturan_sistem'
                    ? 'bg-slate-800 text-white font-bold shadow-xs'
                    : 'text-slate-700 hover:bg-slate-50 font-medium'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <Settings className={`w-4 h-4 shrink-0 ${activeMenu === 'pengaturan_sistem' ? 'text-white' : 'text-slate-600'}`} />
                  <span className="truncate">Pengaturan & Keamanan</span>
                </div>
              </button>
            </nav>
          </aside>
        )}

        {/* 3. CENTER / MAIN VIEW AREA */}
        <main className="flex-1 p-4 sm:p-6 lg:p-7 overflow-y-auto max-w-7xl w-full mx-auto">
          {/* 1. BERANDA */}
          {activeMenu === 'dashboard' && (
            <TkaDashboardView onNavigate={(menu, sub) => navigateTo(menu, sub)} />
          )}

          {/* 2. SEKOLAH & PENGGUNA */}
          {activeMenu === 'sekolah_pengguna' && (
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <h1 className="text-lg font-bold text-slate-900 tracking-tight">Sekolah & Pengguna</h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Kelola satuan pendidikan aktif, data peserta didik, daftar akun proktor/admin, dan akun Superadmin.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    onClick={() => setActiveSubMenu('data_sekolah')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                      activeSubMenu === 'data_sekolah' || !activeSubMenu
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Data Sekolah ({schools.length})</span>
                  </button>
                  <button
                    onClick={() => setActiveSubMenu('kelola_sekolah')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                      activeSubMenu === 'kelola_sekolah'
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Kelola Sekolah</span>
                  </button>
                  <button
                    onClick={() => setActiveSubMenu('data_peserta')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                      activeSubMenu === 'data_peserta'
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Data Peserta ({students.length})</span>
                  </button>
                  <button
                    onClick={() => setActiveSubMenu('data_pengguna')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                      activeSubMenu === 'data_pengguna'
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Data Pengguna</span>
                  </button>
                  <button
                    onClick={() => setActiveSubMenu('pengaturan_akun')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                      activeSubMenu === 'pengaturan_akun'
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <UserCog className="w-3.5 h-3.5" />
                    <span>Akun Superadmin</span>
                  </button>
                </div>
              </div>

              {activeSubMenu === 'kelola_sekolah' && <TkaKelolaSekolahView />}
              {activeSubMenu === 'pengaturan_akun' && <TkaPengaturanAkunView />}
              {activeSubMenu === 'data_pengguna' && (
                <TkaDataMasterView
                  subTab="data_pengguna"
                  standaloneSection="manajemen_pengguna"
                  hideTopBar
                  onNavigate={(sub) => navigateTo('sekolah_pengguna', sub)}
                />
              )}
              {activeSubMenu !== 'kelola_sekolah' &&
                activeSubMenu !== 'pengaturan_akun' &&
                activeSubMenu !== 'data_pengguna' && (
                  <TkaDataMasterView
                    subTab={activeSubMenu || 'data_sekolah'}
                    hideTopBar
                    onNavigate={(sub) => navigateTo('sekolah_pengguna', sub)}
                  />
                )}
            </div>
          )}

          {/* 4. BANK SOAL PUSAT */}
          {activeMenu === 'bank_soal_pusat' && (
            <TkaBankSoalPusatView
              subTab={activeSubMenu || 'paket_soal'}
              onNavigate={(sub) => navigateTo('bank_soal_pusat', sub)}
            />
          )}

          {/* 5. PAKET & JADWAL UJIAN */}
          {activeMenu === 'paket_ujian' && (
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <h1 className="text-lg font-bold text-slate-900 tracking-tight">Paket & Jadwal Ujian</h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Rakit paket ujian dari Bank Soal Pusat, atur kebijakan hasil siswa, terbitkan ke sekolah, dan kelola kalender ujian.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    onClick={() => setActiveSubMenu('paket_ujian')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                      activeSubMenu === 'paket_ujian' || !activeSubMenu
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <ClipboardList className="w-3.5 h-3.5" />
                    <span>Paket Ujian</span>
                  </button>
                  <button
                    onClick={() => setActiveSubMenu('jenis_ujian')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                      activeSubMenu === 'jenis_ujian'
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Tag className="w-3.5 h-3.5" />
                    <span>Jenis Ujian</span>
                  </button>
                  <button
                    onClick={() => setActiveSubMenu('periode_ujian')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                      activeSubMenu === 'periode_ujian'
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <CalendarRange className="w-3.5 h-3.5" />
                    <span>Periode Ujian</span>
                  </button>
                  <button
                    onClick={() => setActiveSubMenu('kalender_akademik')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                      activeSubMenu === 'kalender_akademik'
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Kalender Akademik</span>
                  </button>
                </div>
              </div>

              {activeSubMenu === 'kalender_akademik' ? (
                <TkaKalenderUjianView
                  subTab="kalender_akademik"
                  hideTopBar
                  onNavigate={(sub) => navigateTo('paket_ujian', sub)}
                />
              ) : (
                <TkaManajemenUjianView
                  subTab={activeSubMenu || 'paket_ujian'}
                  hideTopBar
                  onNavigate={(sub) => navigateTo('paket_ujian', sub)}
                />
              )}
            </div>
          )}

          {/* 6. PANTAU & HASIL UJIAN */}
          {activeMenu === 'pantau_hasil' && (
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <h1 className="text-lg font-bold text-slate-900 tracking-tight">Pantau & Hasil Ujian</h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pantau keaktifan sekolah, sesi ujian siswa secara real-time, rekapitulasi nilai, serta analisis butir soal.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    onClick={() => setActiveSubMenu('monitoring_ujian')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                      activeSubMenu === 'monitoring_ujian' || !activeSubMenu
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Radio className="w-3.5 h-3.5" />
                    <span>Pelaksanaan Ujian</span>
                  </button>
                  <button
                    onClick={() => setActiveSubMenu('monitoring_sekolah')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                      activeSubMenu === 'monitoring_sekolah'
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Monitoring Sekolah</span>
                  </button>
                  <button
                    onClick={() => setActiveSubMenu('rekapitulasi_hasil')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                      activeSubMenu === 'rekapitulasi_hasil'
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Rekapitulasi Hasil</span>
                  </button>
                  <button
                    onClick={() => setActiveSubMenu('analisis_nilai')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                      activeSubMenu === 'analisis_nilai'
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    <span>Analisis Nilai</span>
                  </button>
                  <button
                    onClick={() => setActiveSubMenu('analisis_butir_soal')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                      activeSubMenu === 'analisis_butir_soal'
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    <span>Analisis Butir Soal</span>
                  </button>
                </div>
              </div>

              {activeSubMenu === 'rekapitulasi_hasil' ||
              activeSubMenu === 'analisis_nilai' ||
              activeSubMenu === 'analisis_butir_soal' ? (
                <TkaHasilAnalisisView
                  subTab={activeSubMenu}
                  hideTopBar
                  onNavigate={(sub) => navigateTo('pantau_hasil', sub)}
                />
              ) : (
                <TkaMonitoringPlatformView
                  subTab={activeSubMenu === 'monitoring_sekolah' ? 'monitoring_sekolah' : 'monitoring_ujian'}
                  hideTopBar
                  onNavigate={(sub) => navigateTo('pantau_hasil', sub)}
                />
              )}
            </div>
          )}

          {/* 7. PENGUMUMAN & BANTUAN */}
          {activeMenu === 'pengumuman_bantuan' && (
            <TkaInformasiPengumumanView
              subTab={activeSubMenu || 'pengumuman'}
              onNavigate={(sub) => navigateTo('pengumuman_bantuan', sub)}
            />
          )}

          {/* 8. PENGATURAN & KEAMANAN */}
          {activeMenu === 'pengaturan_sistem' && (
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                <div>
                  <h1 className="text-lg font-bold text-slate-900 tracking-tight">Pengaturan & Keamanan</h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Konfigurasi identitas platform, kontrol layanan AI, pencadangan database, kebijakan keamanan, isolasi multi-tenant, dan log audit.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    onClick={() => setActiveSubMenu('identitas_aplikasi')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                      activeSubMenu === 'identitas_aplikasi' || !activeSubMenu
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Identitas</span>
                  </button>
                  <button
                    onClick={() => setActiveSubMenu('konfigurasi_umum')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                      activeSubMenu === 'konfigurasi_umum'
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Umum</span>
                  </button>
                  <button
                    onClick={() => setActiveSubMenu('kontrol_ai')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                      activeSubMenu === 'kontrol_ai'
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Kontrol AI</span>
                  </button>
                  <button
                    onClick={() => setActiveSubMenu('penyimpanan_backup')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                      activeSubMenu === 'penyimpanan_backup'
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <HardDrive className="w-3.5 h-3.5" />
                    <span>Backup & SQL</span>
                  </button>
                  <button
                    onClick={() => setActiveSubMenu('notifikasi_sistem')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                      activeSubMenu === 'notifikasi_sistem'
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>Notifikasi</span>
                  </button>
                  <button
                    onClick={() => setActiveSubMenu('kebijakan_keamanan')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                      activeSubMenu === 'kebijakan_keamanan'
                        ? 'bg-white text-purple-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>Keamanan</span>
                  </button>
                  <button
                    onClick={() => setActiveSubMenu('riwayat_insiden')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                      activeSubMenu === 'riwayat_insiden'
                        ? 'bg-white text-purple-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Insiden</span>
                  </button>
                  <button
                    onClick={() => setActiveSubMenu('keamanan_multitenant')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                      activeSubMenu === 'keamanan_multitenant'
                        ? 'bg-white text-purple-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Multi-Tenant</span>
                  </button>
                  <button
                    onClick={() => setActiveSubMenu('log_login')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                      activeSubMenu === 'log_login' ||
                      activeSubMenu === 'log_pengguna' ||
                      activeSubMenu === 'log_perubahan_data'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Activity className="w-3.5 h-3.5" />
                    <span>Log Aktivitas</span>
                  </button>
                </div>
              </div>

              {(activeSubMenu === 'kebijakan_keamanan' ||
                activeSubMenu === 'riwayat_insiden' ||
                activeSubMenu === 'keamanan_multitenant') ? (
                <TkaKeamananSistemView
                  subTab={activeSubMenu}
                  hideTopBar
                  onNavigate={(sub) => navigateTo('pengaturan_sistem', sub)}
                />
              ) : (activeSubMenu === 'log_login' ||
                activeSubMenu === 'log_pengguna' ||
                activeSubMenu === 'log_perubahan_data') ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-1.5 bg-white px-4 py-2.5 rounded-xl border border-slate-200 text-xs">
                    <span className="text-slate-500 font-semibold mr-2">Jenis Log:</span>
                    <button
                      onClick={() => setActiveSubMenu('log_login')}
                      className={`px-3 py-1 rounded-lg font-semibold transition ${
                        activeSubMenu === 'log_login' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      Log Login
                    </button>
                    <button
                      onClick={() => setActiveSubMenu('log_pengguna')}
                      className={`px-3 py-1 rounded-lg font-semibold transition ${
                        activeSubMenu === 'log_pengguna' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      Aktivitas Pengguna
                    </button>
                    <button
                      onClick={() => setActiveSubMenu('log_perubahan_data')}
                      className={`px-3 py-1 rounded-lg font-semibold transition ${
                        activeSubMenu === 'log_perubahan_data' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      Perubahan Data
                    </button>
                  </div>
                  <TkaLogAktivitasView
                    subTab={activeSubMenu}
                    hideTopBar
                    onNavigate={(sub) => navigateTo('pengaturan_sistem', sub)}
                  />
                </div>
              ) : (
                <TkaPengaturanSistemView
                  subTab={activeSubMenu || 'identitas_aplikasi'}
                  hideTopBar
                  onNavigate={(sub) => navigateTo('pengaturan_sistem', sub)}
                />
              )}
            </div>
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
                    Buka Verifikasi Sekolah →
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
                      setUserModalTab('izin');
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
                        setUserModalTab('izin');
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
      {/* MODAL 2: VERIFIKASI SEKOLAH & PERMOHONAN IZIN (DIPICU OLEH SIMBOL USER)   */}
      {/* ========================================================================= */}
      {showPermissionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-5xl w-full max-h-[90vh] flex flex-col overflow-hidden text-slate-800 animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-800 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                  <UserCheck className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="text-base font-bold tracking-tight">
                    Verifikasi Sekolah & Permohonan Izin
                  </h3>
                  <p className="text-xs text-blue-100">
                    Validasi pendaftaran satuan pendidikan baru dan persetujuan izin operasional sekolah
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {userModalTab === 'izin' && (
                  <button
                    onClick={() => setShowNewPermModal(true)}
                    className="px-3 py-1.5 bg-white text-blue-800 hover:bg-blue-50 rounded-lg text-xs font-bold flex items-center gap-1 shadow-xs transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Permohonan</span>
                  </button>
                )}
                <button
                  onClick={() => setShowPermissionModal(false)}
                  className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center text-sm transition"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Primary Tabs: Verifikasi Sekolah vs Permohonan Izin */}
            <div className="px-6 pt-3 pb-0 bg-slate-100/70 border-b border-slate-200 flex items-center gap-2">
              <button
                onClick={() => setUserModalTab('verifikasi')}
                className={`px-4 py-2.5 text-xs font-bold rounded-t-xl border-b-2 transition flex items-center gap-2 ${
                  userModalTab === 'verifikasi'
                    ? 'bg-white text-blue-700 border-blue-600 shadow-xs'
                    : 'text-slate-600 border-transparent hover:text-slate-900'
                }`}
              >
                <ShieldCheck className="w-4 h-4 text-amber-600" />
                <span>Verifikasi Pendaftaran Sekolah</span>
                {pendingCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black">
                    {pendingCount}
                  </span>
                )}
              </button>

              <button
                onClick={() => setUserModalTab('izin')}
                className={`px-4 py-2.5 text-xs font-bold rounded-t-xl border-b-2 transition flex items-center gap-2 ${
                  userModalTab === 'izin'
                    ? 'bg-white text-blue-700 border-blue-600 shadow-xs'
                    : 'text-slate-600 border-transparent hover:text-slate-900'
                }`}
              >
                <UserCheck className="w-4 h-4 text-blue-600" />
                <span>Permohonan Izin Sekolah</span>
                {pendingPermCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-black">
                    {pendingPermCount}
                  </span>
                )}
              </button>
            </div>

            {userModalTab === 'verifikasi' ? (
              <div className="p-5 sm:p-6 overflow-y-auto flex-1 bg-slate-50/40">
                <TkaVerifikasiPendaftaranView
                  compact
                  onSchoolApproved={() => setRefreshTick((n) => n + 1)}
                />
              </div>
            ) : (
              <>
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
              </>
            )}

            {/* Modal Footer */}
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <span className="text-[11px] text-slate-500">
                Pusat Verifikasi Pendaftaran & Layanan Izin Satuan Pendidikan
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
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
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
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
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

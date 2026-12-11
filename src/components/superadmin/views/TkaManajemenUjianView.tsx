import React, { useState, useEffect } from 'react';
import { tkaStore } from '../../../lib/tkaStore';
import { tenantStore, generateUuid } from '../../../lib/supabase';
import { useAuth } from '../../../contexts/AuthContext';
import { School } from '../../../types/database';
import {
  ExamTypeItem,
  ExamPeriod,
  CentralQuestionPackage,
  CentralQuestionItem,
  CentralExamPackage,
} from '../../../types/tka';
import {
  ClipboardList,
  Tag,
  CalendarRange,
  Plus,
  Pencil,
  Trash2,
  Search,
  CheckCircle,
  AlertTriangle,
  X,
  Clock,
  ShieldCheck,
  Shuffle,
  KeyRound,
  Eye,
  EyeOff,
  MonitorCheck,
  Send,
  Building2,
  Package,
  Calendar,
} from 'lucide-react';

interface TkaManajemenUjianViewProps {
  subTab?: string;
  onNavigate?: (sub: string) => void;
  hideTopBar?: boolean;
}

export const TkaManajemenUjianView: React.FC<TkaManajemenUjianViewProps> = ({
  subTab = 'paket_ujian',
  onNavigate,
  hideTopBar = false,
}) => {
  const { user } = useAuth();

  const normalizeSubTab = (tab?: string) => {
    if (tab === 'jenis_ujian') return 'jenis_ujian';
    if (tab === 'periode_ujian' || tab === 'periode') return 'periode_ujian';
    return 'paket_ujian';
  };

  const [activeSubTab, setActiveSubTab] = useState<string>(normalizeSubTab(subTab));

  useEffect(() => {
    setActiveSubTab(normalizeSubTab(subTab));
  }, [subTab]);

  const handleSubTabChange = (tab: string) => {
    setActiveSubTab(tab);
    if (onNavigate) onNavigate(tab);
  };

  // Persistent State
  const [schools] = useState<School[]>(() => tenantStore.getSchools());
  const [questionPackages] = useState<CentralQuestionPackage[]>(() =>
    tkaStore.getCentralQuestionPackages()
  );
  const [centralQuestions] = useState<CentralQuestionItem[]>(() =>
    tkaStore.getCentralQuestions()
  );
  const [centralExams, setCentralExams] = useState<CentralExamPackage[]>(() =>
    tkaStore.getCentralExams()
  );
  const [examTypes, setExamTypes] = useState<ExamTypeItem[]>(() => tkaStore.getExamTypes());
  const [examPeriods, setExamPeriods] = useState<ExamPeriod[]>(() => tkaStore.getExamPeriods());

  const [toast, setToast] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{
    kind: 'exam' | 'type' | 'period';
    id: string;
    label: string;
  } | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3800);
  };

  const logAction = (
    action: string,
    entityType: string,
    entityId: string,
    details: Record<string, any>
  ) => {
    tenantStore.addAuditLog({
      school_id: null,
      user_id: user?.id || '20000000-0000-4000-8000-000000000001',
      user_role: 'super_admin',
      user_email: user?.email || 'admin@kemdikbud.edujian.id',
      action,
      entity_type: entityType,
      entity_id: entityId,
      details,
    });
  };

  // =========================================================================
  // SUBTAB 1 (UTAMA): PAKET UJIAN PUSAT & PENERBITAN KE SEKOLAH
  // =========================================================================
  const [examSearch, setExamSearch] = useState('');
  const [showExamModal, setShowExamModal] = useState(false);
  const [editingExam, setEditingExam] = useState<CentralExamPackage | null>(null);
  const todayIso = new Date().toISOString().slice(0, 10);

  const [examForm, setExamForm] = useState({
    title: '',
    question_package_id: questionPackages[0]?.id || '',
    exam_type_id: examTypes[0]?.id || '',
    duration_minutes: 90,
    passing_grade: 75,
    randomize_questions: true,
    randomize_options: true,
    require_token: true,
    show_result_to_student: false,
    strict_fullscreen: true,
    max_violations: 3,
    start_date: todayIso,
    end_date: todayIso,
    start_time: '07:30',
    end_time: '12:00',
  });

  // Publish Modal State
  const [publishExamTarget, setPublishExamTarget] = useState<CentralExamPackage | null>(null);
  const [publishMode, setPublishMode] = useState<'all_active' | 'selected'>('all_active');
  const [selectedSchoolIds, setSelectedSchoolIds] = useState<string[]>([]);
  const [publishSchoolSearch, setPublishSchoolSearch] = useState('');

  // Published Schools Viewer Modal
  const [viewPublishedExam, setViewPublishedExam] = useState<CentralExamPackage | null>(null);

  const activeSchools = schools.filter((s) => s.status === 'active');

  const getPackageQuestionCount = (pkgId: string) =>
    centralQuestions.filter((q) => q.package_id === pkgId).length;

  const openAddExam = () => {
    const firstPkg = questionPackages[0];
    const firstType = examTypes[0];
    setEditingExam(null);
    setExamForm({
      title: firstPkg ? firstPkg.title : '',
      question_package_id: firstPkg?.id || '',
      exam_type_id: firstType?.id || '',
      duration_minutes: firstType?.default_duration_minutes || 90,
      passing_grade: firstType?.default_passing_grade || 75,
      randomize_questions: true,
      randomize_options: true,
      require_token: true,
      show_result_to_student: false,
      strict_fullscreen: true,
      max_violations: 3,
      start_date: todayIso,
      end_date: todayIso,
      start_time: '07:30',
      end_time: '12:00',
    });
    setShowExamModal(true);
  };

  const openEditExam = (ex: CentralExamPackage) => {
    setEditingExam(ex);
    setExamForm({
      title: ex.title,
      question_package_id: ex.question_package_id,
      exam_type_id: ex.exam_type_id || '',
      duration_minutes: ex.duration_minutes,
      passing_grade: ex.passing_grade,
      randomize_questions: ex.randomize_questions,
      randomize_options: ex.randomize_options,
      require_token: ex.require_token,
      show_result_to_student: ex.show_result_to_student,
      strict_fullscreen: ex.strict_fullscreen,
      max_violations: ex.max_violations,
      start_date: ex.start_date || todayIso,
      end_date: ex.end_date || todayIso,
      start_time: ex.start_time || '07:30',
      end_time: ex.end_time || '12:00',
    });
    setShowExamModal(true);
  };

  const handleSaveCentralExam = (e: React.FormEvent) => {
    e.preventDefault();
    const pkg = questionPackages.find((p) => p.id === examForm.question_package_id);
    if (!pkg || !examForm.title.trim()) return;

    const matchedType = examTypes.find((t) => t.id === examForm.exam_type_id);
    const now = new Date().toISOString();

    const record: CentralExamPackage = {
      id: editingExam ? editingExam.id : `cexam-${generateUuid().slice(0, 8)}`,
      title: examForm.title.trim(),
      question_package_id: pkg.id,
      question_package_title: pkg.title,
      subject_code: pkg.subject_code,
      subject_name: pkg.subject_name,
      grade_level: pkg.grade_level,
      exam_type_id: matchedType?.id || undefined,
      exam_type_name: matchedType?.name || undefined,
      duration_minutes: Math.max(5, Number(examForm.duration_minutes) || 90),
      passing_grade: Math.min(100, Math.max(0, Number(examForm.passing_grade) || 75)),
      randomize_questions: examForm.randomize_questions,
      randomize_options: examForm.randomize_options,
      require_token: examForm.require_token,
      show_result_to_student: examForm.show_result_to_student,
      strict_fullscreen: examForm.strict_fullscreen,
      max_violations: Math.max(0, Number(examForm.max_violations) || 0),
      start_date: examForm.start_date || todayIso,
      end_date:
        examForm.end_date && examForm.end_date >= (examForm.start_date || todayIso)
          ? examForm.end_date
          : examForm.start_date || todayIso,
      start_time: examForm.start_time || '07:30',
      end_time: examForm.end_time || '12:00',
      status: editingExam ? editingExam.status : 'draft',
      published_schools: editingExam ? editingExam.published_schools : [],
      created_at: editingExam ? editingExam.created_at : now,
      updated_at: now,
    };

    const next = tkaStore.saveCentralExam(record);
    setCentralExams(next);
    setShowExamModal(false);
    logAction(editingExam ? 'UPDATE_CENTRAL_EXAM' : 'CREATE_CENTRAL_EXAM', 'CENTRAL_EXAM', record.id, {
      title: record.title,
      question_package: pkg.title,
    });
    showToast(
      editingExam
        ? `Paket ujian "${record.title}" diperbarui.`
        : `Paket ujian "${record.title}" disimpan. Klik "Terbitkan ke Sekolah" untuk mengirim ke sekolah.`
    );
  };

  const openPublishModal = (ex: CentralExamPackage) => {
    setPublishExamTarget(ex);
    setPublishMode('all_active');
    const alreadyIds = ex.published_schools.map((ps) => ps.school_id);
    setSelectedSchoolIds(
      alreadyIds.length > 0 ? alreadyIds : activeSchools.map((s) => s.id)
    );
    setPublishSchoolSearch('');
  };

  const handlePublishToSchools = () => {
    if (!publishExamTarget) return;
    const targetIds =
      publishMode === 'all_active'
        ? activeSchools.map((s) => s.id)
        : selectedSchoolIds;

    if (targetIds.length === 0) {
      showToast('Pilih minimal 1 sekolah aktif tujuan penerbitan.');
      return;
    }

    const res = tkaStore.publishCentralExamToSchools({
      centralExamId: publishExamTarget.id,
      schoolIds: targetIds,
      publishedByUserId: user?.id,
      publishedByEmail: user?.email,
    });

    if (!res.ok) {
      showToast(res.error || 'Gagal menerbitkan paket ujian ke sekolah.');
      return;
    }

    setCentralExams(tkaStore.getCentralExams());
    setPublishExamTarget(null);
    showToast(
      `Paket ujian "${publishExamTarget.title}" berhasil diterbitkan ke ${res.publishedCount} sekolah!`
    );
  };

  const filteredCentralExams = centralExams.filter((ex) => {
    const q = examSearch.toLowerCase();
    return (
      ex.title.toLowerCase().includes(q) ||
      ex.subject_name.toLowerCase().includes(q) ||
      ex.question_package_title.toLowerCase().includes(q)
    );
  });

  // =========================================================================
  // SUBTAB 2: JENIS UJIAN
  // =========================================================================
  const [typeSearch, setTypeSearch] = useState('');
  const [showTypeModal, setShowTypeModal] = useState(false);
  const [editingType, setEditingType] = useState<ExamTypeItem | null>(null);
  const [typeForm, setTypeForm] = useState({
    code: '',
    name: '',
    description: '',
    default_duration_minutes: 90,
    default_passing_grade: 75,
    is_active: true,
  });

  const openAddType = () => {
    setEditingType(null);
    setTypeForm({
      code: '',
      name: '',
      description: '',
      default_duration_minutes: 90,
      default_passing_grade: 75,
      is_active: true,
    });
    setShowTypeModal(true);
  };

  const openEditType = (item: ExamTypeItem) => {
    setEditingType(item);
    setTypeForm({
      code: item.code,
      name: item.name,
      description: item.description || '',
      default_duration_minutes: item.default_duration_minutes,
      default_passing_grade: item.default_passing_grade,
      is_active: item.is_active,
    });
    setShowTypeModal(true);
  };

  const handleSaveType = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typeForm.code.trim() || !typeForm.name.trim()) return;

    if (editingType) {
      tkaStore.updateExamType(editingType.id, {
        code: typeForm.code.trim().toUpperCase(),
        name: typeForm.name.trim(),
        description: typeForm.description.trim(),
        default_duration_minutes: Number(typeForm.default_duration_minutes) || 60,
        default_passing_grade: Number(typeForm.default_passing_grade) || 75,
        is_active: typeForm.is_active,
      });
      logAction('UPDATE_EXAM_TYPE', 'EXAM_TYPE', editingType.id, { name: typeForm.name.trim() });
      showToast(`Jenis ujian "${typeForm.name.trim()}" berhasil diperbarui.`);
    } else {
      const created = tkaStore.addExamType({
        code: typeForm.code.trim().toUpperCase(),
        name: typeForm.name.trim(),
        description: typeForm.description.trim(),
        default_duration_minutes: Number(typeForm.default_duration_minutes) || 60,
        default_passing_grade: Number(typeForm.default_passing_grade) || 75,
        is_active: typeForm.is_active,
      });
      logAction('CREATE_EXAM_TYPE', 'EXAM_TYPE', created.id, { code: created.code, name: created.name });
      showToast(`Jenis ujian "${created.name}" berhasil ditambahkan.`);
    }
    setExamTypes(tkaStore.getExamTypes());
    setShowTypeModal(false);
  };

  const handleToggleTypeActive = (item: ExamTypeItem) => {
    tkaStore.updateExamType(item.id, { is_active: !item.is_active });
    setExamTypes(tkaStore.getExamTypes());
    showToast(`Jenis ujian "${item.name}" diubah menjadi ${!item.is_active ? 'Aktif' : 'Nonaktif'}.`);
  };

  const filteredTypes = examTypes.filter(
    (t) =>
      t.name.toLowerCase().includes(typeSearch.toLowerCase()) ||
      t.code.toLowerCase().includes(typeSearch.toLowerCase())
  );

  // =========================================================================
  // SUBTAB 3: PERIODE UJIAN
  // =========================================================================
  const [periodSearch, setPeriodSearch] = useState('');
  const [showPeriodModal, setShowPeriodModal] = useState(false);
  const [editingPeriod, setEditingPeriod] = useState<ExamPeriod | null>(null);
  const [periodForm, setPeriodForm] = useState({
    name: '',
    academic_year: '2025/2026',
    semester: 'Genap' as 'Ganjil' | 'Genap',
    exam_type_id: '',
    start_date: '',
    end_date: '',
    status: 'upcoming' as 'upcoming' | 'active' | 'closed',
    notes: '',
  });

  const openAddPeriod = () => {
    setEditingPeriod(null);
    setPeriodForm({
      name: '',
      academic_year: '2025/2026',
      semester: 'Genap',
      exam_type_id: examTypes[0]?.id || '',
      start_date: '',
      end_date: '',
      status: 'upcoming',
      notes: '',
    });
    setShowPeriodModal(true);
  };

  const openEditPeriod = (p: ExamPeriod) => {
    setEditingPeriod(p);
    setPeriodForm({
      name: p.name,
      academic_year: p.academic_year,
      semester: p.semester,
      exam_type_id: p.exam_type_id,
      start_date: p.start_date,
      end_date: p.end_date,
      status: p.status,
      notes: p.notes || '',
    });
    setShowPeriodModal(true);
  };

  const handleSavePeriod = (e: React.FormEvent) => {
    e.preventDefault();
    if (!periodForm.name.trim() || !periodForm.start_date || !periodForm.end_date) return;
    const matchedType = examTypes.find((t) => t.id === periodForm.exam_type_id);

    if (editingPeriod) {
      tkaStore.updateExamPeriod(editingPeriod.id, {
        ...periodForm,
        name: periodForm.name.trim(),
        exam_type_name: matchedType?.name || editingPeriod.exam_type_name || 'Umum',
        notes: periodForm.notes.trim(),
      });
      logAction('UPDATE_EXAM_PERIOD', 'EXAM_PERIOD', editingPeriod.id, { name: periodForm.name.trim() });
      showToast(`Periode ujian "${periodForm.name.trim()}" berhasil diperbarui.`);
    } else {
      const created = tkaStore.addExamPeriod({
        ...periodForm,
        name: periodForm.name.trim(),
        exam_type_name: matchedType?.name || 'Umum',
        notes: periodForm.notes.trim(),
      });
      logAction('CREATE_EXAM_PERIOD', 'EXAM_PERIOD', created.id, { name: created.name });
      showToast(`Periode ujian "${created.name}" berhasil ditambahkan.`);
    }
    setExamPeriods(tkaStore.getExamPeriods());
    setShowPeriodModal(false);
  };

  const filteredPeriods = examPeriods.filter(
    (p) =>
      p.name.toLowerCase().includes(periodSearch.toLowerCase()) ||
      p.academic_year.toLowerCase().includes(periodSearch.toLowerCase()) ||
      (p.exam_type_name || '').toLowerCase().includes(periodSearch.toLowerCase())
  );

  // Confirm delete handler
  const handleConfirmDelete = () => {
    if (!deleteConfirm) return;
    if (deleteConfirm.kind === 'exam') {
      setCentralExams(tkaStore.deleteCentralExam(deleteConfirm.id));
      logAction('DELETE_CENTRAL_EXAM', 'CENTRAL_EXAM', deleteConfirm.id, { label: deleteConfirm.label });
    } else if (deleteConfirm.kind === 'type') {
      tkaStore.deleteExamType(deleteConfirm.id);
      setExamTypes(tkaStore.getExamTypes());
      logAction('DELETE_EXAM_TYPE', 'EXAM_TYPE', deleteConfirm.id, { label: deleteConfirm.label });
    } else if (deleteConfirm.kind === 'period') {
      tkaStore.deleteExamPeriod(deleteConfirm.id);
      setExamPeriods(tkaStore.getExamPeriods());
      logAction('DELETE_EXAM_PERIOD', 'EXAM_PERIOD', deleteConfirm.id, { label: deleteConfirm.label });
    }
    showToast(`"${deleteConfirm.label}" berhasil dihapus.`);
    setDeleteConfirm(null);
  };

  const publishedTotalCount = centralExams.filter((e) => e.status === 'published').length;
  const totalSchoolLinks = centralExams.reduce((acc, e) => acc + e.published_schools.length, 0);

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed top-16 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl border border-slate-700 text-xs font-semibold flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Top Header & Subtab Bar */}
      {!hideTopBar && (
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">Paket &amp; Jadwal Ujian</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Langkah 2 &amp; 3: Kemas Paket Soal menjadi <strong>Paket Ujian Pusat</strong>, atur durasi/nilai/pengawasan, lalu terbitkan ke sekolah.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            <button
              onClick={() => handleSubTabChange('paket_ujian')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                activeSubTab === 'paket_ujian'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>Paket Ujian ({centralExams.length})</span>
            </button>

            <button
              onClick={() => handleSubTabChange('jenis_ujian')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                activeSubTab === 'jenis_ujian'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              <span>Jenis Ujian ({examTypes.length})</span>
            </button>

            <button
              onClick={() => handleSubTabChange('periode_ujian')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                activeSubTab === 'periode_ujian'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarRange className="w-3.5 h-3.5" />
              <span>Periode Ujian ({examPeriods.length})</span>
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUBTAB 1: PAKET UJIAN PUSAT & PENERBITAN                              */}
      {/* ===================================================================== */}
      {activeSubTab === 'paket_ujian' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Total Paket Ujian</div>
              <div className="text-2xl font-black text-slate-900 mt-1">{centralExams.length}</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Siap dikemas &amp; dijadwalkan</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-emerald-600 uppercase">Sudah Diterbitkan</div>
              <div className="text-2xl font-black text-emerald-700 mt-1">{publishedTotalCount}</div>
              <div className="text-[10px] text-emerald-600 mt-0.5">Aktif diterima satuan pendidikan</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-blue-600 uppercase">Distribusi Sekolah</div>
              <div className="text-2xl font-black text-blue-700 mt-1">{totalSchoolLinks}</div>
              <div className="text-[10px] text-blue-600 mt-0.5">
                Dari {activeSchools.length} sekolah aktif terdaftar
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="relative flex-1 max-w-sm text-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Cari judul paket ujian atau mata pelajaran..."
                  value={examSearch}
                  onChange={(e) => setExamSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <button
                onClick={openAddExam}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Buat Paket Ujian Pusat</span>
              </button>
            </div>

            {questionPackages.length === 0 && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  Belum ada <strong>Paket Soal Pusat</strong>. Buat Paket Soal terlebih dahulu di menu <strong>Bank Soal Pusat</strong> sebelum membuat Paket Ujian.
                </span>
              </div>
            )}

            {filteredCentralExams.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl space-y-2">
                <Package className="w-8 h-8 mx-auto text-slate-300" />
                <p className="font-semibold text-slate-700">Belum ada Paket Ujian Pusat</p>
                <p className="text-slate-500 max-w-md mx-auto">
                  Klik &quot;Buat Paket Ujian Pusat&quot; untuk memilih Paket Soal Pusat, menentukan durasi &amp; aturan tampilan nilai, lalu menerbitkannya ke sekolah.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 text-xs">
                {filteredCentralExams.map((ex) => {
                  const qCount = getPackageQuestionCount(ex.question_package_id);
                  const isPublished = ex.status === 'published' && ex.published_schools.length > 0;
                  return (
                    <div
                      key={ex.id}
                      className="p-4 bg-white border border-slate-200 rounded-xl space-y-3 hover:border-blue-300 transition flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-mono text-[10px] font-bold">
                                {ex.subject_code} · Kelas {ex.grade_level}
                              </span>
                              {ex.exam_type_name && (
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                                  {ex.exam_type_name}
                                </span>
                              )}
                              <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                                {qCount} Butir Soal
                              </span>
                            </div>
                            <h3 className="text-sm font-bold text-slate-900 mt-1.5">{ex.title}</h3>
                            <div className="text-[11px] text-slate-500">
                              Sumber Soal: <span className="font-semibold text-slate-700">{ex.question_package_title}</span>
                            </div>
                          </div>

                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                              isPublished
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {isPublished ? 'Diterbitkan' : 'Draf'}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 p-3 bg-slate-50 border border-slate-200/80 rounded-xl text-[11px]">
                          <div className="flex items-center gap-1.5 text-slate-700">
                            <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                            <span>
                              Durasi Default: <strong>{ex.duration_minutes} Menit</strong>
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-slate-700">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>
                              KKM: <strong>{ex.passing_grade}</strong>
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-slate-700">
                            <Calendar className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                            <span>
                              Jadwal: <strong>{ex.start_date}</strong> ({ex.start_time}–{ex.end_time})
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-slate-700">
                            <KeyRound className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            <span>
                              Token Sesi: <strong>{ex.require_token ? 'Wajib' : 'Bebas'}</strong>
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-slate-700">
                            <Shuffle className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                            <span>
                              Acak: <strong>{ex.randomize_questions ? 'Soal' : '-'}{ex.randomize_options ? ' & Opsi' : ''}</strong>
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-slate-700">
                            {ex.show_result_to_student ? (
                              <Eye className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            )}
                            <span>
                              Nilai Siswa:{' '}
                              <strong>
                                {ex.show_result_to_student
                                  ? 'Muncul Setelah Selesai'
                                  : 'Hanya Status Selesai'}
                              </strong>
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => setViewPublishedExam(ex)}
                          className="text-[11px] font-semibold text-slate-600 hover:text-blue-700 inline-flex items-center gap-1"
                        >
                          <Building2 className="w-3.5 h-3.5" />
                          <span>
                            {ex.published_schools.length > 0
                              ? `Diterbitkan ke ${ex.published_schools.length} Sekolah`
                              : 'Belum diterbitkan ke sekolah'}
                          </span>
                        </button>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openPublishModal(ex)}
                            disabled={qCount === 0}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg font-bold flex items-center gap-1.5 transition"
                            title={qCount === 0 ? 'Paket soal belum memiliki butir soal' : 'Terbitkan ke sekolah'}
                          >
                            <Send className="w-3 h-3" />
                            <span>{isPublished ? 'Terbitkan Ulang' : 'Terbitkan ke Sekolah'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditExam(ex)}
                            className="p-1.5 bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-700 border border-slate-200 rounded-lg transition"
                            title="Edit Paket Ujian"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteConfirm({ kind: 'exam', id: ex.id, label: ex.title })
                            }
                            className="p-1.5 bg-white hover:bg-rose-50 text-rose-600 border border-slate-200 rounded-lg transition"
                            title="Hapus Paket Ujian"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUBTAB 2: JENIS UJIAN                                                 */}
      {/* ===================================================================== */}
      {activeSubTab === 'jenis_ujian' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Total Jenis Ujian</div>
              <div className="text-2xl font-black text-slate-900 mt-1">{examTypes.length}</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Kategori asesmen terdaftar</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-emerald-600 uppercase">Jenis Ujian Aktif</div>
              <div className="text-2xl font-black text-emerald-700 mt-1">
                {examTypes.filter((t) => t.is_active).length}
              </div>
              <div className="text-[10px] text-emerald-600 mt-0.5">Tersedia untuk dipilih di Paket Ujian</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Nonaktif</div>
              <div className="text-2xl font-black text-slate-700 mt-1">
                {examTypes.filter((t) => !t.is_active).length}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">Diarsipkan sementara</div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm text-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Cari kode atau nama jenis ujian..."
                  value={typeSearch}
                  onChange={(e) => setTypeSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <button
                onClick={openAddType}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Jenis Ujian</span>
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Kode</th>
                    <th className="py-2.5 px-3">Nama Jenis Ujian</th>
                    <th className="py-2.5 px-3">Durasi Default</th>
                    <th className="py-2.5 px-3">KKM Default</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTypes.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400">
                        <ClipboardList className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                        Belum ada jenis ujian yang ditambahkan.
                      </td>
                    </tr>
                  ) : (
                    filteredTypes.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-3 font-mono font-bold text-blue-700">{item.code}</td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900">{item.name}</div>
                          {item.description && (
                            <div className="text-[11px] text-slate-500 mt-0.5">{item.description}</div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-slate-700">{item.default_duration_minutes} Menit</td>
                        <td className="py-3 px-3 font-semibold text-slate-800">{item.default_passing_grade}</td>
                        <td className="py-3 px-3">
                          <button
                            onClick={() => handleToggleTypeActive(item)}
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border transition ${
                              item.is_active
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                            }`}
                          >
                            {item.is_active ? 'Aktif' : 'Nonaktif'}
                          </button>
                        </td>
                        <td className="py-3 px-3 text-right space-x-1">
                          <button
                            onClick={() => openEditType(item)}
                            className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                            title="Edit Jenis Ujian"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setDeleteConfirm({ kind: 'type', id: item.id, label: item.name })}
                            className="p-1.5 text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                            title="Hapus Jenis Ujian"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUBTAB 3: PERIODE UJIAN                                               */}
      {/* ===================================================================== */}
      {activeSubTab === 'periode_ujian' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Total Periode</div>
              <div className="text-2xl font-black text-slate-900 mt-1">{examPeriods.length}</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Jadwal periode terdaftar</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-emerald-600 uppercase">Periode Aktif</div>
              <div className="text-2xl font-black text-emerald-700 mt-1">
                {examPeriods.filter((p) => p.status === 'active').length}
              </div>
              <div className="text-[10px] text-emerald-600 mt-0.5">Sedang berlangsung</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-amber-600 uppercase">Akan Datang</div>
              <div className="text-2xl font-black text-amber-700 mt-1">
                {examPeriods.filter((p) => p.status === 'upcoming').length}
              </div>
              <div className="text-[10px] text-amber-600 mt-0.5">Terjadwal berikutnya</div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm text-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Cari nama periode, tahun ajaran, atau jenis..."
                  value={periodSearch}
                  onChange={(e) => setPeriodSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <button
                onClick={openAddPeriod}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Periode Ujian</span>
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Nama Periode</th>
                    <th className="py-2.5 px-3">Tahun Ajaran / Semester</th>
                    <th className="py-2.5 px-3">Jenis Ujian</th>
                    <th className="py-2.5 px-3">Rentang Tanggal</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPeriods.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400">
                        <CalendarRange className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                        Belum ada periode ujian.
                      </td>
                    </tr>
                  ) : (
                    filteredPeriods.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900">{p.name}</div>
                          {p.notes && <div className="text-[11px] text-slate-500 mt-0.5">{p.notes}</div>}
                        </td>
                        <td className="py-3 px-3 text-slate-700">
                          <span className="font-semibold">{p.academic_year}</span> • Semester {p.semester}
                        </td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded text-[10px] font-bold">
                            {p.exam_type_name || 'Umum'}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono text-slate-700">
                          {p.start_date} s/d {p.end_date}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              p.status === 'active'
                                ? 'bg-emerald-100 text-emerald-800'
                                : p.status === 'upcoming'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {p.status === 'active'
                              ? 'Aktif Berjalan'
                              : p.status === 'upcoming'
                              ? 'Akan Datang'
                              : 'Ditutup'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right space-x-1">
                          <button
                            onClick={() => openEditPeriod(p)}
                            className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                            title="Edit Periode Ujian"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setDeleteConfirm({ kind: 'period', id: p.id, label: p.name })}
                            className="p-1.5 text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                            title="Hapus Periode Ujian"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: BUAT / EDIT PAKET UJIAN PUSAT                                  */}
      {/* ===================================================================== */}
      {showExamModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveCentralExam}
            className="bg-white rounded-2xl max-w-xl w-full p-6 text-slate-800 space-y-4 text-xs shadow-2xl max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <Package className="w-4 h-4 text-blue-600" />
                <span>{editingExam ? 'Edit Paket Ujian Pusat' : 'Buat Paket Ujian Pusat Baru'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowExamModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Pilih Paket Soal Pusat *
                </label>
                <select
                  required
                  value={examForm.question_package_id}
                  onChange={(e) => {
                    const pkg = questionPackages.find((p) => p.id === e.target.value);
                    setExamForm((prev) => ({
                      ...prev,
                      question_package_id: e.target.value,
                      title: !editingExam && pkg ? pkg.title : prev.title,
                    }));
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  {questionPackages.length === 0 ? (
                    <option value="">Belum ada Paket Soal Pusat</option>
                  ) : (
                    questionPackages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} — {p.subject_name} Kelas {p.grade_level} ({getPackageQuestionCount(p.id)} Soal)
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Judul Paket Ujian *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Ujian Utama TKA Bahasa Indonesia"
                    value={examForm.title}
                    onChange={(e) => setExamForm({ ...examForm, title: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Jenis Ujian</label>
                  <select
                    value={examForm.exam_type_id}
                    onChange={(e) => {
                      const t = examTypes.find((x) => x.id === e.target.value);
                      setExamForm((prev) => ({
                        ...prev,
                        exam_type_id: e.target.value,
                        duration_minutes: t ? t.default_duration_minutes : prev.duration_minutes,
                        passing_grade: t ? t.default_passing_grade : prev.passing_grade,
                      }));
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">Umum</option>
                    {examTypes.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.code} — {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Durasi Default (Menit)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={300}
                    value={examForm.duration_minutes}
                    onChange={(e) =>
                      setExamForm({ ...examForm, duration_minutes: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">KKM Default</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={examForm.passing_grade}
                    onChange={(e) =>
                      setExamForm({ ...examForm, passing_grade: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Maks. Pindah Tab
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={examForm.max_violations}
                    onChange={(e) =>
                      setExamForm({ ...examForm, max_violations: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tanggal Mulai</label>
                  <input
                    type="date"
                    value={examForm.start_date}
                    onChange={(e) => setExamForm({ ...examForm, start_date: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tanggal Selesai</label>
                  <input
                    type="date"
                    value={examForm.end_date}
                    onChange={(e) => setExamForm({ ...examForm, end_date: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Jam Buka</label>
                  <input
                    type="time"
                    value={examForm.start_time}
                    onChange={(e) => setExamForm({ ...examForm, start_time: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Jam Tutup</label>
                  <input
                    type="time"
                    value={examForm.end_time}
                    onChange={(e) => setExamForm({ ...examForm, end_time: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <p className="text-[11px] text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
                Admin Sekolah tetap dapat menyesuaikan tanggal, jam pelaksanaan, serta durasi ujian sesuai kondisi lab sekolah masing-masing.
              </p>

              {/* PENGATURAN TAMPILAN NILAI SISWA */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div className="font-bold text-slate-800 text-[11px] uppercase">
                  Tampilan Hasil Setelah Siswa Selesai Ujian
                </div>
                <label className="flex items-start gap-2.5 p-2 rounded-lg border border-slate-200 bg-white cursor-pointer">
                  <input
                    type="radio"
                    name="score_visibility"
                    checked={!examForm.show_result_to_student}
                    onChange={() => setExamForm({ ...examForm, show_result_to_student: false })}
                    className="mt-0.5"
                  />
                  <div>
                    <div className="font-bold text-slate-900">
                      Hanya Muncul Status &quot;Tes Selesai&quot; (Nilai Disembunyikan)
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Direkomendasikan untuk ujian resmi. Nilai hanya dilihat oleh Superadmin, Admin Sekolah, dan Proktor.
                    </div>
                  </div>
                </label>
                <label className="flex items-start gap-2.5 p-2 rounded-lg border border-slate-200 bg-white cursor-pointer">
                  <input
                    type="radio"
                    name="score_visibility"
                    checked={examForm.show_result_to_student}
                    onChange={() => setExamForm({ ...examForm, show_result_to_student: true })}
                    className="mt-0.5"
                  />
                  <div>
                    <div className="font-bold text-slate-900">
                      Tampilkan Nilai Akhir Setelah Ujian Selesai
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Nilai akhir tetap disembunyikan selama ujian berlangsung, lalu muncul otomatis begitu siswa menekan Selesai.
                    </div>
                  </div>
                </label>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div className="font-bold text-slate-800 text-[11px] uppercase">
                  Parameter Pelaksanaan &amp; Keamanan
                </div>
                <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={examForm.randomize_questions}
                    onChange={(e) =>
                      setExamForm({ ...examForm, randomize_questions: e.target.checked })
                    }
                  />
                  <span>Acak urutan butir soal untuk setiap peserta</span>
                </label>
                <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={examForm.randomize_options}
                    onChange={(e) =>
                      setExamForm({ ...examForm, randomize_options: e.target.checked })
                    }
                  />
                  <span>Acak urutan pilihan jawaban (A/B/C/D)</span>
                </label>
                <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={examForm.require_token}
                    onChange={(e) => setExamForm({ ...examForm, require_token: e.target.checked })}
                  />
                  <span>Wajibkan validasi Token Sesi saat siswa masuk ujian</span>
                </label>
                <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={examForm.strict_fullscreen}
                    onChange={(e) =>
                      setExamForm({ ...examForm, strict_fullscreen: e.target.checked })
                    }
                  />
                  <span>Aktifkan peringatan pengawasan jika siswa berpindah tab browser</span>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowExamModal(false)}
                className="px-3.5 py-1.5 border border-slate-300 rounded-lg text-slate-700 font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={questionPackages.length === 0}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg font-bold"
              >
                {editingExam ? 'Simpan Perubahan' : 'Simpan Paket Ujian'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: TERBITKAN PAKET UJIAN KE SEKOLAH                               */}
      {/* ===================================================================== */}
      {publishExamTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 text-slate-800 space-y-4 text-xs shadow-2xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2">
                <Send className="w-4 h-4 text-emerald-600" />
                <h3 className="font-bold text-sm text-slate-900">
                  Terbitkan Paket Ujian ke Sekolah
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPublishExamTarget(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1 shrink-0">
              <div className="font-bold text-slate-900">{publishExamTarget.title}</div>
              <div className="text-[11px] text-slate-600">
                {publishExamTarget.subject_name} · Kelas {publishExamTarget.grade_level} ·{' '}
                {getPackageQuestionCount(publishExamTarget.question_package_id)} Butir Soal ·{' '}
                {publishExamTarget.duration_minutes} Menit
              </div>
            </div>

            <div className="space-y-2 shrink-0">
              <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
                <input
                  type="radio"
                  name="publish_mode"
                  checked={publishMode === 'all_active'}
                  onChange={() => setPublishMode('all_active')}
                />
                <div>
                  <div className="font-bold text-slate-900">
                    Semua Sekolah Aktif ({activeSchools.length} Sekolah)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Otomatis membuat mata pelajaran, bank soal, paket ujian, dan jadwal awal di seluruh sekolah berstatus aktif.
                  </div>
                </div>
              </label>

              <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
                <input
                  type="radio"
                  name="publish_mode"
                  checked={publishMode === 'selected'}
                  onChange={() => setPublishMode('selected')}
                />
                <div>
                  <div className="font-bold text-slate-900">Pilih Sekolah Tertentu</div>
                  <div className="text-[11px] text-slate-500">
                    Tentukan daftar satuan pendidikan sasaran secara manual.
                  </div>
                </div>
              </label>
            </div>

            {publishMode === 'selected' && (
              <div className="flex-1 min-h-0 flex flex-col space-y-2 border border-slate-200 rounded-xl p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                    <input
                      type="text"
                      placeholder="Cari nama sekolah atau NPSN..."
                      value={publishSchoolSearch}
                      onChange={(e) => setPublishSchoolSearch(e.target.value)}
                      className="w-full pl-8 pr-2.5 py-1.5 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedSchoolIds(
                        selectedSchoolIds.length === activeSchools.length
                          ? []
                          : activeSchools.map((s) => s.id)
                      )
                    }
                    className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg font-semibold shrink-0"
                  >
                    {selectedSchoolIds.length === activeSchools.length ? 'Batal Semua' : 'Pilih Semua'}
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto space-y-1.5 max-h-52 pr-1">
                  {activeSchools
                    .filter(
                      (s) =>
                        s.name.toLowerCase().includes(publishSchoolSearch.toLowerCase()) ||
                        s.npsn.toLowerCase().includes(publishSchoolSearch.toLowerCase())
                    )
                    .map((s) => {
                      const checked = selectedSchoolIds.includes(s.id);
                      const already = publishExamTarget.published_schools.some(
                        (ps) => ps.school_id === s.id
                      );
                      return (
                        <label
                          key={s.id}
                          className={`flex items-center justify-between gap-2 p-2 rounded-lg border cursor-pointer ${
                            checked ? 'bg-emerald-50 border-emerald-300' : 'bg-white border-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                setSelectedSchoolIds((prev) =>
                                  e.target.checked
                                    ? [...prev, s.id]
                                    : prev.filter((id) => id !== s.id)
                                );
                              }}
                            />
                            <div>
                              <div className="font-semibold text-slate-900">{s.name}</div>
                              <div className="text-[10px] text-slate-500 font-mono">
                                NPSN: {s.npsn}
                              </div>
                            </div>
                          </div>
                          {already && (
                            <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-[10px] font-semibold">
                              Sudah Diterima
                            </span>
                          )}
                        </label>
                      );
                    })}
                </div>
              </div>
            )}

            <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-lg text-[11px] text-blue-900 shrink-0">
              Penerbitan ulang akan memperbarui butir soal dan aturan keamanan, tanpa menimpa durasi &amp; jadwal yang sudah disesuaikan oleh Admin Sekolah.
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 shrink-0">
              <button
                type="button"
                onClick={() => setPublishExamTarget(null)}
                className="px-3.5 py-1.5 border border-slate-300 rounded-lg text-slate-700 font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handlePublishToSchools}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  Terbitkan ke{' '}
                  {publishMode === 'all_active'
                    ? `${activeSchools.length} Sekolah`
                    : `${selectedSchoolIds.length} Sekolah`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: DAFTAR SEKOLAH PENERIMA PAKET                                  */}
      {/* ===================================================================== */}
      {viewPublishedExam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 text-slate-800 space-y-4 text-xs shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 shrink-0">
              <div>
                <h3 className="font-bold text-sm text-slate-900">Sekolah Penerima Paket Ujian</h3>
                <p className="text-[11px] text-slate-500">{viewPublishedExam.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setViewPublishedExam(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              {viewPublishedExam.published_schools.length === 0 ? (
                <div className="py-8 text-center text-slate-500">
                  Paket ujian ini belum diterbitkan ke sekolah mana pun.
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-y border-slate-200">
                    <tr>
                      <th className="py-2 px-2.5">Sekolah</th>
                      <th className="py-2 px-2.5">NPSN</th>
                      <th className="py-2 px-2.5 text-center">Soal</th>
                      <th className="py-2 px-2.5 text-right">Tanggal Terbit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {viewPublishedExam.published_schools.map((ps) => (
                      <tr key={ps.school_id}>
                        <td className="py-2 px-2.5 font-semibold text-slate-900">
                          {ps.school_name}
                        </td>
                        <td className="py-2 px-2.5 font-mono text-slate-600">{ps.npsn}</td>
                        <td className="py-2 px-2.5 text-center font-mono">{ps.question_count}</td>
                        <td className="py-2 px-2.5 text-right text-slate-500">
                          {ps.published_at.slice(0, 10)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100 shrink-0">
              <button
                type="button"
                onClick={() => setViewPublishedExam(null)}
                className="px-4 py-1.5 bg-slate-800 text-white rounded-lg font-semibold"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: ADD / EDIT JENIS UJIAN                                         */}
      {/* ===================================================================== */}
      {showTypeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveType}
            className="bg-white rounded-2xl max-w-md w-full p-6 text-slate-800 space-y-4 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <Tag className="w-4 h-4 text-blue-600" />
                <span>{editingType ? 'Edit Jenis Ujian' : 'Tambah Jenis Ujian'}</span>
              </h3>
              <button type="button" onClick={() => setShowTypeModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Kode Jenis Ujian *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: TKA-SD / SAS / PTS"
                  value={typeForm.code}
                  onChange={(e) => setTypeForm({ ...typeForm, code: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono uppercase focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Jenis Ujian *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Tes Kemampuan Akademik SD"
                  value={typeForm.name}
                  onChange={(e) => setTypeForm({ ...typeForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Durasi Default (Menit)</label>
                  <input
                    type="number"
                    min={10}
                    max={300}
                    value={typeForm.default_duration_minutes}
                    onChange={(e) =>
                      setTypeForm({ ...typeForm, default_duration_minutes: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">KKM Default</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={typeForm.default_passing_grade}
                    onChange={(e) =>
                      setTypeForm({ ...typeForm, default_passing_grade: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Deskripsi (Opsional)</label>
                <textarea
                  rows={2}
                  placeholder="Keterangan singkat jenis asesmen..."
                  value={typeForm.description}
                  onChange={(e) => setTypeForm({ ...typeForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={typeForm.is_active}
                  onChange={(e) => setTypeForm({ ...typeForm, is_active: e.target.checked })}
                  className="rounded border-slate-300 text-blue-600"
                />
                <span>Aktifkan Jenis Ujian ini</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowTypeModal(false)}
                className="px-3.5 py-1.5 border border-slate-300 rounded-lg text-slate-700 font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: ADD / EDIT PERIODE UJIAN                                       */}
      {/* ===================================================================== */}
      {showPeriodModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSavePeriod}
            className="bg-white rounded-2xl max-w-md w-full p-6 text-slate-800 space-y-4 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <CalendarRange className="w-4 h-4 text-blue-600" />
                <span>{editingPeriod ? 'Edit Periode Ujian' : 'Tambah Periode Ujian'}</span>
              </h3>
              <button type="button" onClick={() => setShowPeriodModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Periode Ujian *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Pelaksanaan Utama Semester Genap"
                  value={periodForm.name}
                  onChange={(e) => setPeriodForm({ ...periodForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tahun Ajaran *</label>
                  <input
                    type="text"
                    required
                    placeholder="2025/2026"
                    value={periodForm.academic_year}
                    onChange={(e) => setPeriodForm({ ...periodForm, academic_year: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Semester *</label>
                  <select
                    value={periodForm.semester}
                    onChange={(e) =>
                      setPeriodForm({ ...periodForm, semester: e.target.value as 'Ganjil' | 'Genap' })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Ganjil">Ganjil</option>
                    <option value="Genap">Genap</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Jenis Ujian</label>
                <select
                  value={periodForm.exam_type_id}
                  onChange={(e) => setPeriodForm({ ...periodForm, exam_type_id: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">Umum (Semua Jenis Ujian)</option>
                  {examTypes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.code} — {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tanggal Mulai *</label>
                  <input
                    type="date"
                    required
                    value={periodForm.start_date}
                    onChange={(e) => setPeriodForm({ ...periodForm, start_date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tanggal Selesai *</label>
                  <input
                    type="date"
                    required
                    value={periodForm.end_date}
                    onChange={(e) => setPeriodForm({ ...periodForm, end_date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Status Periode</label>
                <select
                  value={periodForm.status}
                  onChange={(e) =>
                    setPeriodForm({
                      ...periodForm,
                      status: e.target.value as 'upcoming' | 'active' | 'closed',
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="upcoming">Akan Datang</option>
                  <option value="active">Aktif Berjalan</option>
                  <option value="closed">Ditutup</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Catatan (Opsional)</label>
                <textarea
                  rows={2}
                  placeholder="Informasi tambahan mengenai pelaksanaan periode ini..."
                  value={periodForm.notes}
                  onChange={(e) => setPeriodForm({ ...periodForm, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowPeriodModal(false)}
                className="px-3.5 py-1.5 border border-slate-300 rounded-lg text-slate-700 font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold"
              >
                Simpan Periode
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL KONFIRMASI HAPUS                                                */}
      {/* ===================================================================== */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 text-slate-800 space-y-4 text-xs shadow-2xl">
            <div className="flex items-center gap-2.5 text-rose-600">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 className="font-bold text-sm text-slate-900">Konfirmasi Penghapusan</h3>
            </div>
            <p className="text-slate-600 leading-relaxed">
              Apakah Anda yakin ingin menghapus <strong>{deleteConfirm.label}</strong>? Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="px-3.5 py-1.5 border border-slate-300 rounded-lg text-slate-700 font-semibold"
              >
                Batal
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

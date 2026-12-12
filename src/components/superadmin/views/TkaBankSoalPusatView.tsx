import React, { useState, useEffect } from 'react';
import { tenantStore, generateUuid } from '../../../lib/supabase';
import { tkaStore } from '../../../lib/tkaStore';
import { readExamDocumentFile } from '../../../lib/documentParser';
import { Subject, QuestionBank, Question, School } from '../../../types/database';
import {
  QuestionCategoryItem,
  CentralQuestionItem,
  CentralQuestionPackage,
} from '../../../types/tka';
import {
  BookOpen,
  Tag,
  Layers,
  Plus,
  Search,
  Pencil,
  Trash2,
  CheckCircle,
  AlertTriangle,
  X,
  Send,
  Eye,
  Building2,
  Sparkles,
  Upload,
  Loader2,
  CheckSquare,
  RefreshCw,
  FolderOpen,
  ArrowLeft,
  FileText,
  PackagePlus,
} from 'lucide-react';

interface CentralAiDraftItem {
  tempId: string;
  selected: boolean;
  type:
    | 'pg_tunggal'
    | 'pg_kompleks'
    | 'pg_kategori'
    | 'survei_karakter'
    | 'survei_lingkungan_belajar';
  prompt: string;
  explanation: string;
  options: { key: string; text: string; is_correct: boolean }[];
  category_labels: string[];
  category_statements: { id: string; text: string; correct_category: string }[];
}

const PROVIDER_DISPLAY_NAMES: Record<string, string> = {
  auto: 'Otomatis (Auto Fallback)',
  gemini: 'Google Gemini',
  openai: 'ChatGPT (OpenAI)',
  workers_ai: 'Cloudflare Workers AI',
};

const SUBJECT_PRESETS = [
  { code: 'BIN', name: 'Bahasa Indonesia' },
  { code: 'MTK', name: 'Matematika' },
  { code: 'IPAS', name: 'Ilmu Pengetahuan Alam & Sosial' },
  { code: 'PKN', name: 'Pendidikan Pancasila' },
  { code: 'BIG', name: 'Bahasa Inggris' },
  { code: 'PAI', name: 'Pendidikan Agama' },
  { code: 'NUM', name: 'Numerasi (AKM)' },
  { code: 'LIT', name: 'Literasi Membaca (AKM)' },
  { code: 'SK', name: 'Survei Karakter (ANBK)' },
  { code: 'SLB', name: 'Survei Lingkungan Belajar (ANBK)' },
];

interface TkaBankSoalPusatViewProps {
  subTab?: string;
  onNavigate?: (sub: string) => void;
}

export const TkaBankSoalPusatView: React.FC<TkaBankSoalPusatViewProps> = ({
  subTab = 'paket_soal',
  onNavigate,
}) => {
  const normalizeSubTab = (tab?: string) => {
    if (tab === 'mata_pelajaran') return 'mata_pelajaran';
    if (tab === 'kategori_soal') return 'kategori_soal';
    if (tab === 'kumpulan_soal') return 'kumpulan_soal';
    return 'paket_soal';
  };

  const [activeSubTab, setActiveSubTab] = useState<string>(normalizeSubTab(subTab));

  useEffect(() => {
    setActiveSubTab(normalizeSubTab(subTab));
  }, [subTab]);

  const handleTabChange = (tab: string) => {
    setActiveSubTab(tab);
    if (tab !== 'paket_soal') {
      setSelectedPackage(null);
    }
    if (onNavigate) onNavigate(tab);
  };

  const [schools] = useState<School[]>(() => tenantStore.getSchools());
  const [subjects, setSubjects] = useState<Subject[]>(() => tenantStore.getSubjects());
  const [schoolsBanks] = useState<QuestionBank[]>(() => tenantStore.getQuestionBanks());
  const [schoolQuestions] = useState<Question[]>(() => tenantStore.getQuestions());
  const [categories, setCategories] = useState<QuestionCategoryItem[]>(() =>
    tkaStore.getQuestionCategories()
  );
  const [questionPackages, setQuestionPackages] = useState<CentralQuestionPackage[]>(() =>
    tkaStore.getCentralQuestionPackages()
  );
  const [centralQuestions, setCentralQuestions] = useState<CentralQuestionItem[]>(() =>
    tkaStore.getCentralQuestions()
  );

  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  // =========================================================================
  // SUBTAB 1 (UTAMA): PAKET SOAL PUSAT
  // =========================================================================
  const [selectedPackage, setSelectedPackage] = useState<CentralQuestionPackage | null>(null);
  const [pkgSearch, setPkgSearch] = useState('');
  const [showPkgModal, setShowPkgModal] = useState(false);
  const [editingPkg, setEditingPkg] = useState<CentralQuestionPackage | null>(null);
  const [pkgToDelete, setPkgToDelete] = useState<CentralQuestionPackage | null>(null);
  const [pkgForm, setPkgForm] = useState({
    title: '',
    subject_code: 'BIN',
    subject_name: 'Bahasa Indonesia',
    grade_level: 6,
    description: '',
    is_active: true,
  });

  // Tarik soal lepas ke dalam paket aktif
  const [showAttachLooseModal, setShowAttachLooseModal] = useState(false);
  const [selectedLooseIds, setSelectedLooseIds] = useState<string[]>([]);

  const openAddPackage = () => {
    setEditingPkg(null);
    setPkgForm({
      title: '',
      subject_code: 'BIN',
      subject_name: 'Bahasa Indonesia',
      grade_level: 6,
      description: '',
      is_active: true,
    });
    setShowPkgModal(true);
  };

  const openEditPackage = (pkg: CentralQuestionPackage) => {
    setEditingPkg(pkg);
    setPkgForm({
      title: pkg.title,
      subject_code: pkg.subject_code,
      subject_name: pkg.subject_name,
      grade_level: pkg.grade_level,
      description: pkg.description || '',
      is_active: pkg.is_active,
    });
    setShowPkgModal(true);
  };

  const handleSavePackage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkgForm.title.trim() || !pkgForm.subject_name.trim()) return;
    const now = new Date().toISOString();
    const savedItem: CentralQuestionPackage = {
      id: editingPkg ? editingPkg.id : `cpkg-${generateUuid().slice(0, 8)}`,
      title: pkgForm.title.trim(),
      subject_code: (pkgForm.subject_code.trim() || 'UMUM').toUpperCase(),
      subject_name: pkgForm.subject_name.trim(),
      grade_level: Number(pkgForm.grade_level) || 6,
      description: pkgForm.description.trim() || undefined,
      is_active: pkgForm.is_active,
      created_at: editingPkg ? editingPkg.created_at : now,
      updated_at: now,
    };

    const nextPackages = tkaStore.saveCentralQuestionPackage(savedItem);
    setQuestionPackages(nextPackages);
    if (selectedPackage?.id === savedItem.id) {
      setSelectedPackage(savedItem);
    }
    setShowPkgModal(false);
    showToast(
      editingPkg
        ? `Paket soal "${savedItem.title}" diperbarui.`
        : `Paket soal "${savedItem.title}" dibuat. Silakan isi butir soalnya.`
    );
    if (!editingPkg) {
      setSelectedPackage(savedItem);
    }
  };

  const handleDeletePackage = () => {
    if (!pkgToDelete) return;
    const { packages: nextPackages, questions: nextQuestions } =
      tkaStore.deleteCentralQuestionPackage(pkgToDelete.id);
    setQuestionPackages(nextPackages);
    setCentralQuestions(nextQuestions);
    if (selectedPackage?.id === pkgToDelete.id) {
      setSelectedPackage(null);
    }
    showToast(`Paket soal "${pkgToDelete.title}" dihapus.`);
    setPkgToDelete(null);
  };

  const looseQuestions = centralQuestions.filter((q) => !q.package_id);

  const handleAttachLooseQuestions = () => {
    if (!selectedPackage || selectedLooseIds.length === 0) return;
    let updatedList = centralQuestions;
    for (const qId of selectedLooseIds) {
      const target = centralQuestions.find((q) => q.id === qId);
      if (target) {
        updatedList = tkaStore.saveCentralQuestion({
          ...target,
          package_id: selectedPackage.id,
          subject_code: selectedPackage.subject_code,
          subject_name: selectedPackage.subject_name,
          grade_level: selectedPackage.grade_level,
        });
      }
    }
    setCentralQuestions(updatedList);
    setShowAttachLooseModal(false);
    setSelectedLooseIds([]);
    showToast(`${selectedLooseIds.length} butir soal ditambahkan ke "${selectedPackage.title}".`);
  };

  const filteredPackages = questionPackages.filter((p) => {
    const q = pkgSearch.toLowerCase();
    return (
      p.title.toLowerCase().includes(q) ||
      p.subject_name.toLowerCase().includes(q) ||
      p.subject_code.toLowerCase().includes(q)
    );
  });

  // =========================================================================
  // SUBTAB: MATA PELAJARAN
  // =========================================================================
  const [subjectSearch, setSubjectSearch] = useState('');
  const [subjectSchoolFilter, setSubjectSchoolFilter] = useState('all');
  const [showAddSubjectModal, setShowAddSubjectModal] = useState(false);
  const [newSubjCode, setNewSubjCode] = useState('');
  const [newSubjName, setNewSubjName] = useState('');
  const [newSubjGrade, setNewSubjGrade] = useState<number>(6);
  const [newSubjTargetSchool, setNewSubjTargetSchool] = useState<string>('all');

  const filteredSubjects = subjects.filter((sub) => {
    const matchSchool = subjectSchoolFilter === 'all' || sub.school_id === subjectSchoolFilter;
    const matchSearch =
      sub.name.toLowerCase().includes(subjectSearch.toLowerCase()) ||
      sub.code.toLowerCase().includes(subjectSearch.toLowerCase());
    return matchSchool && matchSearch;
  });

  const handleCreateSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjCode.trim() || !newSubjName.trim()) return;

    const targetSchools =
      newSubjTargetSchool === 'all'
        ? schools
        : schools.filter((s) => s.id === newSubjTargetSchool);

    if (targetSchools.length === 0) {
      showToast('Belum ada sekolah terdaftar untuk ditambahkan mata pelajaran.');
      return;
    }

    const codeUpper = newSubjCode.trim().toUpperCase();
    let addedCount = 0;
    const now = new Date().toISOString();

    targetSchools.forEach((sch) => {
      const exists = subjects.some(
        (s) => s.school_id === sch.id && s.code.toUpperCase() === codeUpper
      );
      if (!exists) {
        tenantStore.addSubject({
          id: generateUuid(),
          school_id: sch.id,
          code: codeUpper,
          name: newSubjName.trim(),
          grade_level: newSubjGrade,
          created_at: now,
        });
        addedCount++;
      }
    });

    setSubjects(tenantStore.getSubjects());
    setShowAddSubjectModal(false);
    setNewSubjCode('');
    setNewSubjName('');
    showToast(`Mata pelajaran "${newSubjName.trim()}" ditambahkan ke ${addedCount} sekolah.`);
  };

  // =========================================================================
  // SUBTAB: KATEGORI SOAL
  // =========================================================================
  const [catSearch, setCatSearch] = useState('');
  const [showCatModal, setShowCatModal] = useState(false);
  const [editingCat, setEditingCat] = useState<QuestionCategoryItem | null>(null);
  const [catForm, setCatForm] = useState({
    code: '',
    name: '',
    default_type: 'pg_tunggal' as QuestionCategoryItem['default_type'],
    description: '',
    is_active: true,
  });
  const [catToDelete, setCatToDelete] = useState<QuestionCategoryItem | null>(null);

  const openAddCat = () => {
    setEditingCat(null);
    setCatForm({
      code: '',
      name: '',
      default_type: 'pg_tunggal',
      description: '',
      is_active: true,
    });
    setShowCatModal(true);
  };

  const openEditCat = (item: QuestionCategoryItem) => {
    setEditingCat(item);
    setCatForm({
      code: item.code,
      name: item.name,
      default_type: item.default_type,
      description: item.description,
      is_active: item.is_active,
    });
    setShowCatModal(true);
  };

  const handleSaveCat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catForm.code.trim() || !catForm.name.trim()) return;
    const item: QuestionCategoryItem = {
      id: editingCat ? editingCat.id : `cat-${generateUuid().slice(0, 8)}`,
      code: catForm.code.trim().toUpperCase(),
      name: catForm.name.trim(),
      default_type: catForm.default_type,
      description: catForm.description.trim(),
      is_active: catForm.is_active,
      created_at: editingCat ? editingCat.created_at : new Date().toISOString(),
    };
    setCategories(tkaStore.saveQuestionCategory(item));
    setShowCatModal(false);
    showToast(`Kategori soal "${item.name}" berhasil disimpan.`);
  };

  const handleDeleteCat = () => {
    if (!catToDelete) return;
    setCategories(tkaStore.deleteQuestionCategory(catToDelete.id));
    showToast(`Kategori "${catToDelete.name}" dihapus.`);
    setCatToDelete(null);
  };

  const filteredCategories = categories.filter(
    (c) =>
      c.name.toLowerCase().includes(catSearch.toLowerCase()) ||
      c.code.toLowerCase().includes(catSearch.toLowerCase())
  );

  // =========================================================================
  // BUTIR SOAL (PAKET AKTIF + KUMPULAN SOAL)
  // =========================================================================
  const [poolSource, setPoolSource] = useState<'pusat' | 'sekolah'>('pusat');
  const [questionSearch, setQuestionSearch] = useState('');
  const [questionTypeFilter, setQuestionTypeFilter] = useState<string>('all');
  const [showAddQModal, setShowAddQModal] = useState(false);
  const [editingCentralQ, setEditingCentralQ] = useState<CentralQuestionItem | null>(null);
  const [qForm, setQForm] = useState({
    package_id: '',
    subject_code: 'BIN',
    subject_name: 'Bahasa Indonesia',
    category_id: categories[0]?.id || '',
    grade_level: 6,
    type: 'pg_tunggal' as CentralQuestionItem['type'],
    prompt: '',
    optA: '',
    optB: '',
    optC: '',
    optD: '',
    correctKeys: ['A'] as string[],
    catLabels: 'Benar,Salah',
    stmt1: '',
    stmt1Ans: 'Benar',
    stmt2: '',
    stmt2Ans: 'Salah',
    explanation: '',
  });
  const [qToDelete, setQToDelete] = useState<CentralQuestionItem | null>(null);
  const [qPreview, setQPreview] = useState<CentralQuestionItem | null>(null);
  const [distributeModalQ, setDistributeModalQ] = useState<CentralQuestionItem | null>(null);
  const [distTargetBankId, setDistTargetBankId] = useState<string>(schoolsBanks[0]?.id || '');

  // AI Health & Generator State (Pusat)
  const [aiHealth, setAiHealth] = useState<{
    loading: boolean;
    aiConfigured: boolean;
    geminiConfigured: boolean;
    geminiModel: string;
    error?: string;
  }>({
    loading: true,
    aiConfigured: false,
    geminiConfigured: false,
    geminiModel: 'gemini-4-hydrogen',
  });

  const checkAiHealth = async () => {
    setAiHealth((prev) => ({ ...prev, loading: true, error: undefined }));
    try {
      const resp = await fetch('/api/health');
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      setAiHealth({
        loading: false,
        aiConfigured: Boolean(data?.aiConfigured),
        geminiConfigured: Boolean(data?.providers?.gemini?.configured),
        geminiModel: data?.providers?.gemini?.model || 'gemini-4-hydrogen',
      });
    } catch (err: any) {
      setAiHealth((prev) => ({
        ...prev,
        loading: false,
        aiConfigured: false,
        geminiConfigured: false,
        error: err?.message || 'Gagal memeriksa status server AI',
      }));
    }
  };

  useEffect(() => {
    checkAiHealth();
  }, []);

  const [showAiModal, setShowAiModal] = useState(false);
  const [aiPackageId, setAiPackageId] = useState('');
  const [aiSubjectCode, setAiSubjectCode] = useState('BIN');
  const [aiSubjectName, setAiSubjectName] = useState('Bahasa Indonesia');
  const [aiCategoryId, setAiCategoryId] = useState(categories[0]?.id || '');
  const [aiGradeLevel, setAiGradeLevel] = useState<number>(6);
  const [aiTopic, setAiTopic] = useState('');
  const [aiDifficulty, setAiDifficulty] = useState<'mudah' | 'sedang' | 'sulit' | 'campuran'>(
    'campuran'
  );
  const [aiPgTunggal, setAiPgTunggal] = useState(3);
  const [aiPgKompleks, setAiPgKompleks] = useState(1);
  const [aiPgKategori, setAiPgKategori] = useState(1);
  const [aiSurveiKarakter, setAiSurveiKarakter] = useState(0);
  const [aiSurveiLingkungan, setAiSurveiLingkungan] = useState(0);
  const [aiCategoryPreset, setAiCategoryPreset] = useState('Benar|Salah');
  const [aiExtraInstructions, setAiExtraInstructions] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [showImportModal, setShowImportModal] = useState(false);
  const [importFileName, setImportFileName] = useState('');
  const [importFileType, setImportFileType] = useState<'pdf' | 'docx' | 'text' | null>(null);
  const [importBase64, setImportBase64] = useState('');
  const [importText, setImportText] = useState('');
  const [importPdfReading, setImportPdfReading] = useState(false);
  const [importCategoryPreset, setImportCategoryPreset] = useState('Benar|Salah');
  const [importNotes, setImportNotes] = useState('');
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const [draftQuestions, setDraftQuestions] = useState<CentralAiDraftItem[]>([]);
  const [draftEngineInfo, setDraftEngineInfo] = useState('');
  const [showDraftPreviewModal, setShowDraftPreviewModal] = useState(false);
  const [editingDraftIdx, setEditingDraftIdx] = useState<number | null>(null);

  const syncTargetPackageContext = (pkg?: CentralQuestionPackage | null) => {
    const target = pkg || selectedPackage;
    if (target) {
      setAiPackageId(target.id);
      setAiSubjectCode(target.subject_code);
      setAiSubjectName(target.subject_name);
      setAiGradeLevel(target.grade_level);
    } else {
      setAiPackageId('');
    }
  };

  const openAiCreator = (pkg?: CentralQuestionPackage | null) => {
    syncTargetPackageContext(pkg);
    setAiError(null);
    setShowAiModal(true);
  };

  const openImportCreator = (pkg?: CentralQuestionPackage | null) => {
    syncTargetPackageContext(pkg);
    setImportError(null);
    setImportFileName('');
    setImportFileType(null);
    setImportBase64('');
    setImportText('');
    setShowImportModal(true);
  };

  const openManualQuestionModal = (pkg?: CentralQuestionPackage | null, existing?: CentralQuestionItem) => {
    const activePkg = pkg || selectedPackage;
    if (existing) {
      setEditingCentralQ(existing);
      const optMap: Record<string, string> = {};
      const correctList: string[] = [];
      (existing.options || []).forEach((o) => {
        optMap[o.key] = o.text;
        if (o.is_correct) correctList.push(o.key);
      });
      setQForm({
        package_id: existing.package_id || activePkg?.id || '',
        subject_code: existing.subject_code,
        subject_name: existing.subject_name,
        category_id: existing.category_id || categories[0]?.id || '',
        grade_level: existing.grade_level,
        type: existing.type,
        prompt: existing.prompt,
        optA: optMap['A'] || '',
        optB: optMap['B'] || '',
        optC: optMap['C'] || '',
        optD: optMap['D'] || '',
        correctKeys: correctList.length > 0 ? correctList : ['A'],
        catLabels: (existing.category_labels || ['Benar', 'Salah']).join(','),
        stmt1: existing.category_statements?.[0]?.text || '',
        stmt1Ans: existing.category_statements?.[0]?.correct_category || 'Benar',
        stmt2: existing.category_statements?.[1]?.text || '',
        stmt2Ans: existing.category_statements?.[1]?.correct_category || 'Salah',
        explanation: existing.explanation || '',
      });
    } else {
      setEditingCentralQ(null);
      setQForm({
        package_id: activePkg?.id || '',
        subject_code: activePkg?.subject_code || 'BIN',
        subject_name: activePkg?.subject_name || 'Bahasa Indonesia',
        category_id: categories[0]?.id || '',
        grade_level: activePkg?.grade_level || 6,
        type: 'pg_tunggal',
        prompt: '',
        optA: '',
        optB: '',
        optC: '',
        optD: '',
        correctKeys: ['A'],
        catLabels: 'Benar,Salah',
        stmt1: '',
        stmt1Ans: 'Benar',
        stmt2: '',
        stmt2Ans: 'Salah',
        explanation: '',
      });
    }
    setShowAddQModal(true);
  };

  const mapAiResponseToCentralDrafts = (rawList: any[]): CentralAiDraftItem[] =>
    rawList.map((item) => ({
      tempId: generateUuid(),
      selected: true,
      type:
        item.type === 'pg_kompleks' ||
        item.type === 'pg_kategori' ||
        item.type === 'survei_karakter' ||
        item.type === 'survei_lingkungan_belajar'
          ? item.type
          : 'pg_tunggal',
      prompt: String(item.prompt || '').trim(),
      explanation: String(item.explanation || '').trim(),
      options: Array.isArray(item.options)
        ? item.options.map((o: any, idx: number) => ({
            key: String(o?.option_key || o?.key || String.fromCharCode(65 + idx)),
            text: String(o?.option_text || o?.text || ''),
            is_correct: Boolean(o?.is_correct),
          }))
        : [],
      category_labels:
        Array.isArray(item.category_labels) && item.category_labels.length >= 2
          ? item.category_labels
          : ['Benar', 'Salah'],
      category_statements: Array.isArray(item.category_statements)
        ? item.category_statements.map((st: any) => ({
            id: generateUuid(),
            text: String(st?.text || ''),
            correct_category: String(st?.correct_category || 'Benar'),
          }))
        : [],
    }));

  const handleGenerateCentralAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiTopic.trim()) return;
    const total =
      aiPgTunggal + aiPgKompleks + aiPgKategori + aiSurveiKarakter + aiSurveiLingkungan;
    if (total <= 0) {
      setAiError('Pilih minimal 1 jumlah soal untuk dibuat oleh AI.');
      return;
    }

    setAiLoading(true);
    setAiError(null);
    try {
      const currentPolicy = tkaStore.getAiPolicy();
      const resp = await fetch('/api/ai/generate-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectName: aiSubjectName.trim() || 'Umum',
          gradeLevel: Number(aiGradeLevel) || 6,
          topic: aiTopic.trim(),
          difficulty: aiDifficulty,
          pgTunggalCount: aiPgTunggal,
          pgKompleksCount: aiPgKompleks,
          pgKategoriCount: aiPgKategori,
          surveiKarakterCount: aiSurveiKarakter,
          surveiLingkunganBelajarCount: aiSurveiLingkungan,
          categoryLabels: aiCategoryPreset.split('|').map((s) => s.trim()).filter(Boolean),
          extraInstructions: aiExtraInstructions.trim() || undefined,
          provider: currentPolicy.preferredProvider,
          autoFallback: currentPolicy.autoFallback,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data?.error || 'Gagal membuat soal dengan AI.');
      }
      const drafts = mapAiResponseToCentralDrafts(data?.questions || []);
      if (drafts.length === 0) {
        throw new Error('AI tidak menghasilkan butir soal. Coba ubah topik atau instruksi.');
      }
      setDraftEngineInfo(
        data?.providerUsed
          ? `${PROVIDER_DISPLAY_NAMES[data.providerUsed] || data.providerUsed}${
              data?.modelUsed ? ` (${data.modelUsed})` : ''
            }`
          : ''
      );
      setDraftQuestions(drafts);
      setEditingDraftIdx(null);
      setShowAiModal(false);
      setShowDraftPreviewModal(true);
    } catch (err: any) {
      setAiError(err?.message || 'Terjadi kesalahan saat menghubungi layanan AI.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSelectCentralDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setImportPdfReading(true);
    try {
      const parsed = await readExamDocumentFile(file);
      setImportFileName(parsed.fileName);
      setImportFileType(parsed.fileType);
      setImportBase64(parsed.base64Data);
      setImportText(parsed.extractedText);
    } catch (err: any) {
      setImportError(err?.message || 'Gagal membaca file dokumen.');
    } finally {
      setImportPdfReading(false);
      e.target.value = '';
    }
  };

  const handleParseCentralDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importBase64 && !importText.trim()) {
      setImportError('Unggah file PDF/Word (.docx) atau tempelkan teks soal terlebih dahulu.');
      return;
    }

    setImportLoading(true);
    setImportError(null);
    try {
      const currentPolicy = tkaStore.getAiPolicy();
      const resp = await fetch('/api/ai/parse-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: importFileName || 'teks-soal.txt',
          mimeType: importFileType === 'pdf' ? 'application/pdf' : 'text/plain',
          base64Data: importBase64 || undefined,
          extractedText: importText.trim() || undefined,
          subjectName: aiSubjectName.trim() || undefined,
          gradeLevel: Number(aiGradeLevel) || 6,
          defaultCategoryLabels: importCategoryPreset.split('|').map((s) => s.trim()).filter(Boolean),
          extraInstructions: importNotes.trim() || undefined,
          provider: currentPolicy.preferredProvider,
          autoFallback: currentPolicy.autoFallback,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data?.error || 'Gagal mengekstrak soal dari dokumen.');
      }
      const drafts = mapAiResponseToCentralDrafts(data?.questions || []);
      if (drafts.length === 0) {
        throw new Error('Tidak ada butir soal yang terdeteksi dari dokumen tersebut.');
      }
      setDraftEngineInfo(
        data?.providerUsed
          ? `${PROVIDER_DISPLAY_NAMES[data.providerUsed] || data.providerUsed}${
              data?.modelUsed ? ` (${data.modelUsed})` : ''
            }`
          : ''
      );
      setDraftQuestions(drafts);
      setEditingDraftIdx(null);
      setShowImportModal(false);
      setShowDraftPreviewModal(true);
    } catch (err: any) {
      setImportError(err?.message || 'Gagal memproses dokumen.');
    } finally {
      setImportLoading(false);
    }
  };

  const handleSaveCentralDrafts = () => {
    const chosen = draftQuestions.filter((d) => d.selected && d.prompt.trim());
    if (chosen.length === 0) {
      showToast('Pilih minimal 1 soal dari draf untuk disimpan.');
      return;
    }
    const targetPkg = questionPackages.find((p) => p.id === aiPackageId) || selectedPackage;
    const cat = categories.find((c) => c.id === aiCategoryId);
    const now = new Date().toISOString();

    const newItems: CentralQuestionItem[] = chosen.map((d) => ({
      id: `cq-${generateUuid().slice(0, 8)}`,
      package_id: targetPkg?.id || undefined,
      subject_code: targetPkg?.subject_code || aiSubjectCode.trim().toUpperCase() || 'UMUM',
      subject_name: targetPkg?.subject_name || aiSubjectName.trim() || 'Umum',
      category_id: cat?.id || '',
      category_name: cat?.name || 'Umum',
      grade_level: targetPkg?.grade_level || Number(aiGradeLevel) || 6,
      type: d.type,
      prompt: d.prompt.trim(),
      explanation: d.explanation.trim() || undefined,
      is_published: true,
      created_at: now,
      ...(d.type === 'pg_kategori'
        ? {
            category_labels: d.category_labels,
            category_statements: d.category_statements,
          }
        : {
            options: d.options,
          }),
    }));

    const latestList = tkaStore.saveCentralQuestionsBatch(newItems);
    setCentralQuestions(latestList);
    setShowDraftPreviewModal(false);
    setDraftQuestions([]);
    setEditingDraftIdx(null);
    showToast(
      targetPkg
        ? `${chosen.length} butir soal AI ditambahkan ke paket "${targetPkg.title}".`
        : `${chosen.length} butir soal AI berhasil disimpan ke Bank Soal Pusat.`
    );
  };

  const handleSaveCentralQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qForm.prompt.trim()) return;
    const targetPkg = questionPackages.find((p) => p.id === qForm.package_id) || selectedPackage;
    const cat = categories.find((c) => c.id === qForm.category_id);

    const item: CentralQuestionItem = {
      id: editingCentralQ ? editingCentralQ.id : `cq-${generateUuid().slice(0, 8)}`,
      package_id: targetPkg?.id || editingCentralQ?.package_id || undefined,
      subject_code: targetPkg?.subject_code || qForm.subject_code.trim().toUpperCase() || 'UMUM',
      subject_name: targetPkg?.subject_name || qForm.subject_name.trim() || 'Umum',
      category_id: cat?.id || '',
      category_name: cat?.name || 'Umum',
      grade_level: targetPkg?.grade_level || Number(qForm.grade_level) || 6,
      type: qForm.type,
      prompt: qForm.prompt.trim(),
      explanation: qForm.explanation.trim() || undefined,
      is_published: true,
      created_at: editingCentralQ ? editingCentralQ.created_at : new Date().toISOString(),
    };

    if (qForm.type === 'pg_kategori') {
      const labels = qForm.catLabels
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const finalLabels = labels.length >= 2 ? labels : ['Benar', 'Salah'];
      item.category_labels = finalLabels;
      item.category_statements = [
        ...(qForm.stmt1.trim()
          ? [{ id: 's1', text: qForm.stmt1.trim(), correct_category: qForm.stmt1Ans || finalLabels[0] }]
          : []),
        ...(qForm.stmt2.trim()
          ? [{ id: 's2', text: qForm.stmt2.trim(), correct_category: qForm.stmt2Ans || finalLabels[1] }]
          : []),
      ];
    } else {
      const opts = [
        { key: 'A', text: qForm.optA.trim() },
        { key: 'B', text: qForm.optB.trim() },
        { key: 'C', text: qForm.optC.trim() },
        { key: 'D', text: qForm.optD.trim() },
      ].filter((o) => o.text.length > 0);
      item.options = opts.map((o) => ({
        key: o.key,
        text: o.text,
        is_correct: qForm.correctKeys.includes(o.key),
      }));
    }

    setCentralQuestions(tkaStore.saveCentralQuestion(item));
    setShowAddQModal(false);
    setEditingCentralQ(null);
    showToast(
      editingCentralQ
        ? 'Perubahan butir soal pusat disimpan.'
        : targetPkg
        ? `Butir soal ditambahkan ke paket "${targetPkg.title}".`
        : 'Butir soal pusat berhasil ditambahkan ke Bank Soal Pusat.'
    );
  };

  const handleDistributeToBank = () => {
    if (!distributeModalQ || !distTargetBankId) return;
    const bank = schoolsBanks.find((b) => b.id === distTargetBankId);
    if (!bank) return;

    const existingInBank = tenantStore.getQuestions(bank.id);
    const qId = generateUuid();
    const newQ: Question = {
      id: qId,
      bank_id: bank.id,
      school_id: bank.school_id,
      question_number: existingInBank.length + 1,
      type: distributeModalQ.type,
      prompt: distributeModalQ.prompt,
      score_weight: 1,
      explanation: distributeModalQ.explanation,
      options: distributeModalQ.options?.map((o) => ({
        id: generateUuid(),
        question_id: qId,
        option_key: o.key,
        option_text: o.text,
        is_correct: o.is_correct,
      })),
      category_labels: distributeModalQ.category_labels,
      category_statements: distributeModalQ.category_statements,
      complex_scoring: distributeModalQ.type === 'pg_kompleks' ? 'partial' : undefined,
      created_at: new Date().toISOString(),
    };

    tenantStore.saveQuestion(newQ);
    setDistributeModalQ(null);
    showToast(`Soal berhasil didistribusikan ke bank "${bank.title}".`);
  };

  const typeLabel = (t: string) => {
    if (t === 'pg_tunggal' || t === 'multiple_choice') return 'PG Tunggal';
    if (t === 'pg_kompleks') return 'PG Kompleks';
    if (t === 'pg_kategori') return 'PG Kategori';
    if (t === 'survei_karakter') return 'Survei Karakter';
    if (t === 'survei_lingkungan_belajar') return 'Survei Lingkungan Belajar';
    return t;
  };

  const packageQuestions = selectedPackage
    ? centralQuestions.filter((q) => {
        const matchPkg = q.package_id === selectedPackage.id;
        const matchType = questionTypeFilter === 'all' || q.type === questionTypeFilter;
        const matchSearch =
          q.prompt.toLowerCase().includes(questionSearch.toLowerCase()) ||
          q.category_name.toLowerCase().includes(questionSearch.toLowerCase());
        return matchPkg && matchType && matchSearch;
      })
    : [];

  const filteredCentral = centralQuestions.filter((q) => {
    const matchType = questionTypeFilter === 'all' || q.type === questionTypeFilter;
    const matchSearch =
      q.prompt.toLowerCase().includes(questionSearch.toLowerCase()) ||
      q.subject_name.toLowerCase().includes(questionSearch.toLowerCase()) ||
      q.category_name.toLowerCase().includes(questionSearch.toLowerCase());
    return matchType && matchSearch;
  });

  const filteredSchoolQuestions = schoolQuestions.filter((q) => {
    const matchType = questionTypeFilter === 'all' || q.type === questionTypeFilter;
    const matchSearch = q.prompt.toLowerCase().includes(questionSearch.toLowerCase());
    return matchType && matchSearch;
  });

  const renderAiHealthBanner = () => (
    <div
      className={`px-3.5 py-2.5 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
        aiHealth.loading
          ? 'bg-slate-50 border-slate-200 text-slate-600'
          : aiHealth.geminiConfigured
          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
          : aiHealth.aiConfigured
          ? 'bg-blue-50 border-blue-200 text-blue-900'
          : 'bg-amber-50 border-amber-200 text-amber-900'
      }`}
    >
      <div className="flex items-start sm:items-center gap-2">
        {aiHealth.loading ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0 mt-0.5 sm:mt-0" />
        ) : aiHealth.aiConfigured ? (
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5 sm:mt-0" />
        ) : (
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
        )}
        <span>
          {aiHealth.loading
            ? 'Memeriksa koneksi mesin AI server...'
            : aiHealth.geminiConfigured
            ? `Google Gemini (${aiHealth.geminiModel}) terhubung & siap membuat soal otomatis.`
            : aiHealth.aiConfigured
            ? 'Layanan AI cadangan server terhubung (GEMINI_API_KEY belum terdeteksi).'
            : 'GEMINI_API_KEY belum terhubung di server. Tambahkan pada Settings > Secrets AI Studio jika ingin memakai AI.'}
        </span>
      </div>
      <button
        type="button"
        onClick={checkAiHealth}
        disabled={aiHealth.loading}
        className="px-2.5 py-1 bg-white/80 hover:bg-white border border-current/20 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 self-start sm:self-auto shrink-0"
      >
        <RefreshCw className={`w-3 h-3 ${aiHealth.loading ? 'animate-spin' : ''}`} />
        <span>Cek Koneksi</span>
      </button>
    </div>
  );

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed top-16 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl border border-slate-700 text-xs font-semibold flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header & Subtab Navigation */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 tracking-tight">Bank Soal Pusat</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Langkah 1: Susun <strong>Paket Soal Pusat</strong> (Manual, Gemini AI, atau Import PDF/Word) sebelum dikemas menjadi Paket Ujian.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          <button
            onClick={() => handleTabChange('paket_soal')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              activeSubTab === 'paket_soal'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Paket Soal Pusat ({questionPackages.length})</span>
          </button>
          <button
            onClick={() => handleTabChange('kumpulan_soal')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              activeSubTab === 'kumpulan_soal'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Semua Soal &amp; Sekolah</span>
          </button>
          <button
            onClick={() => handleTabChange('mata_pelajaran')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              activeSubTab === 'mata_pelajaran'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Mata Pelajaran</span>
          </button>
          <button
            onClick={() => handleTabChange('kategori_soal')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              activeSubTab === 'kategori_soal'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>Kategori Soal</span>
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* TAB UTAMA: PAKET SOAL PUSAT                                            */}
      {/* ===================================================================== */}
      {activeSubTab === 'paket_soal' && !selectedPackage && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Daftar Paket Soal Pusat</h2>
              <p className="text-xs text-slate-500">
                Kelompokkan butir soal per mata pelajaran &amp; kelas agar mudah dikemas dan diterbitkan ke sekolah.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={pkgSearch}
                  onChange={(e) => setPkgSearch(e.target.value)}
                  placeholder="Cari nama paket atau mapel..."
                  className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <button
                onClick={openAddPackage}
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-xs"
              >
                <PackagePlus className="w-3.5 h-3.5" />
                <span>Buat Paket Soal</span>
              </button>
            </div>
          </div>

          {looseQuestions.length > 0 && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  Terdapat <strong>{looseQuestions.length} butir soal pusat</strong> yang belum masuk ke paket mana pun. Buka salah satu paket lalu klik <strong>Tarik Soal Lepas</strong> untuk menggabungkannya.
                </span>
              </div>
            </div>
          )}

          {filteredPackages.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl space-y-2.5">
              <FolderOpen className="w-9 h-9 text-slate-300 mx-auto" />
              <p className="text-xs font-bold text-slate-800">
                {questionPackages.length === 0
                  ? 'Belum ada Paket Soal Pusat'
                  : 'Tidak ada paket soal yang cocok dengan pencarian'}
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Mulai dengan membuat Paket Soal Pusat (misal: Try Out TKA Bahasa Indonesia Kelas 6), lalu isi butir soalnya menggunakan AI, import PDF/Word, atau ketik manual.
              </p>
              <button
                onClick={openAddPackage}
                className="mt-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Buat Paket Soal Pertama</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredPackages.map((pkg) => {
                const count = centralQuestions.filter((q) => q.package_id === pkg.id).length;
                return (
                  <div
                    key={pkg.id}
                    className="border border-slate-200 rounded-xl p-4 bg-white hover:border-blue-300 hover:shadow-sm transition flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded font-mono font-bold text-[10px]">
                            {pkg.subject_code}
                          </span>
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded font-semibold text-[10px]">
                            Kelas {pkg.grade_level}
                          </span>
                        </div>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                            count > 0
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {count} Butir Soal
                        </span>
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 leading-snug">
                          {pkg.title}
                        </h3>
                        <div className="text-xs font-medium text-slate-600 mt-0.5">
                          {pkg.subject_name}
                        </div>
                      </div>
                      {pkg.description && (
                        <p className="text-[11px] text-slate-500 line-clamp-2">{pkg.description}</p>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 gap-2">
                      <button
                        onClick={() => {
                          setSelectedPackage(pkg);
                          setQuestionSearch('');
                          setQuestionTypeFilter('all');
                        }}
                        className="flex-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Kelola Isi Soal ({count})</span>
                      </button>
                      <button
                        onClick={() => openEditPackage(pkg)}
                        className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg border border-slate-200"
                        title="Edit Detail Paket"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setPkgToDelete(pkg)}
                        className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg border border-slate-200"
                        title="Hapus Paket"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* DETAIL PAKET SOAL TERPILIH */}
      {activeSubTab === 'paket_soal' && selectedPackage && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-start gap-3">
              <button
                onClick={() => setSelectedPackage(null)}
                className="mt-0.5 px-2.5 py-1.5 border border-slate-300 hover:bg-slate-50 rounded-lg text-xs font-semibold text-slate-700 flex items-center gap-1 shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Daftar Paket</span>
              </button>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-slate-900">{selectedPackage.title}</h2>
                  <span className="px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded font-mono font-bold text-[10px]">
                    {selectedPackage.subject_code}
                  </span>
                  <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded font-semibold text-[10px]">
                    {selectedPackage.subject_name} · Kelas {selectedPackage.grade_level}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedPackage.description ||
                    'Tambahkan butir soal secara otomatis dengan AI, import PDF/Word, atau input manual.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {looseQuestions.length > 0 && (
                <button
                  onClick={() => {
                    setSelectedLooseIds([]);
                    setShowAttachLooseModal(true);
                  }}
                  className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tarik Soal Lepas ({looseQuestions.length})</span>
                </button>
              )}
              <button
                onClick={() => openAiCreator(selectedPackage)}
                className="px-3 py-1.5 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shadow-2xs"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Buat Soal AI</span>
              </button>
              <button
                onClick={() => openImportCreator(selectedPackage)}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import PDF / Word</span>
              </button>
              <button
                onClick={() => openManualQuestionModal(selectedPackage)}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Manual</span>
              </button>
            </div>
          </div>

          {renderAiHealthBanner()}

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={questionSearch}
                onChange={(e) => setQuestionSearch(e.target.value)}
                placeholder="Cari teks pertanyaan di paket ini..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <select
              value={questionTypeFilter}
              onChange={(e) => setQuestionTypeFilter(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Semua Tipe Soal</option>
              <option value="pg_tunggal">PG Tunggal</option>
              <option value="pg_kompleks">PG Kompleks</option>
              <option value="pg_kategori">PG Kategori</option>
              <option value="survei_karakter">Survei Karakter</option>
              <option value="survei_lingkungan_belajar">Survei Lingkungan Belajar</option>
            </select>
          </div>

          {packageQuestions.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl space-y-2">
              <FileText className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs font-semibold text-slate-700">
                Paket soal ini masih kosong
              </p>
              <p className="text-xs text-slate-500">
                Gunakan Gemini AI, Import PDF/Word, atau input manual untuk mengisi butir soal ke paket ini.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-y border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 w-12 text-center">No</th>
                    <th className="py-2.5 px-3">Tipe &amp; Kategori</th>
                    <th className="py-2.5 px-3">Pertanyaan</th>
                    <th className="py-2.5 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {packageQuestions.map((q, idx) => (
                    <tr key={q.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-3 text-center font-mono font-bold text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-semibold text-blue-700">{typeLabel(q.type)}</div>
                        <div className="text-[11px] text-slate-500">{q.category_name}</div>
                      </td>
                      <td className="py-3 px-3 text-slate-700 max-w-xl">
                        <p className="line-clamp-2">{q.prompt}</p>
                      </td>
                      <td className="py-3 px-3 text-right space-x-1 whitespace-nowrap">
                        <button
                          onClick={() => setQPreview(q)}
                          className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded"
                          title="Pratinjau Soal"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => openManualQuestionModal(selectedPackage, q)}
                          className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded"
                          title="Edit Soal"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setQToDelete(q)}
                          className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded"
                          title="Hapus Soal"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB: SEMUA SOAL & SOAL SEKOLAH                                        */}
      {/* ===================================================================== */}
      {activeSubTab === 'kumpulan_soal' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Repositori Semua Butir Soal</h2>
              <p className="text-xs text-slate-500">
                Lihat seluruh butir soal pusat (lintas paket) atau pantau soal yang dibuat mandiri oleh sekolah.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  onClick={() => setPoolSource('pusat')}
                  className={`px-2.5 py-1 rounded text-xs font-semibold transition ${
                    poolSource === 'pusat' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Soal Pusat ({centralQuestions.length})
                </button>
                <button
                  onClick={() => setPoolSource('sekolah')}
                  className={`px-2.5 py-1 rounded text-xs font-semibold transition ${
                    poolSource === 'sekolah' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Soal Sekolah ({schoolQuestions.length})
                </button>
              </div>

              {poolSource === 'pusat' && (
                <>
                  <button
                    onClick={() => openAiCreator(null)}
                    className="px-3 py-1.5 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-2xs"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Buat Soal AI</span>
                  </button>
                  <button
                    onClick={() => openImportCreator(null)}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Import PDF / Word</span>
                  </button>
                  <button
                    onClick={() => openManualQuestionModal(null)}
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Buat Soal Manual</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {poolSource === 'pusat' && renderAiHealthBanner()}

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={questionSearch}
                onChange={(e) => setQuestionSearch(e.target.value)}
                placeholder="Cari teks pertanyaan atau mata pelajaran..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <select
              value={questionTypeFilter}
              onChange={(e) => setQuestionTypeFilter(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Semua Tipe Soal</option>
              <option value="pg_tunggal">PG Tunggal</option>
              <option value="pg_kompleks">PG Kompleks</option>
              <option value="pg_kategori">PG Kategori</option>
              <option value="survei_karakter">Survei Karakter</option>
              <option value="survei_lingkungan_belajar">Survei Lingkungan Belajar</option>
            </select>
          </div>

          {poolSource === 'pusat' ? (
            filteredCentral.length === 0 ? (
              <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl space-y-2">
                <Layers className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs font-semibold text-slate-700">
                  Belum ada soal tersimpan di repositori Bank Soal Pusat
                </p>
                <p className="text-xs text-slate-500">
                  Disarankan membuat Paket Soal terlebih dahulu di tab Paket Soal Pusat, atau langsung buat soal lewat AI/Import/Manual.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-y border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Paket / Mapel</th>
                      <th className="py-2.5 px-3">Tipe</th>
                      <th className="py-2.5 px-3">Pertanyaan</th>
                      <th className="py-2.5 px-3 text-center">Kelas</th>
                      <th className="py-2.5 px-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredCentral.map((q) => {
                      const pkg = questionPackages.find((p) => p.id === q.package_id);
                      return (
                        <tr key={q.id} className="hover:bg-slate-50/80">
                          <td className="py-3 px-3">
                            <div className="font-semibold text-slate-900">{q.subject_name}</div>
                            <div className="text-[11px] text-slate-500">
                              {pkg ? `Paket: ${pkg.title}` : `Belum masuk paket · ${q.category_name}`}
                            </div>
                          </td>
                          <td className="py-3 px-3 font-medium text-blue-700 whitespace-nowrap">
                            {typeLabel(q.type)}
                          </td>
                          <td className="py-3 px-3 text-slate-700 max-w-md">
                            <p className="line-clamp-2">{q.prompt}</p>
                          </td>
                          <td className="py-3 px-3 text-center font-mono tabular-nums">
                            Kelas {q.grade_level}
                          </td>
                          <td className="py-3 px-3 text-right space-x-1 whitespace-nowrap">
                            <button
                              onClick={() => setQPreview(q)}
                              className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded"
                              title="Pratinjau Soal"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => openManualQuestionModal(pkg || null, q)}
                              className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded"
                              title="Edit Soal"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                setDistTargetBankId(schoolsBanks[0]?.id || '');
                                setDistributeModalQ(q);
                              }}
                              className="px-2 py-1 text-blue-700 hover:bg-blue-50 border border-blue-200 rounded text-[11px] font-semibold inline-flex items-center gap-1"
                              title="Salin 1 butir ke Bank Soal Sekolah"
                            >
                              <Send className="w-3 h-3" />
                              <span>Salin</span>
                            </button>
                            <button
                              onClick={() => setQToDelete(q)}
                              className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded"
                              title="Hapus Soal"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-y border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Sekolah</th>
                    <th className="py-2.5 px-3">Bank Soal</th>
                    <th className="py-2.5 px-3">Tipe</th>
                    <th className="py-2.5 px-3">Butir Soal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSchoolQuestions.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-slate-400">
                        Belum ada butir soal yang dibuat oleh sekolah.
                      </td>
                    </tr>
                  ) : (
                    filteredSchoolQuestions.map((sq) => {
                      const sch = schools.find((s) => s.id === sq.school_id);
                      const bank = schoolsBanks.find((b) => b.id === sq.bank_id);
                      return (
                        <tr key={sq.id} className="hover:bg-slate-50/80">
                          <td className="py-3 px-3 font-medium text-slate-900">
                            {sch?.name || '-'}
                          </td>
                          <td className="py-3 px-3 text-slate-600">{bank?.title || '-'}</td>
                          <td className="py-3 px-3 text-blue-700 font-medium whitespace-nowrap">
                            {typeLabel(sq.type)}
                          </td>
                          <td className="py-3 px-3 text-slate-700 max-w-lg">
                            <p className="line-clamp-2">{sq.prompt}</p>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB: MATA PELAJARAN                                                   */}
      {/* ===================================================================== */}
      {activeSubTab === 'mata_pelajaran' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Daftar Mata Pelajaran Terdaftar</h2>
              <p className="text-xs text-slate-500">
                Total {subjects.length} entri mata pelajaran tersebar di {schools.length} satuan pendidikan.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={subjectSearch}
                  onChange={(e) => setSubjectSearch(e.target.value)}
                  placeholder="Cari kode atau nama mapel..."
                  className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <select
                value={subjectSchoolFilter}
                onChange={(e) => setSubjectSchoolFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="all">Semua Sekolah</option>
                {schools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <button
                onClick={() => setShowAddSubjectModal(true)}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Mapel</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Kode</th>
                  <th className="py-2.5 px-3">Nama Mata Pelajaran</th>
                  <th className="py-2.5 px-3">Satuan Pendidikan</th>
                  <th className="py-2.5 px-3 text-center">Tingkat</th>
                  <th className="py-2.5 px-3 text-right">Bank Soal Terkait</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSubjects.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      Belum ada data mata pelajaran yang cocok dengan filter.
                    </td>
                  </tr>
                ) : (
                  filteredSubjects.map((sub) => {
                    const sch = schools.find((s) => s.id === sub.school_id);
                    const bankCount = schoolsBanks.filter((b) => b.subject_id === sub.id).length;
                    return (
                      <tr key={sub.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-700">{sub.code}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{sub.name}</td>
                        <td className="py-2.5 px-3 text-slate-600">{sch?.name || 'Pusat'}</td>
                        <td className="py-2.5 px-3 text-center font-mono tabular-nums">
                          Kelas {sub.grade_level || 6}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-800">
                          {bankCount} Paket
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB: KATEGORI SOAL                                                    */}
      {/* ===================================================================== */}
      {activeSubTab === 'kategori_soal' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Taksonomi &amp; Kategori Soal Pusat</h2>
              <p className="text-xs text-slate-500">
                Kelompok domain asesmen standar ANBK/TKA (PG Tunggal, PG Kompleks, PG Kategori, Survei Karakter, Survei Lingkungan Belajar).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={catSearch}
                  onChange={(e) => setCatSearch(e.target.value)}
                  placeholder="Cari kategori..."
                  className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <button
                onClick={openAddCat}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Kategori</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Kode</th>
                  <th className="py-2.5 px-3">Nama Kategori</th>
                  <th className="py-2.5 px-3">Format Soal Bawaan</th>
                  <th className="py-2.5 px-3">Deskripsi</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCategories.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      Belum ada kategori soal.
                    </td>
                  </tr>
                ) : (
                  filteredCategories.map((cat) => (
                    <tr key={cat.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3 px-3 font-mono font-bold text-blue-700">{cat.code}</td>
                      <td className="py-3 px-3 font-semibold text-slate-900">{cat.name}</td>
                      <td className="py-3 px-3 text-slate-700">{typeLabel(cat.default_type)}</td>
                      <td className="py-3 px-3 text-slate-600 max-w-xs">{cat.description || '-'}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`text-xs font-semibold ${
                            cat.is_active ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          {cat.is_active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          onClick={() => openEditCat(cat)}
                          className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded"
                          title="Edit Kategori"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setCatToDelete(cat)}
                          className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded"
                          title="Hapus Kategori"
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
      )}

      {/* MODAL: BUAT / EDIT PAKET SOAL PUSAT */}
      {showPkgModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSavePackage}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                {editingPkg ? 'Edit Paket Soal Pusat' : 'Buat Paket Soal Pusat Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setShowPkgModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block font-semibold mb-1">Judul Paket Soal *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Paket Utama TKA Bahasa Indonesia 2026"
                  value={pkgForm.title}
                  onChange={(e) => setPkgForm({ ...pkgForm, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Pilih Cepat Mata Pelajaran</label>
                <select
                  value={
                    SUBJECT_PRESETS.some((s) => s.code === pkgForm.subject_code)
                      ? pkgForm.subject_code
                      : 'custom'
                  }
                  onChange={(e) => {
                    const preset = SUBJECT_PRESETS.find((s) => s.code === e.target.value);
                    if (preset) {
                      setPkgForm({
                        ...pkgForm,
                        subject_code: preset.code,
                        subject_name: preset.name,
                      });
                    }
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  {SUBJECT_PRESETS.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.code} — {s.name}
                    </option>
                  ))}
                  <option value="custom">Kustom (Isi Manual di Bawah)</option>
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1">Kode *</label>
                  <input
                    type="text"
                    required
                    value={pkgForm.subject_code}
                    onChange={(e) => setPkgForm({ ...pkgForm, subject_code: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono uppercase"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block font-semibold mb-1">Nama Mapel *</label>
                  <input
                    type="text"
                    required
                    value={pkgForm.subject_name}
                    onChange={(e) => setPkgForm({ ...pkgForm, subject_name: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Tingkat Kelas</label>
                <select
                  value={pkgForm.grade_level}
                  onChange={(e) => setPkgForm({ ...pkgForm, grade_level: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  {[1, 2, 3, 4, 5, 6].map((g) => (
                    <option key={g} value={g}>
                      Kelas {g} SD
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Deskripsi Singkat (Opsional)</label>
                <textarea
                  rows={2}
                  value={pkgForm.description}
                  onChange={(e) => setPkgForm({ ...pkgForm, description: e.target.value })}
                  placeholder="Contoh: Berisi 30 soal literasi membaca HOTS dan numerasi dasar"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowPkgModal(false)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold"
              >
                {editingPkg ? 'Simpan Perubahan' : 'Buat & Isi Soal'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: HAPUS PAKET SOAL */}
      {pkgToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full p-6 space-y-4 text-xs">
            <div className="flex items-center gap-2.5 text-rose-600">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 className="text-sm font-bold text-slate-900">Hapus Paket Soal?</h3>
            </div>
            <p className="text-slate-600">
              Paket <strong>{pkgToDelete.title}</strong> akan dihapus. Butir soal di dalamnya tetap tersimpan di repositori semua soal.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setPkgToDelete(null)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg font-semibold"
              >
                Batal
              </button>
              <button
                onClick={handleDeletePackage}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold"
              >
                Hapus Paket
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: TARIK SOAL LEPAS KE PAKET */}
      {showAttachLooseModal && selectedPackage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4 text-xs max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                Masukkan Soal Lepas ke &quot;{selectedPackage.title}&quot;
              </h3>
              <button
                onClick={() => setShowAttachLooseModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {looseQuestions.map((lq) => {
                const checked = selectedLooseIds.includes(lq.id);
                return (
                  <label
                    key={lq.id}
                    className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer ${
                      checked ? 'bg-blue-50 border-blue-300' : 'bg-white border-slate-200'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        setSelectedLooseIds((prev) =>
                          e.target.checked ? [...prev, lq.id] : prev.filter((id) => id !== lq.id)
                        );
                      }}
                      className="mt-0.5"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-slate-900">
                        {lq.subject_name} · {typeLabel(lq.type)}
                      </div>
                      <div className="text-slate-600 line-clamp-2">{lq.prompt}</div>
                    </div>
                  </label>
                );
              })}
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                onClick={() => setShowAttachLooseModal(false)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg font-semibold"
              >
                Batal
              </button>
              <button
                disabled={selectedLooseIds.length === 0}
                onClick={handleAttachLooseQuestions}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg font-bold"
              >
                Tambahkan ({selectedLooseIds.length} Soal)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: TAMBAH MATA PELAJARAN */}
      {showAddSubjectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreateSubject}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">Tambah Mata Pelajaran</h3>
              <button
                type="button"
                onClick={() => setShowAddSubjectModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Kode Mapel *</label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: MTK-SD"
                    value={newSubjCode}
                    onChange={(e) => setNewSubjCode(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tingkat Kelas</label>
                  <select
                    value={newSubjGrade}
                    onChange={(e) => setNewSubjGrade(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    {[1, 2, 3, 4, 5, 6].map((g) => (
                      <option key={g} value={g}>
                        Kelas {g}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Nama Mata Pelajaran *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Matematika Terapan"
                  value={newSubjName}
                  onChange={(e) => setNewSubjName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Target Satuan Pendidikan</label>
                <select
                  value={newSubjTargetSchool}
                  onChange={(e) => setNewSubjTargetSchool(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="all">Seluruh Sekolah Terdaftar ({schools.length})</option>
                  {schools.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAddSubjectModal(false)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold"
              >
                Simpan Mapel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: KATEGORI SOAL */}
      {showCatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveCat}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                {editingCat ? 'Edit Kategori Soal' : 'Tambah Kategori Soal'}
              </h3>
              <button
                type="button"
                onClick={() => setShowCatModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Kode *</label>
                  <input
                    type="text"
                    required
                    placeholder="LIT-01"
                    value={catForm.code}
                    onChange={(e) => setCatForm({ ...catForm, code: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tipe Soal Bawaan</label>
                  <select
                    value={catForm.default_type}
                    onChange={(e) =>
                      setCatForm({
                        ...catForm,
                        default_type: e.target.value as QuestionCategoryItem['default_type'],
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="pg_tunggal">PG Tunggal</option>
                    <option value="pg_kompleks">PG Kompleks</option>
                    <option value="pg_kategori">PG Kategori</option>
                    <option value="survei_karakter">Survei Karakter</option>
                    <option value="survei_lingkungan_belajar">Survei Lingkungan Belajar</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Nama Kategori *</label>
                <input
                  type="text"
                  required
                  value={catForm.name}
                  onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Deskripsi</label>
                <textarea
                  rows={2}
                  value={catForm.description}
                  onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <label className="flex items-center gap-2 font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={catForm.is_active}
                  onChange={(e) => setCatForm({ ...catForm, is_active: e.target.checked })}
                />
                <span>Kategori Aktif</span>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowCatModal(false)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold"
              >
                Simpan Kategori
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: HAPUS KATEGORI */}
      {catToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full p-6 space-y-4 text-xs">
            <div className="flex items-center gap-2.5 text-rose-600">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 className="text-sm font-bold text-slate-900">Hapus Kategori Soal?</h3>
            </div>
            <p className="text-slate-600">
              Kategori <strong>{catToDelete.name}</strong> akan dihapus dari daftar kategori pusat.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setCatToDelete(null)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg font-semibold"
              >
                Batal
              </button>
              <button
                onClick={handleDeleteCat}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: BUAT / EDIT BUTIR SOAL PUSAT */}
      {showAddQModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveCentralQuestion}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-xl w-full p-6 space-y-4 text-xs max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                {editingCentralQ ? 'Edit Butir Soal Pusat' : 'Tambah Butir Soal Pusat'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddQModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedPackage ? (
              <div className="px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg text-blue-900 font-semibold">
                Paket Aktif: {selectedPackage.title} ({selectedPackage.subject_name} · Kelas{' '}
                {selectedPackage.grade_level})
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Kode Mapel</label>
                  <input
                    type="text"
                    value={qForm.subject_code}
                    onChange={(e) => setQForm({ ...qForm, subject_code: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono uppercase"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block font-semibold mb-1">Nama Mata Pelajaran</label>
                  <input
                    type="text"
                    value={qForm.subject_name}
                    onChange={(e) => setQForm({ ...qForm, subject_name: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Kelas</label>
                  <select
                    value={qForm.grade_level}
                    onChange={(e) => setQForm({ ...qForm, grade_level: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  >
                    {[1, 2, 3, 4, 5, 6].map((g) => (
                      <option key={g} value={g}>
                        Kelas {g}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Kategori Soal</label>
                <select
                  value={qForm.category_id}
                  onChange={(e) => setQForm({ ...qForm, category_id: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Tipe Soal</label>
                <select
                  value={qForm.type}
                  onChange={(e) => {
                    const nextType = e.target.value as CentralQuestionItem['type'];
                    const isSurvey =
                      nextType === 'survei_karakter' || nextType === 'survei_lingkungan_belajar';
                    setQForm({
                      ...qForm,
                      type: nextType,
                      correctKeys: isSurvey ? [] : ['A'],
                    });
                  }}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="pg_tunggal">PG Tunggal (1 Jawaban Benar)</option>
                  <option value="pg_kompleks">PG Kompleks (Banyak Jawaban Benar)</option>
                  <option value="pg_kategori">PG Kategori (Matriks Pernyataan)</option>
                  <option value="survei_karakter">Survei Karakter (ANBK / P5)</option>
                  <option value="survei_lingkungan_belajar">Survei Lingkungan Belajar (Sulingjar)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1">Teks Pertanyaan / Stimulus *</label>
              <textarea
                rows={3}
                required
                value={qForm.prompt}
                onChange={(e) => setQForm({ ...qForm, prompt: e.target.value })}
                placeholder="Tulis teks pertanyaan lengkap..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>

            {qForm.type === 'pg_kategori' ? (
              <div className="space-y-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div>
                  <label className="block font-semibold mb-1">Label Kolom (pisahkan koma)</label>
                  <input
                    type="text"
                    value={qForm.catLabels}
                    onChange={(e) => setQForm({ ...qForm, catLabels: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Pernyataan 1"
                    value={qForm.stmt1}
                    onChange={(e) => setQForm({ ...qForm, stmt1: e.target.value })}
                    className="col-span-2 px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  />
                  <input
                    type="text"
                    placeholder="Jawaban (mis: Benar)"
                    value={qForm.stmt1Ans}
                    onChange={(e) => setQForm({ ...qForm, stmt1Ans: e.target.value })}
                    className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Pernyataan 2"
                    value={qForm.stmt2}
                    onChange={(e) => setQForm({ ...qForm, stmt2: e.target.value })}
                    className="col-span-2 px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  />
                  <input
                    type="text"
                    placeholder="Jawaban (mis: Salah)"
                    value={qForm.stmt2Ans}
                    onChange={(e) => setQForm({ ...qForm, stmt2Ans: e.target.value })}
                    className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-slate-700">
                    {qForm.type === 'pg_tunggal'
                      ? 'Opsi Jawaban (pilih 1 benar):'
                      : qForm.type === 'pg_kompleks'
                      ? 'Opsi Jawaban (centang semua yang benar):'
                      : 'Skala / Opsi Survei (tanda centang indikator positif opsional):'}
                  </div>
                  {(qForm.type === 'survei_karakter' || qForm.type === 'survei_lingkungan_belajar') && (
                    <div className="flex flex-wrap gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setQForm({
                            ...qForm,
                            optA: 'Sangat Setuju',
                            optB: 'Setuju',
                            optC: 'Tidak Setuju',
                            optD: 'Sangat Tidak Setuju',
                          })
                        }
                        className="px-2 py-0.5 text-[10px] font-semibold bg-white border border-slate-300 hover:bg-slate-100 rounded"
                      >
                        Isi Skala Sikap
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setQForm({
                            ...qForm,
                            optA: 'Selalu',
                            optB: 'Sering',
                            optC: 'Jarang',
                            optD: 'Tidak Pernah',
                          })
                        }
                        className="px-2 py-0.5 text-[10px] font-semibold bg-white border border-slate-300 hover:bg-slate-100 rounded"
                      >
                        Isi Skala Frekuensi
                      </button>
                    </div>
                  )}
                </div>
                {(['A', 'B', 'C', 'D'] as const).map((k) => {
                  const field = `opt${k}` as 'optA' | 'optB' | 'optC' | 'optD';
                  const checked = qForm.correctKeys.includes(k);
                  const isSurvey =
                    qForm.type === 'survei_karakter' || qForm.type === 'survei_lingkungan_belajar';
                  return (
                    <div key={k} className="flex items-center gap-2">
                      <input
                        type={qForm.type === 'pg_tunggal' ? 'radio' : 'checkbox'}
                        name="central_correct"
                        checked={checked}
                        onChange={() => {
                          if (qForm.type === 'pg_tunggal') {
                            setQForm({ ...qForm, correctKeys: [k] });
                          } else if (isSurvey) {
                            setQForm({ ...qForm, correctKeys: checked ? [] : [k] });
                          } else {
                            const next = checked
                              ? qForm.correctKeys.filter((x) => x !== k)
                              : [...qForm.correctKeys, k];
                            setQForm({ ...qForm, correctKeys: next });
                          }
                        }}
                      />
                      <span className="font-mono font-bold w-5">{k}.</span>
                      <input
                        type="text"
                        placeholder={`Teks opsi ${k}`}
                        value={qForm[field]}
                        onChange={(e) => setQForm({ ...qForm, [field]: e.target.value })}
                        className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                  );
                })}
              </div>
            )}

            <div>
              <label className="block font-semibold mb-1">Pembahasan (Opsional)</label>
              <input
                type="text"
                value={qForm.explanation}
                onChange={(e) => setQForm({ ...qForm, explanation: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAddQModal(false)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold"
              >
                {editingCentralQ ? 'Simpan Perubahan' : 'Simpan Soal Pusat'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: PRATINJAU SOAL */}
      {qPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Pratinjau Butir Soal</h3>
                <div className="text-[11px] text-slate-500">
                  {qPreview.subject_name} · {typeLabel(qPreview.type)} · Kelas {qPreview.grade_level}
                </div>
              </div>
              <button
                onClick={() => setQPreview(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-slate-800 leading-relaxed whitespace-pre-wrap">{qPreview.prompt}</p>
            {qPreview.options && (
              <div className="space-y-1.5">
                {qPreview.options.map((o) => (
                  <div
                    key={o.key}
                    className={`p-2 rounded-lg border ${
                      o.is_correct
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-semibold'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    {o.key}. {o.text}
                  </div>
                ))}
              </div>
            )}
            {qPreview.category_statements && (
              <div className="space-y-1.5">
                {qPreview.category_statements.map((st, idx) => (
                  <div
                    key={st.id}
                    className="p-2 rounded-lg border border-slate-200 bg-slate-50 flex justify-between gap-2"
                  >
                    <span>
                      {idx + 1}. {st.text}
                    </span>
                    <span className="font-bold text-emerald-700">{st.correct_category}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                onClick={() => setQPreview(null)}
                className="px-4 py-1.5 bg-slate-800 text-white rounded-lg font-semibold"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: SALIN 1 SOAL KE BANK SEKOLAH */}
      {distributeModalQ && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">Salin Butir Soal ke Sekolah</h3>
              </div>
              <button
                onClick={() => setDistributeModalQ(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {schoolsBanks.length === 0 ? (
              <p className="text-slate-500">
                Belum ada bank soal di sekolah. Untuk distribusi satu paket penuh beserta jadwal &amp; aturan, gunakan menu <strong>Paket &amp; Jadwal Ujian</strong>.
              </p>
            ) : (
              <div>
                <label className="block font-semibold mb-1">Pilih Bank Soal Tujuan</label>
                <select
                  value={distTargetBankId}
                  onChange={(e) => setDistTargetBankId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  {schoolsBanks.map((b) => {
                    const sch = schools.find((s) => s.id === b.school_id);
                    return (
                      <option key={b.id} value={b.id}>
                        {b.title} — {sch?.name || 'Sekolah'}
                      </option>
                    );
                  })}
                </select>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setDistributeModalQ(null)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg font-semibold"
              >
                Batal
              </button>
              {schoolsBanks.length > 0 && (
                <button
                  onClick={handleDistributeToBank}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold"
                >
                  Salin Soal
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: HAPUS SOAL PUSAT */}
      {qToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full p-6 space-y-4 text-xs">
            <div className="flex items-center gap-2 text-rose-600">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="text-sm font-bold text-slate-900">Hapus Soal Pusat?</h3>
            </div>
            <p className="text-slate-600 line-clamp-3">{qToDelete.prompt}</p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setQToDelete(null)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg font-semibold"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  setCentralQuestions(tkaStore.deleteCentralQuestion(qToDelete.id));
                  setQToDelete(null);
                  showToast('Soal pusat dihapus.');
                }}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: BUAT SOAL PUSAT DENGAN AI */}
      {showAiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4 text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Buat Soal Pusat dengan Gemini AI</h3>
                  <p className="text-[11px] text-slate-500">
                    Hasil akan masuk pratinjau sebelum disimpan ke paket soal.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAiModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!aiHealth.loading && !aiHealth.aiConfigured && (
              <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  Server belum mendeteksi <code className="font-mono font-bold">GEMINI_API_KEY</code>. Pastikan Anda sudah menambahkannya di panel <strong>Settings &gt; Secrets</strong> AI Studio.
                </span>
              </div>
            )}

            {aiError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{aiError}</span>
              </div>
            )}

            <form onSubmit={handleGenerateCentralAi} className="space-y-3">
              {selectedPackage ? (
                <div className="px-3 py-2 bg-indigo-50 border border-indigo-200 rounded-lg text-indigo-900 font-semibold">
                  Masuk ke Paket: {selectedPackage.title} ({selectedPackage.subject_name} · Kelas{' '}
                  {selectedPackage.grade_level})
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block font-semibold mb-1">Kode Mapel</label>
                    <input
                      type="text"
                      value={aiSubjectCode}
                      onChange={(e) => setAiSubjectCode(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono uppercase"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block font-semibold mb-1">Mata Pelajaran *</label>
                    <input
                      type="text"
                      required
                      value={aiSubjectName}
                      onChange={(e) => setAiSubjectName(e.target.value)}
                      placeholder="Contoh: Matematika / IPAS"
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Kelas</label>
                    <select
                      value={aiGradeLevel}
                      onChange={(e) => setAiGradeLevel(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                    >
                      {[1, 2, 3, 4, 5, 6].map((g) => (
                        <option key={g} value={g}>
                          Kelas {g}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1">Kategori Soal Pusat</label>
                  <select
                    value={aiCategoryId}
                    onChange={(e) => setAiCategoryId(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tingkat Kesulitan</label>
                  <select
                    value={aiDifficulty}
                    onChange={(e) => setAiDifficulty(e.target.value as any)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="campuran">Campuran (LOTS + HOTS)</option>
                    <option value="mudah">Mudah (Pemahaman Dasar)</option>
                    <option value="sedang">Sedang (Aplikasi)</option>
                    <option value="sulit">Sulit / HOTS (Penalaran)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Topik / Materi / Kisi-Kisi *</label>
                <textarea
                  rows={2}
                  required
                  value={aiTopic}
                  onChange={(e) => setAiTopic(e.target.value)}
                  placeholder="Contoh: Pecahan senilai, luas bangun datar, dan soal cerita literasi numerasi"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div className="font-bold text-slate-700 text-[11px] uppercase tracking-wider">
                  Komposisi Tipe Soal &amp; Survei ANBK
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-blue-700 mb-1">
                      PG Tunggal
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={aiPgTunggal}
                      onChange={(e) => setAiPgTunggal(Math.max(0, Number(e.target.value)))}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono font-bold bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-purple-700 mb-1">
                      PG Kompleks
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={aiPgKompleks}
                      onChange={(e) => setAiPgKompleks(Math.max(0, Number(e.target.value)))}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono font-bold bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-amber-700 mb-1">
                      PG Kategori
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={aiPgKategori}
                      onChange={(e) => setAiPgKategori(Math.max(0, Number(e.target.value)))}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono font-bold bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-teal-700 mb-1">
                      Survei Karakter
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={aiSurveiKarakter}
                      onChange={(e) => setAiSurveiKarakter(Math.max(0, Number(e.target.value)))}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono font-bold bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-sky-700 mb-1">
                      Survei Lingk. Belajar
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={aiSurveiLingkungan}
                      onChange={(e) => setAiSurveiLingkungan(Math.max(0, Number(e.target.value)))}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono font-bold bg-white"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1">Label PG Kategori</label>
                  <select
                    value={aiCategoryPreset}
                    onChange={(e) => setAiCategoryPreset(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Benar|Salah">Benar / Salah</option>
                    <option value="Sesuai|Tidak Sesuai">Sesuai / Tidak Sesuai</option>
                    <option value="Ya|Tidak">Ya / Tidak</option>
                    <option value="Setuju|Tidak Setuju">Setuju / Tidak Setuju</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Instruksi Tambahan</label>
                  <input
                    type="text"
                    value={aiExtraInstructions}
                    onChange={(e) => setAiExtraInstructions(e.target.value)}
                    placeholder="Opsional, misal: sertakan stimulus bacaan"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAiModal(false)}
                  disabled={aiLoading}
                  className="px-3 py-1.5 border border-slate-300 rounded-lg font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={aiLoading}
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg font-bold flex items-center gap-1.5"
                >
                  {aiLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyusun Soal...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        Generate{' '}
                        {aiPgTunggal +
                          aiPgKompleks +
                          aiPgKategori +
                          aiSurveiKarakter +
                          aiSurveiLingkungan}{' '}
                        Soal
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: IMPORT PDF / WORD AI PUSAT */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4 text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Upload className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Import Soal Pusat dari PDF / Word</h3>
                  <p className="text-[11px] text-slate-500">
                    Gemini AI mengekstrak naskah soal beserta kunci jawabannya otomatis.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {importError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{importError}</span>
              </div>
            )}

            <form onSubmit={handleParseCentralDoc} className="space-y-3">
              {selectedPackage ? (
                <div className="px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900 font-semibold">
                  Masuk ke Paket: {selectedPackage.title} ({selectedPackage.subject_name} · Kelas{' '}
                  {selectedPackage.grade_level})
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>
                    <label className="block font-semibold mb-1">Kode Mapel</label>
                    <input
                      type="text"
                      value={aiSubjectCode}
                      onChange={(e) => setAiSubjectCode(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono uppercase"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block font-semibold mb-1">Mata Pelajaran</label>
                    <input
                      type="text"
                      value={aiSubjectName}
                      onChange={(e) => setAiSubjectName(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Kelas</label>
                    <select
                      value={aiGradeLevel}
                      onChange={(e) => setAiGradeLevel(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                    >
                      {[1, 2, 3, 4, 5, 6].map((g) => (
                        <option key={g} value={g}>
                          Kelas {g}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <label className="block border-2 border-dashed border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50 rounded-xl p-4 text-center cursor-pointer transition">
                <Upload className="w-5 h-5 text-emerald-600 mx-auto mb-1" />
                <div className="font-bold text-slate-800">
                  {importPdfReading
                    ? 'Membaca dokumen...'
                    : importFileName
                    ? `File dipilih: ${importFileName}`
                    : 'Klik untuk pilih file PDF (.pdf) atau Word (.docx)'}
                </div>
                <input
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={handleSelectCentralDoc}
                  className="hidden"
                />
              </label>

              <div>
                <label className="block font-semibold mb-1">
                  Pratinjau Teks / Tempel Teks Soal Langsung
                </label>
                <textarea
                  rows={4}
                  value={importText}
                  onChange={(e) => {
                    setImportText(e.target.value);
                    if (!importFileType) setImportFileType('text');
                  }}
                  placeholder="Teks dari file akan muncul di sini, atau tempel langsung naskah soal..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-[11px]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1">Label Default PG Kategori</label>
                  <select
                    value={importCategoryPreset}
                    onChange={(e) => setImportCategoryPreset(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Benar|Salah">Benar / Salah</option>
                    <option value="Sesuai|Tidak Sesuai">Sesuai / Tidak Sesuai</option>
                    <option value="Ya|Tidak">Ya / Tidak</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Catatan Ekstraksi</label>
                  <input
                    type="text"
                    value={importNotes}
                    onChange={(e) => setImportNotes(e.target.value)}
                    placeholder="Contoh: Kunci di halaman akhir"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  disabled={importLoading}
                  className="px-3 py-1.5 border border-slate-300 rounded-lg font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={importLoading || (!importBase64 && !importText.trim())}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg font-bold flex items-center gap-1.5"
                >
                  {importLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Mengekstrak...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Ekstrak &amp; Pratinjau</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: PRATINJAU DRAF SOAL AI PUSAT */}
      {showDraftPreviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-4xl w-full p-6 space-y-4 max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 shrink-0">
              <div>
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <CheckSquare className="w-4 h-4 text-blue-600" />
                  Pratinjau Draf Soal Pusat ({draftQuestions.filter((d) => d.selected).length}/
                  {draftQuestions.length} dipilih)
                </h3>
                <p className="text-[11px] text-slate-500">
                  {draftEngineInfo ? `Diproses oleh ${draftEngineInfo} · ` : ''}
                  {selectedPackage ? `${selectedPackage.title} · ` : ''}
                  {aiSubjectName} · Kelas {aiGradeLevel} SD
                </p>
              </div>
              <button
                onClick={() => setShowDraftPreviewModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {draftQuestions.map((d, idx) => {
                const isEditing = editingDraftIdx === idx;
                return (
                  <div
                    key={d.tempId}
                    className={`p-4 rounded-xl border space-y-2.5 text-xs ${
                      d.selected
                        ? 'bg-white border-slate-200'
                        : 'bg-slate-50 border-slate-200 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-800">
                        <input
                          type="checkbox"
                          checked={d.selected}
                          onChange={(e) => {
                            const next = [...draftQuestions];
                            next[idx] = { ...d, selected: e.target.checked };
                            setDraftQuestions(next);
                          }}
                          className="rounded border-slate-300"
                        />
                        <span>Draf #{idx + 1}</span>
                        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px]">
                          {typeLabel(d.type)}
                        </span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setEditingDraftIdx(isEditing ? null : idx)}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold flex items-center gap-1"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>{isEditing ? 'Selesai Edit' : 'Edit Teks'}</span>
                      </button>
                    </div>

                    {isEditing ? (
                      <textarea
                        rows={3}
                        value={d.prompt}
                        onChange={(e) => {
                          const next = [...draftQuestions];
                          next[idx] = { ...d, prompt: e.target.value };
                          setDraftQuestions(next);
                        }}
                        className="w-full px-3 py-2 border border-blue-300 rounded-lg"
                      />
                    ) : (
                      <p className="text-slate-800 font-medium whitespace-pre-line">{d.prompt}</p>
                    )}

                    {d.type === 'pg_kategori' ? (
                      <div className="bg-slate-50 border border-slate-200 rounded-lg divide-y divide-slate-200">
                        {d.category_statements.map((st) => (
                          <div key={st.id} className="px-3 py-1.5 flex items-center justify-between gap-2">
                            <span>{st.text}</span>
                            <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold text-[10px] shrink-0">
                              {st.correct_category}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {d.options.map((opt) => (
                          <div
                            key={opt.key}
                            className={`px-2.5 py-1.5 rounded border flex items-center gap-2 ${
                              opt.is_correct
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-semibold'
                                : 'bg-slate-50 border-slate-200 text-slate-700'
                            }`}
                          >
                            <span className="font-mono font-bold">{opt.key}.</span>
                            <span className="flex-1">{opt.text}</span>
                            {opt.is_correct && (
                              <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 shrink-0">
              <button
                type="button"
                onClick={() => setShowDraftPreviewModal(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveCentralDrafts}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold"
              >
                Simpan {draftQuestions.filter((d) => d.selected).length} Soal ke{' '}
                {selectedPackage ? 'Paket Ini' : 'Bank Soal Pusat'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

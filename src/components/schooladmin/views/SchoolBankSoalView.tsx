import React, { useState, useEffect } from 'react';
import { tenantStore, generateUuid } from '../../../lib/supabase';
import { tkaStore } from '../../../lib/tkaStore';
import { readExamDocumentFile } from '../../../lib/documentParser';
import { useAuth } from '../../../contexts/AuthContext';

const PROVIDER_DISPLAY_NAMES: Record<string, string> = {
  auto: 'Otomatis (Auto Fallback)',
  gemini: 'Google Gemini',
  openai: 'ChatGPT (OpenAI)',
  workers_ai: 'Cloudflare Workers AI',
};
import {
  QuestionBank,
  Question,
  QuestionOption,
  QuestionType,
  CategoryStatement,
  Subject,
  Exam,
  ExamToken,
  ExamStatus,
} from '../../../types/database';
import {
  FileText,
  Sparkles,
  Upload,
  Plus,
  Pencil,
  Trash2,
  CheckCircle,
  AlertTriangle,
  X,
  ArrowLeft,
  CheckSquare,
  ListChecks,
  Table2,
  CircleDot,
  KeyRound,
  Calendar,
  Loader2,
  Search,
  BookOpen,
  PlayCircle,
  RefreshCw,
  HeartHandshake,
  School as SchoolIcon,
} from 'lucide-react';

interface SchoolBankSoalViewProps {
  schoolId: string;
  initialViewMode?: 'banks' | 'exams';
}

type SupportedQuestionFormat =
  | 'pg_tunggal'
  | 'pg_kompleks'
  | 'pg_kategori'
  | 'survei_karakter'
  | 'survei_lingkungan_belajar';

interface DraftQuestionItem {
  tempId: string;
  selected: boolean;
  type: SupportedQuestionFormat;
  prompt: string;
  score_weight: number;
  explanation: string;
  options: { option_key: string; option_text: string; is_correct: boolean }[];
  category_labels: string[];
  category_statements: { id: string; text: string; correct_category: string }[];
  complex_scoring: 'all_or_nothing' | 'partial';
}

const QUESTION_TYPE_META: Record<
  string,
  { label: string; short: string; badgeClass: string }
> = {
  pg_tunggal: {
    label: 'PG Tunggal',
    short: 'PG Tunggal',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  multiple_choice: {
    label: 'PG Tunggal',
    short: 'PG Tunggal',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  pg_kompleks: {
    label: 'PG Kompleks',
    short: 'PG Kompleks',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  pg_kategori: {
    label: 'PG Kategori',
    short: 'PG Kategori',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  survei_karakter: {
    label: 'Survei Karakter',
    short: 'Survei Karakter',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
  },
  survei_lingkungan_belajar: {
    label: 'Survei Lingkungan Belajar',
    short: 'Survei Lingk.',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  true_false: {
    label: 'PG Kategori',
    short: 'Benar/Salah',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  short_answer: {
    label: 'Isian Singkat',
    short: 'Isian',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

const normalizeType = (t: QuestionType): SupportedQuestionFormat => {
  if (t === 'pg_kompleks') return 'pg_kompleks';
  if (t === 'pg_kategori' || t === 'true_false') return 'pg_kategori';
  if (t === 'survei_karakter') return 'survei_karakter';
  if (t === 'survei_lingkungan_belajar') return 'survei_lingkungan_belajar';
  return 'pg_tunggal';
};

const createEmptyQuestionForm = (
  type: SupportedQuestionFormat = 'pg_tunggal'
): DraftQuestionItem => ({
  tempId: generateUuid(),
  selected: true,
  type,
  prompt: '',
  score_weight:
    type === 'pg_tunggal' ||
    type === 'survei_karakter' ||
    type === 'survei_lingkungan_belajar'
      ? 1
      : 2,
  explanation: '',
  options: [
    { option_key: 'A', option_text: '', is_correct: type === 'pg_tunggal' },
    { option_key: 'B', option_text: '', is_correct: false },
    { option_key: 'C', option_text: '', is_correct: false },
    { option_key: 'D', option_text: '', is_correct: false },
  ],
  category_labels: ['Benar', 'Salah'],
  category_statements: [
    { id: generateUuid(), text: '', correct_category: 'Benar' },
    { id: generateUuid(), text: '', correct_category: 'Salah' },
  ],
  complex_scoring: 'partial',
});

export const SchoolBankSoalView: React.FC<SchoolBankSoalViewProps> = ({
  schoolId,
  initialViewMode = 'banks',
}) => {
  const { user } = useAuth();
  const school = tenantStore.getSchoolById(schoolId);

  const [viewMode, setViewMode] = useState<'banks' | 'exams'>(initialViewMode);

  useEffect(() => {
    setViewMode(initialViewMode);
    setSelectedBank(null);
  }, [initialViewMode]);
  const [banks, setBanks] = useState<QuestionBank[]>(() => tenantStore.getQuestionBanks(schoolId));
  const [subjects, setSubjects] = useState<Subject[]>(() => tenantStore.getSubjects(schoolId));
  const [exams, setExams] = useState<Exam[]>(() => tenantStore.getExams(schoolId));
  const [tokens, setTokens] = useState<ExamToken[]>(() => tenantStore.getTokens(schoolId));

  const [selectedBank, setSelectedBank] = useState<QuestionBank | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [questionSearch, setQuestionSearch] = useState('');
  const [questionTypeFilter, setQuestionTypeFilter] = useState<string>('all');

  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  // Bank Modal State
  const [showBankModal, setShowBankModal] = useState(false);
  const [editingBank, setEditingBank] = useState<QuestionBank | null>(null);
  const [bankTitle, setBankTitle] = useState('');
  const [bankSubjectId, setBankSubjectId] = useState('');
  const [newSubjectName, setNewSubjectName] = useState('');
  const [bankGrade, setBankGrade] = useState<number>(6);
  const [bankDesc, setBankDesc] = useState('');
  const [bankToDelete, setBankToDelete] = useState<QuestionBank | null>(null);

  // Question Editor Modal State (used both for saved questions & draft preview editing)
  const [editingSavedQuestion, setEditingSavedQuestion] = useState<Question | null>(null);
  const [editingDraftIndex, setEditingDraftIndex] = useState<number | null>(null);
  const [showQuestionEditor, setShowQuestionEditor] = useState(false);
  const [qForm, setQForm] = useState<DraftQuestionItem>(() => createEmptyQuestionForm());
  const [questionToDelete, setQuestionToDelete] = useState<Question | null>(null);

  // AI Generator Modal State
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiTopic, setAiTopic] = useState('');
  const [aiDifficulty, setAiDifficulty] = useState<'mudah' | 'sedang' | 'sulit' | 'campuran'>('campuran');
  const [aiPgTunggal, setAiPgTunggal] = useState(3);
  const [aiPgKompleks, setAiPgKompleks] = useState(1);
  const [aiPgKategori, setAiPgKategori] = useState(1);
  const [aiSurveiKarakter, setAiSurveiKarakter] = useState(0);
  const [aiSurveiLingkungan, setAiSurveiLingkungan] = useState(0);
  const [aiCategoryPreset, setAiCategoryPreset] = useState('Benar|Salah');
  const [aiExtraInstructions, setAiExtraInstructions] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiQuotaTick, setAiQuotaTick] = useState(0);

  const [aiHealth, setAiHealth] = useState<{
    loading: boolean;
    aiConfigured: boolean;
    geminiConfigured: boolean;
    geminiModel: string;
  }>({
    loading: true,
    aiConfigured: false,
    geminiConfigured: false,
    geminiModel: 'gemini-4-hydrogen',
  });

  const checkAiHealth = async () => {
    setAiHealth((prev) => ({ ...prev, loading: true }));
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
    } catch {
      setAiHealth((prev) => ({
        ...prev,
        loading: false,
        aiConfigured: false,
        geminiConfigured: false,
      }));
    }
  };

  useEffect(() => {
    checkAiHealth();
  }, []);

  const aiPolicy = tkaStore.getAiPolicy();
  const aiGenerateStatus = tkaStore.canSchoolUseAi(schoolId, 'generate');
  const aiImportStatus = tkaStore.canSchoolUseAi(schoolId, 'import');
  void aiQuotaTick;

  // PDF / Word Import Modal State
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

  // Draft Preview Modal (after AI Generate or PDF/Word Import)
  const [draftQuestions, setDraftQuestions] = useState<DraftQuestionItem[]>([]);
  const [draftEngineInfo, setDraftEngineInfo] = useState<string>('');
  const [showDraftPreviewModal, setShowDraftPreviewModal] = useState(false);

  // Exam / Schedule Modal State
  const [showExamModal, setShowExamModal] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [examTitle, setExamTitle] = useState('');
  const [examBankId, setExamBankId] = useState('');
  const [examDuration, setExamDuration] = useState(60);
  const [examPassingGrade, setExamPassingGrade] = useState(75);
  const [examStatus, setExamStatus] = useState<ExamStatus>('ongoing');
  const [examRandomQ, setExamRandomQ] = useState(true);
  const [examRandomOpt, setExamRandomOpt] = useState(true);
  const [examToDelete, setExamToDelete] = useState<Exam | null>(null);

  const refreshData = (keepBankId?: string) => {
    const updatedBanks = tenantStore.getQuestionBanks(schoolId);
    setBanks(updatedBanks);
    setSubjects(tenantStore.getSubjects(schoolId));
    setExams(tenantStore.getExams(schoolId));
    setTokens(tenantStore.getTokens(schoolId));
    const targetId = keepBankId ?? selectedBank?.id;
    if (targetId) {
      const found = updatedBanks.find((b) => b.id === targetId) || null;
      setSelectedBank(found);
      setQuestions(found ? tenantStore.getQuestions(found.id, schoolId) : []);
    }
  };

  const openBankDetail = (bank: QuestionBank) => {
    setSelectedBank(bank);
    setQuestions(tenantStore.getQuestions(bank.id, schoolId));
    setQuestionSearch('');
    setQuestionTypeFilter('all');
  };

  // ==================== BANK SOAL HANDLERS ====================
  const handleOpenCreateBank = () => {
    setEditingBank(null);
    setBankTitle('');
    setBankSubjectId(subjects[0]?.id || '__new__');
    setNewSubjectName('');
    setBankGrade(6);
    setBankDesc('');
    setShowBankModal(true);
  };

  const handleOpenEditBank = (bank: QuestionBank) => {
    setEditingBank(bank);
    setBankTitle(bank.title);
    setBankSubjectId(bank.subject_id);
    setNewSubjectName('');
    setBankGrade(bank.grade_level);
    setBankDesc(bank.description || '');
    setShowBankModal(true);
  };

  const handleSaveBank = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankTitle.trim()) return;

    let finalSubjectId = bankSubjectId;
    let finalSubjectName = subjects.find((s) => s.id === bankSubjectId)?.name || 'Mata Pelajaran';

    if (bankSubjectId === '__new__' || !finalSubjectId) {
      const subName = newSubjectName.trim() || 'Umum';
      const newSub: Subject = {
        id: generateUuid(),
        school_id: schoolId,
        code: subName.slice(0, 4).toUpperCase().replace(/[^A-Z0-9]/g, 'MP') + '-SD',
        name: subName,
        grade_level: bankGrade,
        created_at: new Date().toISOString(),
      };
      tenantStore.addSubject(newSub);
      finalSubjectId = newSub.id;
      finalSubjectName = newSub.name;
    }

    const now = new Date().toISOString();
    const bank: QuestionBank = editingBank
      ? {
          ...editingBank,
          title: bankTitle.trim(),
          subject_id: finalSubjectId,
          subject_name: finalSubjectName,
          grade_level: bankGrade,
          description: bankDesc.trim(),
          updated_at: now,
        }
      : {
          id: generateUuid(),
          school_id: schoolId,
          subject_id: finalSubjectId,
          subject_name: finalSubjectName,
          title: bankTitle.trim(),
          grade_level: bankGrade,
          description: bankDesc.trim(),
          created_by: user?.id || '',
          total_questions: 0,
          created_at: now,
          updated_at: now,
        };

    tenantStore.saveQuestionBank(bank);
    setShowBankModal(false);
    refreshData(bank.id);
    showToast(
      editingBank
        ? `Bank Soal "${bank.title}" berhasil diperbarui.`
        : `Bank Soal "${bank.title}" berhasil dibuat. Silakan tambah atau generate soal!`
    );
  };

  const handleConfirmDeleteBank = () => {
    if (!bankToDelete) return;
    const title = bankToDelete.title;
    const deletedId = bankToDelete.id;
    tenantStore.deleteQuestionBank(deletedId);
    setBankToDelete(null);
    if (selectedBank?.id === deletedId) {
      setSelectedBank(null);
      setQuestions([]);
    }
    refreshData();
    showToast(`Bank Soal "${title}" beserta seluruh butir soalnya telah dihapus.`);
  };

  // ==================== QUESTION EDITOR HANDLERS ====================
  const questionToForm = (q: Question): DraftQuestionItem => {
    const normType = normalizeType(q.type);
    const defaultOpts = [
      { option_key: 'A', option_text: '', is_correct: true },
      { option_key: 'B', option_text: '', is_correct: false },
      { option_key: 'C', option_text: '', is_correct: false },
      { option_key: 'D', option_text: '', is_correct: false },
    ];
    return {
      tempId: q.id,
      selected: true,
      type: normType,
      prompt: q.prompt,
      score_weight: q.score_weight || 1,
      explanation: q.explanation || '',
      options:
        q.options && q.options.length > 0
          ? q.options.map((o) => ({
              option_key: o.option_key,
              option_text: o.option_text,
              is_correct: Boolean(o.is_correct),
            }))
          : defaultOpts,
      category_labels:
        q.category_labels && q.category_labels.length >= 2
          ? [...q.category_labels]
          : ['Benar', 'Salah'],
      category_statements:
        q.category_statements && q.category_statements.length > 0
          ? q.category_statements.map((st) => ({ ...st }))
          : [
              { id: generateUuid(), text: '', correct_category: 'Benar' },
              { id: generateUuid(), text: '', correct_category: 'Salah' },
            ],
      complex_scoring: q.complex_scoring || 'partial',
    };
  };

  const handleOpenAddQuestion = () => {
    setEditingSavedQuestion(null);
    setEditingDraftIndex(null);
    setQForm(createEmptyQuestionForm('pg_tunggal'));
    setShowQuestionEditor(true);
  };

  const handleOpenEditSavedQuestion = (q: Question) => {
    setEditingSavedQuestion(q);
    setEditingDraftIndex(null);
    setQForm(questionToForm(q));
    setShowQuestionEditor(true);
  };

  const handleOpenEditDraftQuestion = (idx: number) => {
    setEditingSavedQuestion(null);
    setEditingDraftIndex(idx);
    setQForm({ ...draftQuestions[idx] });
    setShowQuestionEditor(true);
  };

  const handleSwitchQuestionType = (nextType: SupportedQuestionFormat) => {
    setQForm((prev) => {
      const updated = { ...prev, type: nextType };
      if (nextType === 'pg_tunggal') {
        const firstCorrect = updated.options.findIndex((o) => o.is_correct);
        const target = firstCorrect >= 0 ? firstCorrect : 0;
        updated.options = updated.options.map((o, i) => ({ ...o, is_correct: i === target }));
      } else if (nextType === 'pg_kompleks') {
        if (updated.options.filter((o) => o.is_correct).length === 0 && updated.options.length >= 2) {
          updated.options = updated.options.map((o, i) => ({ ...o, is_correct: i < 2 }));
        }
      } else if (nextType === 'survei_karakter' || nextType === 'survei_lingkungan_belajar') {
        if (updated.options.every((o) => !o.option_text.trim())) {
          updated.options = [
            { option_key: 'A', option_text: 'Sangat Setuju', is_correct: false },
            { option_key: 'B', option_text: 'Setuju', is_correct: false },
            { option_key: 'C', option_text: 'Tidak Setuju', is_correct: false },
            { option_key: 'D', option_text: 'Sangat Tidak Setuju', is_correct: false },
          ];
        }
      } else if (nextType === 'pg_kategori') {
        if (updated.category_labels.length < 2) {
          updated.category_labels = ['Benar', 'Salah'];
        }
        if (updated.category_statements.length === 0) {
          updated.category_statements = [
            { id: generateUuid(), text: '', correct_category: updated.category_labels[0] },
            { id: generateUuid(), text: '', correct_category: updated.category_labels[1] },
          ];
        }
      }
      return updated;
    });
  };

  const handleSaveQuestionForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qForm.prompt.trim()) {
      showToast('Teks pertanyaan wajib diisi.', 'error');
      return;
    }

    const isSurvey =
      qForm.type === 'survei_karakter' || qForm.type === 'survei_lingkungan_belajar';

    if (qForm.type !== 'pg_kategori') {
      const filled = qForm.options.filter((o) => o.option_text.trim().length > 0);
      if (filled.length < 2) {
        showToast('Minimal harus ada 2 pilihan jawaban yang diisi.', 'error');
        return;
      }
      if (!isSurvey && !filled.some((o) => o.is_correct)) {
        showToast('Pilih minimal 1 kunci jawaban benar.', 'error');
        return;
      }
    } else {
      const filledSt = qForm.category_statements.filter((s) => s.text.trim().length > 0);
      if (filledSt.length < 1) {
        showToast('Minimal harus ada 1 pernyataan untuk PG Kategori.', 'error');
        return;
      }
    }

    // If editing inside Draft Preview modal
    if (editingDraftIndex !== null) {
      const updatedDrafts = [...draftQuestions];
      updatedDrafts[editingDraftIndex] = { ...qForm };
      setDraftQuestions(updatedDrafts);
      setShowQuestionEditor(false);
      setEditingDraftIndex(null);
      showToast('Draf soal berhasil diperbarui.');
      return;
    }

    if (!selectedBank) return;

    const qId = editingSavedQuestion?.id || generateUuid();
    const now = new Date().toISOString();
    const existingList = tenantStore.getQuestions(selectedBank.id, schoolId);

    const mappedOptions: QuestionOption[] =
      qForm.type === 'pg_kategori'
        ? []
        : qForm.options
            .filter((o) => o.option_text.trim().length > 0)
            .map((o) => ({
              id: generateUuid(),
              question_id: qId,
              option_key: o.option_key,
              option_text: o.option_text.trim(),
              is_correct: Boolean(o.is_correct),
            }));

    const mappedStatements: CategoryStatement[] =
      qForm.type === 'pg_kategori'
        ? qForm.category_statements
            .filter((s) => s.text.trim().length > 0)
            .map((s) => ({
              id: s.id || generateUuid(),
              text: s.text.trim(),
              correct_category: s.correct_category || qForm.category_labels[0] || 'Benar',
            }))
        : [];

    const savedQuestion: Question = {
      id: qId,
      bank_id: selectedBank.id,
      school_id: schoolId,
      question_number: editingSavedQuestion?.question_number || existingList.length + 1,
      type: qForm.type,
      prompt: qForm.prompt.trim(),
      score_weight: Number(qForm.score_weight) || 1,
      explanation: qForm.explanation.trim(),
      options: mappedOptions,
      category_labels: qForm.type === 'pg_kategori' ? qForm.category_labels : undefined,
      category_statements: qForm.type === 'pg_kategori' ? mappedStatements : undefined,
      complex_scoring: qForm.type === 'pg_kompleks' ? qForm.complex_scoring : undefined,
      created_at: editingSavedQuestion?.created_at || now,
      updated_at: now,
    };

    tenantStore.saveQuestion(savedQuestion);
    setShowQuestionEditor(false);
    setEditingSavedQuestion(null);
    refreshData(selectedBank.id);
    showToast(
      editingSavedQuestion
        ? `Soal No. ${savedQuestion.question_number} & kunci jawaban berhasil diperbarui.`
        : `Soal No. ${savedQuestion.question_number} berhasil ditambahkan ke Bank Soal.`
    );
  };

  const handleConfirmDeleteQuestion = () => {
    if (!questionToDelete || !selectedBank) return;
    const num = questionToDelete.question_number;
    tenantStore.deleteQuestion(questionToDelete.id);
    setQuestionToDelete(null);
    refreshData(selectedBank.id);
    showToast(`Soal No. ${num} telah dihapus.`);
  };

  // ==================== AI GENERATOR HANDLERS ====================
  const mapAiResponseToDrafts = (rawList: any[]): DraftQuestionItem[] =>
    rawList.map((item) => ({
      tempId: generateUuid(),
      selected: true,
      type: item.type || 'pg_tunggal',
      prompt: item.prompt || '',
      score_weight: Number(item.score_weight) || 1,
      explanation: item.explanation || '',
      options: Array.isArray(item.options) ? item.options : [],
      category_labels:
        Array.isArray(item.category_labels) && item.category_labels.length >= 2
          ? item.category_labels
          : ['Benar', 'Salah'],
      category_statements: Array.isArray(item.category_statements)
        ? item.category_statements.map((st: any) => ({
            id: generateUuid(),
            text: st.text || '',
            correct_category: st.correct_category || 'Benar',
          }))
        : [],
      complex_scoring: item.complex_scoring || 'partial',
    }));

  const handleGenerateWithAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBank || !aiTopic.trim()) return;

    const accessCheck = tkaStore.canSchoolUseAi(schoolId, 'generate');
    if (!accessCheck.allowed) {
      setAiError(accessCheck.reason || 'Layanan AI tidak tersedia untuk sekolah Anda.');
      return;
    }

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
          subjectName: selectedBank.subject_name || 'Umum',
          gradeLevel: selectedBank.grade_level,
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
      const drafts = mapAiResponseToDrafts(data?.questions || []);
      if (drafts.length === 0) {
        throw new Error('AI tidak menghasilkan butir soal. Coba ubah topik atau instruksi.');
      }
      tkaStore.recordSchoolAiUsage(schoolId);
      setAiQuotaTick((n) => n + 1);
      setDraftEngineInfo(
        data?.providerUsed
          ? `${PROVIDER_DISPLAY_NAMES[data.providerUsed] || data.providerUsed}${
              data?.modelUsed ? ` (${data.modelUsed})` : ''
            }`
          : ''
      );
      setDraftQuestions(drafts);
      setShowAiModal(false);
      setShowDraftPreviewModal(true);
    } catch (err: any) {
      setAiError(err?.message || 'Terjadi kesalahan saat menghubungi layanan AI.');
    } finally {
      setAiLoading(false);
    }
  };

  // ==================== PDF / WORD IMPORT HANDLERS ====================
  const handleSelectDocumentFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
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

  const handleParseDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBank) return;

    const accessCheck = tkaStore.canSchoolUseAi(schoolId, 'import');
    if (!accessCheck.allowed) {
      setImportError(accessCheck.reason || 'Layanan ekstraksi dokumen AI tidak tersedia untuk sekolah Anda.');
      return;
    }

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
          subjectName: selectedBank.subject_name,
          gradeLevel: selectedBank.grade_level,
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
      const drafts = mapAiResponseToDrafts(data?.questions || []);
      if (drafts.length === 0) {
        throw new Error('Tidak ada butir soal yang terdeteksi dari dokumen tersebut.');
      }
      tkaStore.recordSchoolAiUsage(schoolId);
      setAiQuotaTick((n) => n + 1);
      setDraftEngineInfo(
        data?.providerUsed
          ? `${PROVIDER_DISPLAY_NAMES[data.providerUsed] || data.providerUsed}${
              data?.modelUsed ? ` (${data.modelUsed})` : ''
            }`
          : ''
      );
      setDraftQuestions(drafts);
      setShowImportModal(false);
      setShowDraftPreviewModal(true);
    } catch (err: any) {
      setImportError(err?.message || 'Gagal memproses dokumen.');
    } finally {
      setImportLoading(false);
    }
  };

  const handleSaveSelectedDrafts = () => {
    if (!selectedBank) return;
    const chosen = draftQuestions.filter((d) => d.selected && d.prompt.trim());
    if (chosen.length === 0) {
      showToast('Pilih minimal 1 soal dari draf untuk disimpan.', 'error');
      return;
    }

    const existingCount = tenantStore.getQuestions(selectedBank.id, schoolId).length;
    const now = new Date().toISOString();

    const converted: Question[] = chosen.map((d, idx) => {
      const qId = generateUuid();
      return {
        id: qId,
        bank_id: selectedBank.id,
        school_id: schoolId,
        question_number: existingCount + idx + 1,
        type: d.type,
        prompt: d.prompt.trim(),
        score_weight: d.score_weight || 1,
        explanation: d.explanation.trim(),
        options:
          d.type === 'pg_kategori'
            ? []
            : d.options.map((o) => ({
                id: generateUuid(),
                question_id: qId,
                option_key: o.option_key,
                option_text: o.option_text.trim(),
                is_correct: Boolean(o.is_correct),
              })),
        category_labels: d.type === 'pg_kategori' ? d.category_labels : undefined,
        category_statements:
          d.type === 'pg_kategori'
            ? d.category_statements.map((st) => ({
                id: st.id || generateUuid(),
                text: st.text.trim(),
                correct_category: st.correct_category,
              }))
            : undefined,
        complex_scoring: d.type === 'pg_kompleks' ? d.complex_scoring : undefined,
        created_at: now,
        updated_at: now,
      };
    });

    tenantStore.saveQuestionsBatch(selectedBank.id, converted);
    setShowDraftPreviewModal(false);
    setDraftQuestions([]);
    refreshData(selectedBank.id);
    showToast(`${converted.length} butir soal berhasil disimpan ke "${selectedBank.title}".`);
  };

  // ==================== EXAM & TOKEN PUBLISHING HANDLERS ====================
  const handleOpenCreateExam = (presetBank?: QuestionBank) => {
    const targetBank = presetBank || banks[0];
    setEditingExam(null);
    setExamTitle(targetBank ? `Ujian ${targetBank.title}` : '');
    setExamBankId(targetBank?.id || '');
    setExamDuration(60);
    setExamPassingGrade(75);
    setExamStatus('ongoing');
    setExamRandomQ(true);
    setExamRandomOpt(true);
    setShowExamModal(true);
  };

  const handleOpenEditExam = (ex: Exam) => {
    setEditingExam(ex);
    setExamTitle(ex.title);
    setExamBankId(ex.question_bank_id);
    setExamDuration(ex.duration_minutes);
    setExamPassingGrade(ex.passing_grade);
    setExamStatus(ex.status);
    setExamRandomQ(ex.randomize_questions);
    setExamRandomOpt(ex.randomize_options);
    setShowExamModal(true);
  };

  const handleSaveExam = (e: React.FormEvent) => {
    e.preventDefault();
    const targetBank = banks.find((b) => b.id === examBankId);
    if (!examTitle.trim() || !targetBank) {
      showToast('Pilih Bank Soal dan isi judul paket ujian.', 'error');
      return;
    }

    const exam: Exam = editingExam
      ? {
          ...editingExam,
          title: examTitle.trim(),
          question_bank_id: targetBank.id,
          subject_id: targetBank.subject_id,
          subject_name: targetBank.subject_name,
          grade_level: targetBank.grade_level,
          duration_minutes: Number(examDuration) || 60,
          passing_grade: Number(examPassingGrade) || 75,
          status: examStatus,
          randomize_questions: examRandomQ,
          randomize_options: examRandomOpt,
        }
      : {
          id: generateUuid(),
          school_id: schoolId,
          subject_id: targetBank.subject_id,
          subject_name: targetBank.subject_name,
          question_bank_id: targetBank.id,
          title: examTitle.trim(),
          grade_level: targetBank.grade_level,
          duration_minutes: Number(examDuration) || 60,
          passing_grade: Number(examPassingGrade) || 75,
          status: examStatus,
          randomize_questions: examRandomQ,
          randomize_options: examRandomOpt,
          created_by: user?.id || '',
          created_at: new Date().toISOString(),
        };

    tenantStore.saveExam(exam);

    setShowExamModal(false);
    setViewMode('exams');
    refreshData();
    showToast(
      editingExam
        ? `Paket ujian "${exam.title}" berhasil diperbarui.`
        : `Paket ujian "${exam.title}" berhasil diterbitkan!`
    );
  };

  const handleReleaseNewToken = (exam: Exam) => {
    // Nonaktifkan token lama untuk exam ini
    tokens
      .filter((t) => t.exam_id === exam.id && t.is_active)
      .forEach((t) => tenantStore.saveToken({ ...t, is_active: false }));

    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }

    tenantStore.saveToken({
      id: generateUuid(),
      school_id: schoolId,
      exam_id: exam.id,
      token_code: code,
      valid_until: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      created_by: user?.id || 'school_admin',
      is_active: true,
    });

    tenantStore.addAuditLog({
      school_id: schoolId,
      user_id: user?.id || 'school_admin',
      user_role: 'school_admin',
      user_email: user?.email || '',
      action: 'GENERATE_TOKEN',
      entity_type: 'EXAM_TOKEN',
      entity_id: exam.id,
      details: { token_code: code, exam_title: exam.title },
    });

    refreshData();
    showToast(`Token baru "${code}" untuk ujian "${exam.title}" berhasil dirilis dan tampil di Proktor/Pengawas.`);
  };

  const handleConfirmDeleteExam = () => {
    if (!examToDelete) return;
    const title = examToDelete.title;
    tenantStore.deleteExam(examToDelete.id);
    setExamToDelete(null);
    refreshData();
    showToast(`Paket ujian "${title}" telah dihapus.`);
  };

  // Filtered questions inside selected Bank
  const filteredQuestions = questions.filter((q) => {
    const norm = normalizeType(q.type);
    const matchType = questionTypeFilter === 'all' || norm === questionTypeFilter;
    const matchSearch =
      !questionSearch.trim() ||
      q.prompt.toLowerCase().includes(questionSearch.toLowerCase()) ||
      String(q.question_number).includes(questionSearch.trim());
    return matchType && matchSearch;
  });

  const countByType = (list: Question[]) => ({
    tunggal: list.filter((q) => normalizeType(q.type) === 'pg_tunggal').length,
    kompleks: list.filter((q) => normalizeType(q.type) === 'pg_kompleks').length,
    kategori: list.filter((q) => normalizeType(q.type) === 'pg_kategori').length,
    surveiKarakter: list.filter((q) => normalizeType(q.type) === 'survei_karakter').length,
    surveiLingkungan: list.filter((q) => normalizeType(q.type) === 'survei_lingkungan_belajar').length,
  });

  return (
    <div className="space-y-5">
      {toast && (
        <div
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between shadow-xs ${
            toast.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            ) : (
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
          <button onClick={() => setToast(null)} className="text-slate-400 hover:text-slate-600">
            ✕
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white rounded-2xl p-5 shadow-sm border border-blue-800/40">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-400" />
              <span>
                {viewMode === 'exams' ? 'Data Ujian Sekolah' : 'Bank Soal Sekolah'} • {school?.name || 'Sekolah'}
              </span>
            </h1>
            <p className="text-xs text-blue-200 mt-1 max-w-2xl">
              {viewMode === 'exams'
                ? 'Kelola paket ujian, durasi, KKM, acak soal/opsi, serta terbitkan token ujian untuk peserta didik.'
                : 'Buat soal otomatis dengan AI, unggah naskah soal PDF / Word (.docx), dan kelola PG Tunggal, PG Kompleks, PG Kategori, Survei Karakter, & Survei Lingkungan Belajar.'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                setSelectedBank(null);
                setViewMode('exams');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                viewMode === 'exams'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              Data Ujian ({exams.length})
            </button>
            <button
              onClick={() => {
                setSelectedBank(null);
                setViewMode('banks');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                viewMode === 'banks'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              Bank Soal ({banks.length})
            </button>
          </div>
        </div>
      </div>

      {/* VIEW 1A: LIST BANK SOAL */}
      {viewMode === 'banks' && !selectedBank && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-blue-600" />
                Daftar Paket Bank Soal Sekolah
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pilih paket bank soal untuk mengelola butir soal, generate soal AI, atau upload PDF/Word.
              </p>
            </div>
            <button
              onClick={handleOpenCreateBank}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Buat Bank Soal Baru</span>
            </button>
          </div>

          {banks.length === 0 ? (
            <div className="p-10 text-center border-2 border-dashed border-slate-200 rounded-2xl space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800">Belum Ada Bank Soal Terdaftar</h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                  Mulai dengan membuat paket Bank Soal pertama Anda, lalu isi soal menggunakan Generator AI, upload PDF/Word (.docx), atau input manual.
                </p>
              </div>
              <button
                onClick={handleOpenCreateBank}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Buat Bank Soal Pertama</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {banks.map((b) => {
                const bankQuestions = tenantStore.getQuestions(b.id, schoolId);
                const counts = countByType(bankQuestions);
                return (
                  <div
                    key={b.id}
                    className="p-5 rounded-2xl border border-slate-200 hover:border-blue-300 bg-slate-50/40 hover:bg-white transition flex flex-col justify-between gap-4 shadow-2xs"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">
                              {b.subject_name || 'Mata Pelajaran'}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-slate-200/80 text-slate-700 text-[10px] font-bold">
                              Kelas {b.grade_level} SD
                            </span>
                          </div>
                          <h3 className="text-sm font-bold text-slate-900 mt-1.5">{b.title}</h3>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => handleOpenEditBank(b)}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                            title="Edit Info Bank Soal"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setBankToDelete(b)}
                            className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                            title="Hapus Bank Soal"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {b.description && (
                        <p className="text-xs text-slate-500 line-clamp-2">{b.description}</p>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[10px] font-semibold">
                        <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white">
                          Total: {bankQuestions.length} Soal
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200">
                          PG Tunggal: {counts.tunggal}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200">
                          PG Kompleks: {counts.kompleks}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                          PG Kategori: {counts.kategori}
                        </span>
                        {counts.surveiKarakter > 0 && (
                          <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 border border-teal-200">
                            Survei Karakter: {counts.surveiKarakter}
                          </span>
                        )}
                        {counts.surveiLingkungan > 0 && (
                          <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 border border-sky-200">
                            Survei Lingk.: {counts.surveiLingkungan}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-200/70">
                      <button
                        onClick={() => openBankDetail(b)}
                        className="flex-1 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Kelola Soal &amp; Kunci</span>
                      </button>
                      <button
                        onClick={() => handleOpenCreateExam(b)}
                        disabled={bankQuestions.length === 0}
                        className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
                        title={
                          bankQuestions.length === 0
                            ? 'Isi minimal 1 soal terlebih dahulu sebelum menerbitkan ujian'
                            : 'Terbitkan jadwal & token ujian dari bank soal ini'
                        }
                      >
                        <PlayCircle className="w-3.5 h-3.5" />
                        <span>Jadikan Ujian</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 1B: DETAIL BANK SOAL (AI GENERATOR, PDF/WORD UPLOAD, QUESTION EDITOR) */}
      {viewMode === 'banks' && selectedBank && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex items-start gap-3">
                <button
                  onClick={() => setSelectedBank(null)}
                  className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition shrink-0"
                  title="Kembali ke Daftar Bank Soal"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">
                      {selectedBank.subject_name || 'Mata Pelajaran'}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                      Kelas {selectedBank.grade_level} SD
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-slate-900 mt-1">{selectedBank.title}</h2>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => {
                    setAiError(null);
                    setShowAiModal(true);
                  }}
                  className="px-3.5 py-2 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Buat Soal dengan AI</span>
                </button>

                <button
                  onClick={() => {
                    setImportError(null);
                    setImportFileName('');
                    setImportFileType(null);
                    setImportBase64('');
                    setImportText('');
                    setShowImportModal(true);
                  }}
                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload PDF / Word</span>
                </button>

                <button
                  onClick={handleOpenAddQuestion}
                  className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Manual</span>
                </button>
              </div>
            </div>

            {/* Live AI Connection Banner */}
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
                    ? 'Memeriksa status layanan Gemini AI server...'
                    : aiHealth.geminiConfigured
                    ? `Google Gemini (${aiHealth.geminiModel}) terhubung & siap digunakan untuk membuat soal AI.`
                    : aiHealth.aiConfigured
                    ? 'Layanan AI cadangan server aktif (GEMINI_API_KEY belum terdeteksi).'
                    : 'GEMINI_API_KEY belum terhubung di server. Tambahkan GEMINI_API_KEY di panel Settings > Secrets AI Studio lalu muat ulang aplikasi.'}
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

            {/* Filter & Summary Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                {(() => {
                  const counts = countByType(questions);
                  return (
                    <>
                      <button
                        onClick={() => setQuestionTypeFilter('all')}
                        className={`px-2.5 py-1 rounded-lg border transition ${
                          questionTypeFilter === 'all'
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        Semua ({questions.length})
                      </button>
                      <button
                        onClick={() => setQuestionTypeFilter('pg_tunggal')}
                        className={`px-2.5 py-1 rounded-lg border transition ${
                          questionTypeFilter === 'pg_tunggal'
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-blue-50 text-blue-700 border-blue-200'
                        }`}
                      >
                        PG Tunggal ({counts.tunggal})
                      </button>
                      <button
                        onClick={() => setQuestionTypeFilter('pg_kompleks')}
                        className={`px-2.5 py-1 rounded-lg border transition ${
                          questionTypeFilter === 'pg_kompleks'
                            ? 'bg-purple-600 text-white border-purple-600'
                            : 'bg-purple-50 text-purple-700 border-purple-200'
                        }`}
                      >
                        PG Kompleks ({counts.kompleks})
                      </button>
                      <button
                        onClick={() => setQuestionTypeFilter('pg_kategori')}
                        className={`px-2.5 py-1 rounded-lg border transition ${
                          questionTypeFilter === 'pg_kategori'
                            ? 'bg-amber-600 text-white border-amber-600'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        PG Kategori ({counts.kategori})
                      </button>
                      <button
                        onClick={() => setQuestionTypeFilter('survei_karakter')}
                        className={`px-2.5 py-1 rounded-lg border transition ${
                          questionTypeFilter === 'survei_karakter'
                            ? 'bg-teal-600 text-white border-teal-600'
                            : 'bg-teal-50 text-teal-700 border-teal-200'
                        }`}
                      >
                        Survei Karakter ({counts.surveiKarakter})
                      </button>
                      <button
                        onClick={() => setQuestionTypeFilter('survei_lingkungan_belajar')}
                        className={`px-2.5 py-1 rounded-lg border transition ${
                          questionTypeFilter === 'survei_lingkungan_belajar'
                            ? 'bg-sky-600 text-white border-sky-600'
                            : 'bg-sky-50 text-sky-700 border-sky-200'
                        }`}
                      >
                        Survei Lingk. Belajar ({counts.surveiLingkungan})
                      </button>
                    </>
                  );
                })()}
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Cari teks soal atau nomor..."
                  value={questionSearch}
                  onChange={(e) => setQuestionSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500 w-full sm:w-64"
                />
              </div>
            </div>

            {/* Question List */}
            {filteredQuestions.length === 0 ? (
              <div className="p-10 text-center border-2 border-dashed border-slate-200 rounded-2xl text-xs text-slate-500 space-y-2">
                <p className="font-semibold text-slate-700">
                  {questions.length === 0
                    ? 'Bank soal ini masih kosong.'
                    : 'Tidak ada soal yang cocok dengan filter pencarian.'}
                </p>
                {questions.length === 0 && (
                  <p>
                    Gunakan tombol <strong>Buat Soal dengan AI</strong>, <strong>Upload PDF / Word</strong>, atau{' '}
                    <strong>Tambah Manual</strong> di kanan atas untuk mulai mengisi soal.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredQuestions.map((q) => {
                  const norm = normalizeType(q.type);
                  const meta = QUESTION_TYPE_META[norm];
                  return (
                    <div
                      key={q.id}
                      className="p-4 rounded-xl border border-slate-200 bg-white hover:border-blue-200 transition space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="w-7 h-7 rounded-lg bg-slate-900 text-white text-xs font-bold flex items-center justify-center">
                            {q.question_number}
                          </span>
                          <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${meta.badgeClass}`}>
                            {meta.label}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold">
                            Bobot: {q.score_weight}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => handleOpenEditSavedQuestion(q)}
                            className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-[11px] font-bold flex items-center gap-1 transition"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Edit Soal &amp; Kunci</span>
                          </button>
                          <button
                            onClick={() => setQuestionToDelete(q)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition"
                            title="Hapus Soal"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="text-xs sm:text-sm text-slate-800 whitespace-pre-line leading-relaxed font-medium">
                        {q.prompt}
                      </p>

                      {/* Options / Category Table Preview with Answer Keys */}
                      {norm === 'pg_kategori' ? (
                        <div className="overflow-x-auto border border-slate-200 rounded-lg">
                          <table className="w-full text-xs text-left">
                            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                              <tr>
                                <th className="py-2 px-3">Pernyataan</th>
                                <th className="py-2 px-3 text-right w-40">Kunci Jawaban</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {(q.category_statements || []).map((st) => (
                                <tr key={st.id}>
                                  <td className="py-2 px-3 text-slate-700">{st.text}</td>
                                  <td className="py-2 px-3 text-right">
                                    <span className="inline-block px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                                      {st.correct_category}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          {(q.options || []).map((opt) => (
                            <div
                              key={opt.id}
                              className={`px-3 py-2 rounded-lg border flex items-start gap-2 ${
                                opt.is_correct
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold'
                                  : 'bg-slate-50/70 border-slate-200 text-slate-700'
                              }`}
                            >
                              <span
                                className={`font-mono font-bold px-1.5 py-0.2 rounded text-[11px] shrink-0 ${
                                  opt.is_correct
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-200 text-slate-700'
                                }`}
                              >
                                {opt.option_key}
                              </span>
                              <span className="flex-1">{opt.option_text}</span>
                              {opt.is_correct && (
                                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {q.explanation && (
                        <div className="text-[11px] text-slate-600 bg-slate-50 px-3 py-2 rounded-lg border border-slate-200">
                          <strong className="text-slate-800">Pembahasan:</strong> {q.explanation}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 2: PAKET & JADWAL UJIAN */}
      {viewMode === 'exams' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-blue-600" />
                Paket Ujian &amp; Token Sesi Sekolah
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Hubungkan Bank Soal ke jadwal ujian aktif agar siswa bisa login dengan token dan Pengawas memantau progresnya.
              </p>
            </div>
            <button
              onClick={() => handleOpenCreateExam()}
              disabled={banks.length === 0}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Terbitkan Paket Ujian</span>
            </button>
          </div>

          {exams.length === 0 ? (
            <div className="p-10 text-center border-2 border-dashed border-slate-200 rounded-2xl text-xs text-slate-500">
              Belum ada paket ujian yang diterbitkan. Buat Bank Soal beserta soalnya terlebih dahulu, lalu klik <strong>Terbitkan Paket Ujian</strong>.
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold text-[10px] border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Judul Ujian &amp; Bank Soal</th>
                    <th className="py-2.5 px-3">Kelas</th>
                    <th className="py-2.5 px-3">Durasi / KKM</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Token Sesi Aktif</th>
                    <th className="py-2.5 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {exams.map((ex) => {
                    const bank = banks.find((b) => b.id === ex.question_bank_id);
                    const qCount = tenantStore.getQuestions(ex.question_bank_id, schoolId).length;
                    const activeToken = tokens.find((t) => t.exam_id === ex.id && t.is_active);
                    const centralRule = tkaStore.getExamRuleByExamId(ex.id);
                    return (
                      <tr key={ex.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-slate-900">{ex.title}</span>
                            {centralRule && (
                              <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                                Paket Pusat
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Bank: {bank?.title || '-'} ({qCount} soal)
                            {centralRule && (
                              <span className="ml-1.5 text-indigo-600">
                                • {centralRule.show_result_to_student ? 'Nilai tampil setelah selesai' : 'Hanya status selesai'}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3">Kelas {ex.grade_level}</td>
                        <td className="py-3 px-3 font-mono">
                          {ex.duration_minutes}m / KKM {ex.passing_grade}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              ex.status === 'ongoing'
                                ? 'bg-emerald-100 text-emerald-800'
                                : ex.status === 'scheduled'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {ex.status}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                              {activeToken?.token_code || 'BELUM ADA'}
                            </span>
                            <button
                              onClick={() => handleReleaseNewToken(ex)}
                              className="text-[11px] font-semibold text-blue-600 hover:underline flex items-center gap-0.5"
                              title="Buat / Perbarui Token 6 Digit"
                            >
                              <KeyRound className="w-3 h-3" />
                              <span>Rilis Token</span>
                            </button>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleOpenEditExam(ex)}
                              className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg"
                              title="Edit Paket Ujian"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setExamToDelete(ex)}
                              className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                              title="Hapus Paket Ujian"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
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
      )}

      {/* ==================== MODAL: BUAT / EDIT BANK SOAL ==================== */}
      {showBankModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingBank ? 'Edit Paket Bank Soal' : 'Buat Paket Bank Soal Baru'}
              </h3>
              <button onClick={() => setShowBankModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveBank} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Judul Paket Bank Soal *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Sumatif Akhir Semester IPA Kelas 6"
                  value={bankTitle}
                  onChange={(e) => setBankTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mata Pelajaran</label>
                  <select
                    value={bankSubjectId}
                    onChange={(e) => setBankSubjectId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    {subjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.name}
                      </option>
                    ))}
                    <option value="__new__">+ Tambah Mapel Baru</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tingkat Kelas</label>
                  <select
                    value={bankGrade}
                    onChange={(e) => setBankGrade(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    {[1, 2, 3, 4, 5, 6].map((g) => (
                      <option key={g} value={g}>
                        Kelas {g} SD
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {bankSubjectId === '__new__' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nama Mata Pelajaran Baru *</label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: IPAS / Bahasa Indonesia / Matematika"
                    value={newSubjectName}
                    onChange={(e) => setNewSubjectName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Keterangan / Deskripsi (Opsional)</label>
                <textarea
                  rows={2}
                  placeholder="Kisi-kisi singkat atau catatan semester..."
                  value={bankDesc}
                  onChange={(e) => setBankDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBankModal(false)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold"
                >
                  Simpan Bank Soal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: BUAT SOAL DENGAN AI ==================== */}
      {showAiModal && selectedBank && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Buat Soal Otomatis dengan AI</h3>
                  <p className="text-[11px] text-slate-500">
                    {selectedBank.subject_name} • Kelas {selectedBank.grade_level} SD
                  </p>
                </div>
              </div>
              <button onClick={() => setShowAiModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-[11px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-600">
              <span>
                Mesin Pusat: <strong className="text-slate-900">{PROVIDER_DISPLAY_NAMES[aiPolicy.preferredProvider] || 'Otomatis'}</strong>
              </span>
              <span className="font-mono font-bold tabular-nums text-slate-900">
                {aiGenerateStatus.limit === 0
                  ? `Terpakai ${aiGenerateStatus.usedToday}x (Tanpa Batas)`
                  : `Kuota: ${aiGenerateStatus.usedToday} / ${aiGenerateStatus.limit} hari ini`}
              </span>
            </div>

            {!aiHealth.loading && !aiHealth.aiConfigured && (
              <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                <span>
                  Server belum mendeteksi <code className="font-mono font-bold">GEMINI_API_KEY</code>. Pastikan kunci sudah disimpan di <strong>Settings &gt; Secrets</strong> AI Studio.
                </span>
              </div>
            )}

            {!aiGenerateStatus.allowed && (
              <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{aiGenerateStatus.reason}</span>
              </div>
            )}

            {aiError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{aiError}</span>
              </div>
            )}

            <form onSubmit={handleGenerateWithAi} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Topik / Materi / Kompetensi Dasar *
                </label>
                <textarea
                  rows={2}
                  required
                  placeholder="Contoh: Perubahan wujud benda, siklus air, dan sifat cahaya untuk kelas 5/6 SD"
                  value={aiTopic}
                  onChange={(e) => setAiTopic(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tingkat Kesulitan</label>
                  <select
                    value={aiDifficulty}
                    onChange={(e) => setAiDifficulty(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    <option value="campuran">Campuran (LOTS + HOTS)</option>
                    <option value="mudah">Mudah (Pemahaman Dasar)</option>
                    <option value="sedang">Sedang (Aplikasi)</option>
                    <option value="sulit">Sulit / HOTS (Penalaran)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Label PG Kategori
                  </label>
                  <select
                    value={aiCategoryPreset}
                    onChange={(e) => setAiCategoryPreset(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    <option value="Benar|Salah">Benar / Salah</option>
                    <option value="Sesuai|Tidak Sesuai">Sesuai / Tidak Sesuai</option>
                    <option value="Ya|Tidak">Ya / Tidak</option>
                    <option value="Setuju|Tidak Setuju">Setuju / Tidak Setuju</option>
                  </select>
                </div>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div className="font-bold text-slate-700 text-[11px] uppercase tracking-wider">
                  Komposisi Tipe Soal &amp; Survei ANBK
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-blue-700 mb-1">PG Tunggal</label>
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
                    <label className="block text-[11px] font-semibold text-purple-700 mb-1">PG Kompleks</label>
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
                    <label className="block text-[11px] font-semibold text-amber-700 mb-1">PG Kategori</label>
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
                    <label className="block text-[11px] font-semibold text-teal-700 mb-1">Survei Karakter</label>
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
                    <label className="block text-[11px] font-semibold text-sky-700 mb-1">Survei Lingk. Belajar</label>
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

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Instruksi Tambahan (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Sertakan stimulus cerita pendek untuk soal literasi"
                  value={aiExtraInstructions}
                  onChange={(e) => setAiExtraInstructions(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAiModal(false)}
                  disabled={aiLoading}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={aiLoading || !aiGenerateStatus.allowed}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg font-bold flex items-center gap-1.5"
                >
                  {aiLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyusun Soal AI...</span>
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

      {/* ==================== MODAL: UPLOAD PDF / WORD (.DOCX) ==================== */}
      {showImportModal && selectedBank && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Upload className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Import Soal dari PDF / Word (.docx)</h3>
                  <p className="text-[11px] text-slate-500">
                    AI otomatis mengenali butir soal, opsi, tabel PG Kategori, dan kunci jawaban.
                  </p>
                </div>
              </div>
              <button onClick={() => setShowImportModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-[11px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-600">
              <span>
                Mesin Pusat: <strong className="text-slate-900">{PROVIDER_DISPLAY_NAMES[aiPolicy.preferredProvider] || 'Otomatis'}</strong>
              </span>
              <span className="font-mono font-bold tabular-nums text-slate-900">
                {aiImportStatus.limit === 0
                  ? `Terpakai ${aiImportStatus.usedToday}x (Tanpa Batas)`
                  : `Kuota: ${aiImportStatus.usedToday} / ${aiImportStatus.limit} hari ini`}
              </span>
            </div>

            {!aiHealth.loading && !aiHealth.aiConfigured && (
              <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                <span>
                  Server belum mendeteksi <code className="font-mono font-bold">GEMINI_API_KEY</code>. Pastikan kunci sudah disimpan di <strong>Settings &gt; Secrets</strong> AI Studio.
                </span>
              </div>
            )}

            {!aiImportStatus.allowed && (
              <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{aiImportStatus.reason}</span>
              </div>
            )}

            {importError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{importError}</span>
              </div>
            )}

            <form onSubmit={handleParseDocument} className="space-y-3 text-xs">
              <label className="block border-2 border-dashed border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50 rounded-xl p-5 text-center cursor-pointer transition">
                <Upload className="w-6 h-6 text-emerald-600 mx-auto mb-1.5" />
                <div className="font-bold text-slate-800">
                  {importPdfReading
                    ? 'Membaca lapisan teks PDF...'
                    : importFileName
                    ? `File dipilih: ${importFileName}`
                    : 'Klik untuk pilih file PDF (.pdf) atau Word (.docx)'}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Maksimal 15 MB • Mendukung soal PG Tunggal, PG Kompleks, &amp; tabel PG Kategori
                </div>
                <input
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={handleSelectDocumentFile}
                  className="hidden"
                />
              </label>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {importFileType === 'pdf'
                    ? importText
                      ? 'Pratinjau Teks Terbaca dari PDF (Siap untuk Semua Mesin AI)'
                      : 'PDF terlampir (mode scan/gambar — diproses lewat Gemini)'
                    : 'Pratinjau Teks Word / Tempel Naskah Soal Langsung (Opsional)'}
                </label>
                <textarea
                  rows={5}
                  placeholder={
                    importFileType === 'pdf'
                      ? 'File PDF terlampir. Jika PDF berupa scan gambar tanpa teks, sistem akan menggunakan Gemini (atau tempel teks di sini)...'
                      : 'Teks dari Word (.docx) atau PDF akan muncul di sini, atau Anda bisa menempel langsung teks soal...'
                  }
                  value={importText}
                  onChange={(e) => {
                    setImportText(e.target.value);
                    if (!importFileType) setImportFileType('text');
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-[11px]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Label Default PG Kategori</label>
                  <select
                    value={importCategoryPreset}
                    onChange={(e) => setImportCategoryPreset(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    <option value="Benar|Salah">Benar / Salah</option>
                    <option value="Sesuai|Tidak Sesuai">Sesuai / Tidak Sesuai</option>
                    <option value="Ya|Tidak">Ya / Tidak</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Catatan Ekstraksi (Opsional)</label>
                  <input
                    type="text"
                    placeholder="Contoh: Kunci ada di halaman terakhir"
                    value={importNotes}
                    onChange={(e) => setImportNotes(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  disabled={importLoading}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={importLoading || !aiImportStatus.allowed || (!importBase64 && !importText.trim())}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg font-bold flex items-center gap-1.5"
                >
                  {importLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Mengekstrak Soal...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Ekstrak &amp; Pratinjau Soal</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: PRATINJAU DRAF HASIL AI / IMPORT ==================== */}
      {showDraftPreviewModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full p-6 space-y-4 shadow-2xl max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 shrink-0">
              <div>
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <CheckSquare className="w-4 h-4 text-blue-600" />
                  Pratinjau &amp; Verifikasi Draf Soal ({draftQuestions.filter((d) => d.selected).length}/
                  {draftQuestions.length} dipilih)
                </h3>
                <p className="text-[11px] text-slate-500">
                  {draftEngineInfo ? `Diproses oleh ${draftEngineInfo} · ` : ''}
                  Periksa atau klik <strong>Edit Soal &amp; Kunci</strong> pada tiap butir sebelum menyimpan ke Bank Soal.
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
                const meta = QUESTION_TYPE_META[d.type];
                return (
                  <div
                    key={d.tempId}
                    className={`p-4 rounded-xl border space-y-2.5 text-xs ${
                      d.selected ? 'bg-white border-slate-200' : 'bg-slate-50 border-slate-200 opacity-60'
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
                        <span className={`px-2 py-0.5 rounded border text-[10px] ${meta.badgeClass}`}>
                          {meta.label}
                        </span>
                      </label>

                      <button
                        type="button"
                        onClick={() => handleOpenEditDraftQuestion(idx)}
                        className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg font-bold flex items-center gap-1"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit Soal &amp; Kunci</span>
                      </button>
                    </div>

                    <p className="text-slate-800 font-medium whitespace-pre-line">{d.prompt}</p>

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
                            key={opt.option_key}
                            className={`px-2.5 py-1.5 rounded border flex items-center gap-2 ${
                              opt.is_correct
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-semibold'
                                : 'bg-slate-50 border-slate-200 text-slate-700'
                            }`}
                          >
                            <span className="font-mono font-bold">{opt.option_key}.</span>
                            <span className="flex-1">{opt.option_text}</span>
                            {opt.is_correct && <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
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
                onClick={handleSaveSelectedDrafts}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs"
              >
                Simpan {draftQuestions.filter((d) => d.selected).length} Soal ke Bank Soal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: EDITOR SOAL & KUNCI JAWABAN ==================== */}
      {showQuestionEditor && (
        <div className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingSavedQuestion
                  ? `Edit Soal No. ${editingSavedQuestion.question_number} & Kunci Jawaban`
                  : editingDraftIndex !== null
                  ? `Edit Draf Soal #${editingDraftIndex + 1}`
                  : 'Tambah Butir Soal Baru'}
              </h3>
              <button
                onClick={() => {
                  setShowQuestionEditor(false);
                  setEditingSavedQuestion(null);
                  setEditingDraftIndex(null);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveQuestionForm} className="space-y-4 text-xs">
              {/* Tipe Soal Switcher */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleSwitchQuestionType('pg_tunggal')}
                  className={`p-2.5 rounded-xl border text-left transition flex items-center gap-2 ${
                    qForm.type === 'pg_tunggal'
                      ? 'bg-blue-50 border-blue-500 text-blue-900 font-bold'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <CircleDot className="w-4 h-4 text-blue-600 shrink-0" />
                  <div>
                    <div className="text-xs">PG Tunggal</div>
                    <div className="text-[10px] font-normal text-slate-500">1 jawaban benar</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleSwitchQuestionType('pg_kompleks')}
                  className={`p-2.5 rounded-xl border text-left transition flex items-center gap-2 ${
                    qForm.type === 'pg_kompleks'
                      ? 'bg-purple-50 border-purple-500 text-purple-900 font-bold'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <ListChecks className="w-4 h-4 text-purple-600 shrink-0" />
                  <div>
                    <div className="text-xs">PG Kompleks</div>
                    <div className="text-[10px] font-normal text-slate-500">&gt;1 jawaban benar</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleSwitchQuestionType('pg_kategori')}
                  className={`p-2.5 rounded-xl border text-left transition flex items-center gap-2 ${
                    qForm.type === 'pg_kategori'
                      ? 'bg-amber-50 border-amber-500 text-amber-900 font-bold'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Table2 className="w-4 h-4 text-amber-600 shrink-0" />
                  <div>
                    <div className="text-xs">PG Kategori</div>
                    <div className="text-[10px] font-normal text-slate-500">Tabel pernyataan</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleSwitchQuestionType('survei_karakter')}
                  className={`p-2.5 rounded-xl border text-left transition flex items-center gap-2 ${
                    qForm.type === 'survei_karakter'
                      ? 'bg-teal-50 border-teal-500 text-teal-900 font-bold'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <HeartHandshake className="w-4 h-4 text-teal-600 shrink-0" />
                  <div>
                    <div className="text-xs">Survei Karakter</div>
                    <div className="text-[10px] font-normal text-slate-500">Sikap &amp; P5 (ANBK)</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleSwitchQuestionType('survei_lingkungan_belajar')}
                  className={`p-2.5 rounded-xl border text-left transition flex items-center gap-2 sm:col-span-2 ${
                    qForm.type === 'survei_lingkungan_belajar'
                      ? 'bg-sky-50 border-sky-500 text-sky-900 font-bold'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <SchoolIcon className="w-4 h-4 text-sky-600 shrink-0" />
                  <div>
                    <div className="text-xs">Survei Lingkungan Belajar</div>
                    <div className="text-[10px] font-normal text-slate-500">Iklim kelas &amp; sekolah (Sulingjar)</div>
                  </div>
                </button>
              </div>

              {/* Pertanyaan + Bobot */}
              <div className="space-y-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Pertanyaan / Wacana Stimulus *
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Tulis teks soal di sini..."
                    value={qForm.prompt}
                    onChange={(e) => setQForm({ ...qForm, prompt: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Bobot Nilai Soal</label>
                    <input
                      type="number"
                      min={0.5}
                      step={0.5}
                      value={qForm.score_weight}
                      onChange={(e) => setQForm({ ...qForm, score_weight: Number(e.target.value) || 1 })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  {qForm.type === 'pg_kompleks' && (
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Aturan Skor PG Kompleks</label>
                      <select
                        value={qForm.complex_scoring}
                        onChange={(e) =>
                          setQForm({ ...qForm, complex_scoring: e.target.value as 'all_or_nothing' | 'partial' })
                        }
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                      >
                        <option value="partial">Skor Parsial (Proporsional)</option>
                        <option value="all_or_nothing">Ketat (Wajib Benar Semua)</option>
                      </select>
                    </div>
                  )}
                </div>
              </div>

              {/* Pilihan Jawaban / Skala Survei */}
              {qForm.type !== 'pg_kategori' && (
                <div className="space-y-2 p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-800">
                      {qForm.type === 'pg_tunggal'
                        ? 'Pilihan Jawaban & Kunci (Klik 1 Kunci Benar)'
                        : qForm.type === 'pg_kompleks'
                        ? 'Pilihan Jawaban & Kunci (Centang Semua Kunci Benar)'
                        : 'Opsi Skala Survei (Indikator positif opsional)'}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {(qForm.type === 'survei_karakter' ||
                        qForm.type === 'survei_lingkungan_belajar') && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setQForm((prev) => ({
                                ...prev,
                                options: [
                                  { option_key: 'A', option_text: 'Sangat Setuju', is_correct: false },
                                  { option_key: 'B', option_text: 'Setuju', is_correct: false },
                                  { option_key: 'C', option_text: 'Tidak Setuju', is_correct: false },
                                  { option_key: 'D', option_text: 'Sangat Tidak Setuju', is_correct: false },
                                ],
                              }))
                            }
                            className="px-2 py-0.5 bg-white border border-slate-300 hover:bg-slate-100 rounded text-[10px] font-semibold"
                          >
                            Skala Sikap
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setQForm((prev) => ({
                                ...prev,
                                options: [
                                  { option_key: 'A', option_text: 'Selalu', is_correct: false },
                                  { option_key: 'B', option_text: 'Sering', is_correct: false },
                                  { option_key: 'C', option_text: 'Jarang', is_correct: false },
                                  { option_key: 'D', option_text: 'Tidak Pernah', is_correct: false },
                                ],
                              }))
                            }
                            className="px-2 py-0.5 bg-white border border-slate-300 hover:bg-slate-100 rounded text-[10px] font-semibold"
                          >
                            Skala Frekuensi
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setQForm((prev) => ({
                                ...prev,
                                options: [
                                  { option_key: 'A', option_text: 'Sangat Sesuai', is_correct: false },
                                  { option_key: 'B', option_text: 'Sesuai', is_correct: false },
                                  { option_key: 'C', option_text: 'Kurang Sesuai', is_correct: false },
                                  { option_key: 'D', option_text: 'Tidak Sesuai', is_correct: false },
                                ],
                              }))
                            }
                            className="px-2 py-0.5 bg-white border border-slate-300 hover:bg-slate-100 rounded text-[10px] font-semibold"
                          >
                            Skala Kesesuaian
                          </button>
                        </>
                      )}
                      {qForm.options.length < 5 && (
                        <button
                          type="button"
                          onClick={() => {
                            const keys = ['A', 'B', 'C', 'D', 'E'];
                            const nextKey = keys[qForm.options.length] || `O${qForm.options.length + 1}`;
                            setQForm({
                              ...qForm,
                              options: [...qForm.options, { option_key: nextKey, option_text: '', is_correct: false }],
                            });
                          }}
                          className="text-[11px] font-bold text-blue-600 hover:underline"
                        >
                          + Tambah Opsi E
                        </button>
                      )}
                    </div>
                  </div>

                  {qForm.options.map((opt, idx) => (
                    <div key={opt.option_key} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setQForm((prev) => ({
                            ...prev,
                            options: prev.options.map((o, i) =>
                              prev.type === 'pg_tunggal'
                                ? { ...o, is_correct: i === idx }
                                : prev.type === 'survei_karakter' ||
                                  prev.type === 'survei_lingkungan_belajar'
                                ? { ...o, is_correct: i === idx ? !o.is_correct : false }
                                : i === idx
                                ? { ...o, is_correct: !o.is_correct }
                                : o
                            ),
                          }));
                        }}
                        className={`px-2.5 py-2 rounded-lg border font-mono font-bold text-xs shrink-0 flex items-center gap-1 transition ${
                          opt.is_correct
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                            : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                        }`}
                        title={
                          qForm.type === 'survei_karakter' ||
                          qForm.type === 'survei_lingkungan_belajar'
                            ? 'Opsional: klik untuk menandai indikator positif'
                            : 'Klik untuk menandai sebagai Kunci Jawaban Benar'
                        }
                      >
                        <span>{opt.option_key}</span>
                        {opt.is_correct && <CheckCircle className="w-3.5 h-3.5" />}
                      </button>

                      <input
                        type="text"
                        placeholder={`Isi teks pilihan ${opt.option_key}...`}
                        value={opt.option_text}
                        onChange={(e) => {
                          const val = e.target.value;
                          setQForm((prev) => ({
                            ...prev,
                            options: prev.options.map((o, i) =>
                              i === idx ? { ...o, option_text: val } : o
                            ),
                          }));
                        }}
                        className="flex-1 px-3 py-2 border border-slate-300 rounded-lg bg-white"
                      />

                      {qForm.options.length > 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            setQForm((prev) => ({
                              ...prev,
                              options: prev.options.filter((_, i) => i !== idx),
                            }));
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Tabel Pernyataan & Kunci Kategori (PG Kategori) */}
              {qForm.type === 'pg_kategori' && (
                <div className="space-y-3 p-3.5 bg-amber-50/50 border border-amber-200 rounded-xl">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="font-bold text-slate-800">Kolom Label Kategori</span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {[
                        ['Benar', 'Salah'],
                        ['Sesuai', 'Tidak Sesuai'],
                        ['Ya', 'Tidak'],
                      ].map((pair) => {
                        const active =
                          qForm.category_labels.join('|').toLowerCase() === pair.join('|').toLowerCase();
                        return (
                          <button
                            key={pair.join('|')}
                            type="button"
                            onClick={() =>
                              setQForm((prev) => ({
                                ...prev,
                                category_labels: pair,
                                category_statements: prev.category_statements.map((st) => ({
                                  ...st,
                                  correct_category: pair.includes(st.correct_category)
                                    ? st.correct_category
                                    : pair[0],
                                })),
                              }))
                            }
                            className={`px-2 py-1 rounded text-[11px] font-semibold border ${
                              active
                                ? 'bg-amber-600 text-white border-amber-600'
                                : 'bg-white text-slate-700 border-slate-300'
                            }`}
                          >
                            {pair.join(' / ')}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-700">Daftar Pernyataan &amp; Kunci Kategori</span>
                      <button
                        type="button"
                        onClick={() =>
                          setQForm((prev) => ({
                            ...prev,
                            category_statements: [
                              ...prev.category_statements,
                              {
                                id: generateUuid(),
                                text: '',
                                correct_category: prev.category_labels[0] || 'Benar',
                              },
                            ],
                          }))
                        }
                        className="text-[11px] font-bold text-blue-600 hover:underline"
                      >
                        + Tambah Pernyataan
                      </button>
                    </div>

                    {qForm.category_statements.map((st, sIdx) => (
                      <div key={st.id} className="p-2.5 bg-white border border-slate-200 rounded-lg space-y-2">
                        <div className="flex items-start gap-2">
                          <span className="font-mono font-bold text-slate-400 pt-1.5">{sIdx + 1}.</span>
                          <input
                            type="text"
                            placeholder={`Tulis pernyataan ke-${sIdx + 1}...`}
                            value={st.text}
                            onChange={(e) => {
                              const val = e.target.value;
                              setQForm((prev) => ({
                                ...prev,
                                category_statements: prev.category_statements.map((row, i) =>
                                  i === sIdx ? { ...row, text: val } : row
                                ),
                              }));
                            }}
                            className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-lg"
                          />
                          {qForm.category_statements.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setQForm((prev) => ({
                                  ...prev,
                                  category_statements: prev.category_statements.filter((_, i) => i !== sIdx),
                                }))
                              }
                              className="p-1.5 text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-2 pl-5">
                          <span className="text-[11px] text-slate-500 font-semibold">Kunci:</span>
                          {qForm.category_labels.map((lbl) => (
                            <button
                              key={lbl}
                              type="button"
                              onClick={() =>
                                setQForm((prev) => ({
                                  ...prev,
                                  category_statements: prev.category_statements.map((row, i) =>
                                    i === sIdx ? { ...row, correct_category: lbl } : row
                                  ),
                                }))
                              }
                              className={`px-2.5 py-1 rounded text-[11px] font-bold border transition ${
                                st.correct_category === lbl
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-slate-50 text-slate-600 border-slate-300'
                              }`}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Pembahasan Kunci Jawaban (Opsional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Penjelasan singkat mengapa kunci jawaban tersebut benar..."
                  value={qForm.explanation}
                  onChange={(e) => setQForm({ ...qForm, explanation: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowQuestionEditor(false);
                    setEditingSavedQuestion(null);
                    setEditingDraftIndex(null);
                  }}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold shadow-xs"
                >
                  Simpan Soal &amp; Kunci
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: TERBITKAN / EDIT PAKET UJIAN ==================== */}
      {showExamModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingExam ? 'Edit Paket Ujian' : 'Terbitkan Paket Ujian Baru'}
              </h3>
              <button onClick={() => setShowExamModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveExam} className="space-y-3 text-xs">
              {editingExam && tkaStore.getExamRuleByExamId(editingExam.id) && (
                <div className="p-2.5 bg-indigo-50 border border-indigo-200 rounded-xl text-[11px] text-indigo-800">
                  <strong>Paket Ujian dari Pusat:</strong> Anda dapat mengubah Durasi, KKM, Status, dan acak soal khusus untuk sekolah Anda tanpa mengubah butir soal pusat.
                </div>
              )}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Judul Paket Ujian *</label>
                <input
                  type="text"
                  required
                  value={examTitle}
                  onChange={(e) => setExamTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Pilih Bank Soal *</label>
                <select
                  value={examBankId}
                  onChange={(e) => setExamBankId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                >
                  {banks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title} ({tenantStore.getQuestions(b.id, schoolId).length} soal)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Durasi (Menit)</label>
                  <input
                    type="number"
                    min={5}
                    value={examDuration}
                    onChange={(e) => setExamDuration(Number(e.target.value) || 60)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">KKM</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={examPassingGrade}
                    onChange={(e) => setExamPassingGrade(Number(e.target.value) || 75)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={examStatus}
                    onChange={(e) => setExamStatus(e.target.value as ExamStatus)}
                    className="w-full px-2 py-2 border border-slate-300 rounded-lg"
                  >
                    <option value="ongoing">Aktif (Ongoing)</option>
                    <option value="scheduled">Terjadwal</option>
                    <option value="draft">Draft</option>
                    <option value="completed">Selesai</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-4 pt-1">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={examRandomQ}
                    onChange={(e) => setExamRandomQ(e.target.checked)}
                  />
                  <span>Acak Urutan Soal</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={examRandomOpt}
                    onChange={(e) => setExamRandomOpt(e.target.checked)}
                  />
                  <span>Acak Opsi Jawaban</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowExamModal(false)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold"
                >
                  Simpan Paket Ujian
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL KONFIRMASI HAPUS ==================== */}
      {(bankToDelete || questionToDelete || examToDelete) && (
        <div className="fixed inset-0 z-[70] bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center border border-rose-100 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  {bankToDelete
                    ? 'Hapus Bank Soal?'
                    : questionToDelete
                    ? 'Hapus Butir Soal?'
                    : 'Hapus Paket Ujian?'}
                </h3>
                <p className="text-xs text-slate-500">Tindakan ini tidak dapat dibatalkan.</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
              {bankToDelete
                ? `Bank Soal "${bankToDelete.title}" beserta seluruh soal di dalamnya akan dihapus permanen.`
                : questionToDelete
                ? `Butir soal No. ${questionToDelete.question_number} akan dihapus dari Bank Soal.`
                : `Paket ujian "${examToDelete?.title}" akan dihapus.`}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setBankToDelete(null);
                  setQuestionToDelete(null);
                  setExamToDelete(null);
                }}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  if (bankToDelete) handleConfirmDeleteBank();
                  else if (questionToDelete) handleConfirmDeleteQuestion();
                  else if (examToDelete) handleConfirmDeleteExam();
                }}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold"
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

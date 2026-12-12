import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import {
  tenantStore,
  generateUuid,
  getSupabaseClient,
  isSupabaseReady,
  toDbUuid,
} from '../../lib/supabase';
import { schoolAdminStore, SchoolExamSchedule } from '../../lib/schoolAdminStore';
import { tkaStore } from '../../lib/tkaStore';
import { findStudentProfile } from '../../lib/accountUtils';
import { TutWuriLogo } from '../common/TutWuriLogo';
import {
  Exam,
  ExamSession,
  Question,
  QuestionOption,
  Student,
  StudentAnswer,
} from '../../types/database';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  FileQuestion,
  Flag,
  LayoutGrid,
  LogOut,
  RefreshCw,
  X,
  ZoomIn,
} from 'lucide-react';

interface StudentDashboardProps {
  activeTab?: string;
}

type StudentFlowStage = 'confirm_data' | 'confirm_test' | 'in_exam' | 'submitted';
type FontScale = 'sm' | 'md' | 'lg';

const MONTH_OPTIONS = [
  { value: '01', label: 'Januari' },
  { value: '02', label: 'Februari' },
  { value: '03', label: 'Maret' },
  { value: '04', label: 'April' },
  { value: '05', label: 'Mei' },
  { value: '06', label: 'Juni' },
  { value: '07', label: 'Juli' },
  { value: '08', label: 'Agustus' },
  { value: '09', label: 'September' },
  { value: '10', label: 'Oktober' },
  { value: '11', label: 'November' },
  { value: '12', label: 'Desember' },
];

const DAY_OPTIONS = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'));
const YEAR_OPTIONS = Array.from({ length: 18 }, (_, i) => String(2005 + i));

const normalizeQType = (
  t: Question['type']
):
  | 'pg_tunggal'
  | 'pg_kompleks'
  | 'pg_kategori'
  | 'survei_karakter'
  | 'survei_lingkungan_belajar' => {
  if (t === 'pg_kompleks') return 'pg_kompleks';
  if (t === 'pg_kategori' || t === 'true_false') return 'pg_kategori';
  if (t === 'survei_karakter') return 'survei_karakter';
  if (t === 'survei_lingkungan_belajar') return 'survei_lingkungan_belajar';
  return 'pg_tunggal';
};

const normalizeText = (val: string) => val.replace(/\s+/g, ' ').trim().toLowerCase();

const formatAnbkDateTime = (schedule?: SchoolExamSchedule): string => {
  const now = new Date();
  if (schedule?.exam_date) {
    const parts = schedule.exam_date.split('-');
    if (parts.length === 3) {
      const dd = parts[2];
      const mm = parts[1];
      const yyyy = parts[0];
      const hhmm = (schedule.start_time || '07:30').slice(0, 5).replace(':', '.');
      return `${dd}/${mm}/${yyyy}, ${hhmm}`;
    }
  }
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy}, ${hh}.${min}`;
};

export const StudentDashboard: React.FC<StudentDashboardProps> = () => {
  const { user, currentSchool, logout, syncAllFromSupabase } = useAuth();
  const schoolId = currentSchool?.id || user?.school_id || '';

  // Data Sekolah Tersinkron (diisolasi per schoolId)
  const [exams, setExams] = useState<Exam[]>(() => tenantStore.getExams(schoolId));
  const [students, setStudents] = useState<Student[]>(() => tenantStore.getStudents(schoolId));
  const [profiles, setProfiles] = useState(() => tenantStore.getProfiles());
  const [schedules, setSchedules] = useState<SchoolExamSchedule[]>(() =>
    schoolAdminStore.getExamSchedules(schoolId)
  );
  const [sessions, setSessions] = useState<ExamSession[]>(() => tenantStore.getSessions(schoolId));
  const [schoolSettings, setSchoolSettings] = useState(() =>
    schoolAdminStore.getSchoolSettings(schoolId)
  );

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncToast, setSyncToast] = useState<string | null>(null);

  const reloadLocalSchoolData = useCallback(() => {
    if (!schoolId) return;
    setExams(tenantStore.getExams(schoolId));
    setStudents(tenantStore.getStudents(schoolId));
    setProfiles(tenantStore.getProfiles());
    setSchedules(schoolAdminStore.getExamSchedules(schoolId));
    setSessions(tenantStore.getSessions(schoolId));
    setSchoolSettings(schoolAdminStore.getSchoolSettings(schoolId));
  }, [schoolId]);

  const handleSyncFromSchool = useCallback(
    async (silent = false) => {
      if (!schoolId) return;
      setIsSyncing(true);
      await syncAllFromSupabase();
      reloadLocalSchoolData();
      setIsSyncing(false);
      if (!silent) {
        const freshExams = tenantStore.getExams(schoolId);
        const activeTokenCount = tenantStore.getTokens(schoolId).filter((t) => t.is_active).length;
        setSyncToast(
          `Sinkronisasi berhasil: ${freshExams.length} paket ujian, ${activeTokenCount} token aktif dari ${
            currentSchool?.name || 'Admin Sekolah'
          }.`
        );
        setTimeout(() => setSyncToast(null), 3500);
      }
    },
    [schoolId, syncAllFromSupabase, reloadLocalSchoolData, currentSchool?.name]
  );

  // Auto-sync saat login & sinkron real-time antar tab/perangkat (Supabase Realtime & StorageEvent)
  useEffect(() => {
    handleSyncFromSchool(true);
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key.startsWith('edujian_')) {
        reloadLocalSchoolData();
      }
    };
    const onRealtime = () => {
      reloadLocalSchoolData();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('sintesa-realtime-sync', onRealtime);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('sintesa-realtime-sync', onRealtime);
    };
  }, [handleSyncFromSchool, reloadLocalSchoolData]);

  // Identitas Peserta Terdaftar
  const studentRecord = useMemo(
    () =>
      students.find(
        (s) =>
          s.id === user?.id ||
          (s.user_id && s.user_id === user?.id) ||
          (user?.email &&
            (s.nisn.toLowerCase() === user.email.toLowerCase() ||
              s.nisn.toLowerCase() === user.email.split('@')[0].toLowerCase()))
      ),
    [students, user?.id, user?.email]
  );

  const studentProfile = useMemo(
    () => (studentRecord ? findStudentProfile(studentRecord, profiles) : undefined),
    [studentRecord, profiles]
  );

  const studentUsername = useMemo(() => {
    const raw = studentProfile?.email || user?.email || studentRecord?.nisn || '-';
    if (raw.includes('@siswa.')) return raw.split('@')[0];
    return raw;
  }, [studentProfile?.email, user?.email, studentRecord?.nisn]);

  const studentFullName = studentRecord?.full_name || user?.full_name || 'Peserta Didik';
  const studentGenderLabel = studentRecord?.gender === 'P' ? 'Perempuan' : 'Laki-Laki';

  // Daftar Paket Ujian Sekolah (prioritaskan ongoing -> scheduled -> lainnya)
  const availableExams = useMemo(() => {
    const priorityOrder: Record<string, number> = { ongoing: 0, scheduled: 1, draft: 2, completed: 3 };
    const activeOnes = exams.filter((e) => e.status === 'ongoing' || e.status === 'scheduled');
    const source = activeOnes.length > 0 ? activeOnes : exams;
    return [...source].sort(
      (a, b) => (priorityOrder[a.status] ?? 9) - (priorityOrder[b.status] ?? 9)
    );
  }, [exams]);

  const [selectedExamId, setSelectedExamId] = useState<string>('');
  useEffect(() => {
    if (availableExams.length === 0) return;
    if (!selectedExamId || !availableExams.some((e) => e.id === selectedExamId)) {
      setSelectedExamId(availableExams[0].id);
    }
  }, [availableExams, selectedExamId]);

  const activeExam = useMemo(
    () => availableExams.find((e) => e.id === selectedExamId) || availableExams[0] || null,
    [availableExams, selectedExamId]
  );

  const activeSchedule = useMemo(
    () => (activeExam ? schedules.find((s) => s.exam_id === activeExam.id && s.is_active) : undefined),
    [schedules, activeExam]
  );

  const activeCentralRule = useMemo(
    () => (activeExam ? tkaStore.getExamRuleByExamId(activeExam.id) : null),
    [activeExam]
  );

  // Tahapan ANBK: Langsung mulai di Popup 1 ('confirm_data') saat login
  const [stage, setStage] = useState<StudentFlowStage>('confirm_data');

  // Form Popup 1: Konfirmasi Data Peserta
  const [confirmNameInput, setConfirmNameInput] = useState('');
  const [birthDay, setBirthDay] = useState('');
  const [birthMonth, setBirthMonth] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [tokenInput, setTokenInput] = useState('');
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [confirmedTokenCode, setConfirmedTokenCode] = useState<string>('');

  // State Ujian ANBK
  const [activeSession, setActiveSession] = useState<ExamSession | null>(null);
  const [examQuestions, setExamQuestions] = useState<Question[]>([]);
  const [optionsByQuestionId, setOptionsByQuestionId] = useState<Record<string, QuestionOption[]>>({});
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [answersMap, setAnswersMap] = useState<Record<string, StudentAnswer>>({});
  const [secondsLeft, setSecondsLeft] = useState<number>(3600);
  const [fontScale, setFontScale] = useState<FontScale>('md');
  const [showQuestionDrawer, setShowQuestionDrawer] = useState(false);
  const [showFinishModal, setShowFinishModal] = useState(false);
  const [finishChecked, setFinishChecked] = useState(false);
  const [zoomedImageUrl, setZoomedImageUrl] = useState<string | null>(null);
  const [tabSwitchCount, setTabSwitchCount] = useState<number>(0);
  const [tabWarningBanner, setTabWarningBanner] = useState<string | null>(null);
  const [finalResultSummary, setFinalResultSummary] = useState<{
    answered: number;
    total: number;
    score: number;
  } | null>(null);

  const secondsRef = useRef(secondsLeft);
  secondsRef.current = secondsLeft;
  const answersMapRef = useRef(answersMap);
  answersMapRef.current = answersMap;
  const examQuestionsRef = useRef(examQuestions);
  examQuestionsRef.current = examQuestions;
  const activeSessionRef = useRef(activeSession);
  activeSessionRef.current = activeSession;

  const currentStudentId = studentRecord?.id || user?.id || '';

  const matchingExamSessions = useMemo(() => {
    if (!activeExam || !currentStudentId) return [];
    return sessions.filter((s) => s.exam_id === activeExam.id && s.student_id === currentStudentId);
  }, [sessions, activeExam, currentStudentId]);

  const existingInProgressSession = useMemo(
    () => matchingExamSessions.find((s) => s.status === 'in_progress') || null,
    [matchingExamSessions]
  );

  const existingSubmittedSession = useMemo(
    () =>
      !existingInProgressSession
        ? matchingExamSessions.find((s) => s.status === 'submitted' || s.status === 'graded') || null
        : null,
    [matchingExamSessions, existingInProgressSession]
  );

  const isQuestionAnswered = (q: Question, ans?: StudentAnswer): boolean => {
    if (!ans) return false;
    const norm = normalizeQType(q.type);
    if (norm === 'pg_kategori') {
      const stCount = q.category_statements?.length || 0;
      const catAns = ans.answer_payload?.category_answers || {};
      return stCount > 0 && Object.keys(catAns).length >= stCount;
    }
    const keys = ans.answer_payload?.selected_keys || [];
    return keys.length > 0;
  };

  const countAnsweredQuestions = (
    qList: Question[],
    map: Record<string, StudentAnswer>
  ): number => qList.filter((q) => isQuestionAnswered(q, map[q.id])).length;

  const computeAutoScore = (
    qList: Question[],
    map: Record<string, StudentAnswer>
  ): number => {
    if (qList.length === 0) return 0;
    let totalWeight = 0;
    let earnedWeight = 0;

    qList.forEach((q) => {
      const weight = Number(q.score_weight) > 0 ? Number(q.score_weight) : 1;
      totalWeight += weight;
      const ans = map[q.id];
      if (!ans) return;

      const norm = normalizeQType(q.type);
      if (norm === 'pg_tunggal') {
        const chosen = ans.answer_payload?.selected_keys?.[0];
        const correctOpt = (q.options || []).find((o) => o.is_correct);
        if (chosen && correctOpt && chosen === correctOpt.option_key) {
          earnedWeight += weight;
        }
      } else if (norm === 'pg_kompleks') {
        const chosenSet = new Set(ans.answer_payload?.selected_keys || []);
        const correctSet = new Set(
          (q.options || []).filter((o) => o.is_correct).map((o) => o.option_key)
        );
        if (correctSet.size === 0 || chosenSet.size === 0) return;

        if (q.complex_scoring === 'all_or_nothing') {
          const exactMatch =
            chosenSet.size === correctSet.size &&
            Array.from(chosenSet).every((k) => correctSet.has(k));
          if (exactMatch) earnedWeight += weight;
        } else {
          let tp = 0;
          let fp = 0;
          chosenSet.forEach((k) => {
            if (correctSet.has(k)) tp += 1;
            else fp += 1;
          });
          const ratio = Math.max(0, (tp - fp) / correctSet.size);
          earnedWeight += ratio * weight;
        }
      } else if (norm === 'pg_kategori') {
        const statements = q.category_statements || [];
        if (statements.length === 0) return;
        const catAns = ans.answer_payload?.category_answers || {};
        let correctCount = 0;
        statements.forEach((st) => {
          if (catAns[st.id] && catAns[st.id] === st.correct_category) {
            correctCount += 1;
          }
        });
        earnedWeight += (correctCount / statements.length) * weight;
      } else if (norm === 'survei_karakter' || norm === 'survei_lingkungan_belajar') {
        const chosen = ans.answer_payload?.selected_keys?.[0];
        if (!chosen) return;
        const correctOpt = (q.options || []).find((o) => o.is_correct);
        if (correctOpt) {
          if (chosen === correctOpt.option_key) {
            earnedWeight += weight;
          }
        } else {
          // Survei skala Likert tanpa kunci mutlak: bernilai penuh saat diisi siswa
          earnedWeight += weight;
        }
      }
    });

    if (totalWeight <= 0) return 0;
    return Math.round((earnedWeight / totalWeight) * 100 * 100) / 100;
  };

  const computeQuestionOutcome = (
    qList: Question[],
    map: Record<string, StudentAnswer>
  ): { correctCount: number; wrongCount: number; emptyCount: number } => {
    let correctCount = 0;
    let wrongCount = 0;
    let emptyCount = 0;

    qList.forEach((q) => {
      const ans = map[q.id];
      if (!isQuestionAnswered(q, ans)) {
        emptyCount += 1;
        return;
      }

      const norm = normalizeQType(q.type);
      let isCorrect = false;
      if (norm === 'pg_tunggal') {
        const chosen = ans?.answer_payload?.selected_keys?.[0];
        const correctOpt = (q.options || []).find((o) => o.is_correct);
        isCorrect = Boolean(chosen && correctOpt && chosen === correctOpt.option_key);
      } else if (norm === 'pg_kompleks') {
        const chosenSet = new Set(ans?.answer_payload?.selected_keys || []);
        const correctSet = new Set(
          (q.options || []).filter((o) => o.is_correct).map((o) => o.option_key)
        );
        isCorrect =
          correctSet.size > 0 &&
          chosenSet.size === correctSet.size &&
          Array.from(chosenSet).every((k) => correctSet.has(k));
      } else if (norm === 'pg_kategori') {
        const statements = q.category_statements || [];
        const catAns = ans?.answer_payload?.category_answers || {};
        isCorrect =
          statements.length > 0 &&
          statements.every((st) => catAns[st.id] && catAns[st.id] === st.correct_category);
      } else if (norm === 'survei_karakter' || norm === 'survei_lingkungan_belajar') {
        const chosen = ans?.answer_payload?.selected_keys?.[0];
        const correctOpt = (q.options || []).find((o) => o.is_correct);
        isCorrect = correctOpt
          ? Boolean(chosen && chosen === correctOpt.option_key)
          : Boolean(chosen);
      }

      if (isCorrect) correctCount += 1;
      else wrongCount += 1;
    });

    return { correctCount, wrongCount, emptyCount };
  };

  const finalizeExamSubmission = useCallback(() => {
    const qList = examQuestionsRef.current;
    const map = answersMapRef.current;
    const sess = activeSessionRef.current;
    const answered = countAnsweredQuestions(qList, map);
    const total = qList.length;
    const score = computeAutoScore(qList, map);
    const outcome = computeQuestionOutcome(qList, map);
    const nowIso = new Date().toISOString();

    if (sess) {
      tenantStore.updateSession({
        ...sess,
        status: 'submitted',
        finished_at: nowIso,
        remaining_seconds: 0,
        answered_count: answered,
        total_questions: total,
        score,
      });

      tenantStore.saveExamResult({
        id: generateUuid(),
        school_id: sess.school_id,
        session_id: sess.id,
        exam_id: sess.exam_id,
        student_id: sess.student_id,
        total_questions: total,
        correct_count: outcome.correctCount,
        wrong_count: outcome.wrongCount,
        empty_count: outcome.emptyCount,
        final_score: score,
        is_passed: score >= (activeExam?.passing_grade ?? 75),
        graded_at: nowIso,
      });
    }

    setSessions(tenantStore.getSessions(schoolId));
    setShowFinishModal(false);
    setShowQuestionDrawer(false);
    setFinishChecked(false);
    setFinalResultSummary({ answered, total, score });
    setStage('submitted');

    tenantStore.addAuditLog({
      school_id: schoolId,
      user_id: user?.id || 'student',
      user_role: 'student',
      user_email: user?.email || '',
      action: 'SUBMIT_EXAM',
      entity_type: 'EXAM_SESSION',
      entity_id: activeExam?.id,
      details: { exam_title: activeExam?.title, answered, total, score },
    });
  }, [schoolId, user?.id, user?.email, activeExam?.id, activeExam?.title, activeExam?.passing_grade]);

  // Timer & Sinkronisasi Sesi Real-time saat ujian berlangsung
  useEffect(() => {
    if (stage !== 'in_exam') return;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          finalizeExamSubmission();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const progressSync = setInterval(async () => {
      const currentSess = activeSessionRef.current;
      if (!currentSess) return;

      // Cek langsung status sesi di Supabase untuk mendeteksi paksa-selesai oleh Proktor/Admin lintas perangkat
      const sb = getSupabaseClient();
      if (isSupabaseReady() && sb) {
        try {
          const { data: remoteRow } = await sb
            .from('exam_sessions')
            .select('status, finished_by_admin')
            .eq('id', toDbUuid(currentSess.id))
            .maybeSingle();

          if (
            remoteRow &&
            (remoteRow.status === 'submitted' || remoteRow.status === 'graded') &&
            remoteRow.finished_by_admin
          ) {
            finalizeExamSubmission();
            return;
          }
        } catch {
          // abaikan gangguan jaringan sementara
        }
      }

      // Cek juga cache lokal
      const latestRemote = tenantStore
        .getSessions(schoolId)
        .find((s) => s.id === currentSess.id);
      if (
        latestRemote &&
        (latestRemote.status === 'submitted' || latestRemote.status === 'graded') &&
        latestRemote.finished_by_admin
      ) {
        finalizeExamSubmission();
        return;
      }

      tenantStore.updateSession({
        ...currentSess,
        remaining_seconds: secondsRef.current,
        answered_count: countAnsweredQuestions(examQuestionsRef.current, answersMapRef.current),
        total_questions: examQuestionsRef.current.length,
      });
    }, 12000);

    return () => {
      clearInterval(timer);
      clearInterval(progressSync);
    };
  }, [stage, schoolId, finalizeExamSubmission]);

  // Pantau perpindahan tab/jendela jika paket ujian mewajibkan pengawasan fokus layar
  useEffect(() => {
    if (stage !== 'in_exam' || !activeCentralRule?.strict_fullscreen) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        setTabSwitchCount((prev) => {
          const next = prev + 1;
          const maxAllowed = activeCentralRule.max_violations || 3;
          setTabWarningBanner(
            `Peringatan (${next}/${maxAllowed}): Anda terdeteksi meninggalkan layar ujian. Tetap berada di halaman ujian selama tes berlangsung.`
          );
          tenantStore.addAuditLog({
            school_id: schoolId,
            user_id: user?.id || 'student',
            user_role: 'student',
            user_email: user?.email || '',
            action: 'TAB_SWITCH_WARNING',
            entity_type: 'EXAM_SESSION',
            entity_id: activeExam?.id,
            details: { count: next, max_violations: maxAllowed, exam_title: activeExam?.title },
          });
          return next;
        });
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [stage, activeCentralRule, schoolId, user?.id, user?.email, activeExam?.id, activeExam?.title]);

  // POPUP 1 SUBMIT: Validasi Data Peserta + Token dari Admin Sekolah
  const handleConfirmParticipantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setConfirmError(null);

    if (isSupabaseReady()) {
      await syncAllFromSupabase();
      reloadLocalSchoolData();
    }

    const latestExams = tenantStore.getExams(schoolId);
    const chosenExam =
      latestExams.find((ex) => ex.id === (activeExam?.id || selectedExamId)) || availableExams[0];

    if (!chosenExam) {
      setConfirmError(
        'Belum ada paket ujian aktif dari Admin Sekolah Anda. Silakan tekan tombol Sinkronkan di atas.'
      );
      return;
    }

    const typedName = normalizeText(confirmNameInput);
    if (!typedName) {
      setConfirmError('Silakan ketikkan Nama Peserta terlebih dahulu.');
      return;
    }

    const validNameCandidates = [
      normalizeText(studentFullName),
      normalizeText(`${studentUsername} - ${studentFullName}`),
      normalizeText(user?.full_name || ''),
    ].filter(Boolean);

    if (!validNameCandidates.includes(typedName)) {
      setConfirmError(
        `Nama Peserta tidak sesuai dengan data terdaftar (${studentFullName}). Periksa kembali penulisan nama Anda.`
      );
      return;
    }

    if (!birthDay || !birthMonth || !birthYear) {
      setConfirmError('Silakan lengkapi Tanggal Lahir (Hari, Bulan, dan Tahun).');
      return;
    }

    const chosenExamRule = tkaStore.getExamRuleByExamId(chosenExam.id);
    const tokenRequired = chosenExamRule ? chosenExamRule.require_token : true;
    const enteredToken = tokenInput.trim().toUpperCase();

    if (tokenRequired && !enteredToken) {
      setConfirmError('Silakan ketikkan Token yang dirilis oleh Admin Sekolah / Proktor.');
      return;
    }

    if (enteredToken) {
      // Validasi Token KHUSUS milik sekolah siswa sendiri
      const latestTokens = tenantStore.getTokens(schoolId);
      const validSchoolToken = latestTokens.find((t) => {
        if (t.token_code.toUpperCase() !== enteredToken || !t.is_active) return false;
        if (t.exam_id && t.exam_id !== chosenExam.id) return false;
        if (t.valid_until) {
          const exp = Date.parse(t.valid_until);
          if (!Number.isNaN(exp) && exp <= Date.now()) return false;
        }
        return true;
      });

      if (!validSchoolToken) {
        setConfirmError(
          'Token tidak valid, tidak sesuai mata ujian, atau belum dirilis oleh Admin Sekolah Anda.'
        );
        return;
      }
    }

    setSelectedExamId(chosenExam.id);
    setConfirmedTokenCode(enteredToken);
    setSessions(tenantStore.getSessions(schoolId));
    setStage('confirm_test');
  };

  // POPUP 2 MULAI: Muat Soal dari Admin Sekolah & Mulai Sesi Ujian
  const handleStartExamFromPopup2 = async () => {
    if (!activeExam) return;

    if (isSupabaseReady()) {
      await syncAllFromSupabase();
      reloadLocalSchoolData();
    }

    let loadedQuestions = tenantStore.getQuestions(activeExam.question_bank_id, schoolId);
    if (activeExam.randomize_questions && loadedQuestions.length > 1) {
      loadedQuestions = [...loadedQuestions].sort(() => Math.random() - 0.5);
    }

    const optMap: Record<string, QuestionOption[]> = {};
    loadedQuestions.forEach((q) => {
      const baseOpts = [...(q.options || [])];
      if (activeExam.randomize_options && baseOpts.length > 1) {
        baseOpts.sort(() => Math.random() - 0.5);
      }
      optMap[q.id] = baseOpts;
    });

    const studentId = currentStudentId || generateUuid();
    const existingSessions = tenantStore.getSessions(schoolId);
    const resumeSession = existingSessions.find(
      (s) => s.exam_id === activeExam.id && s.student_id === studentId && s.status === 'in_progress'
    );

    const duration = (activeExam.duration_minutes || 60) * 60;
    const now = new Date().toISOString();

    const sessionToUse: ExamSession = resumeSession
      ? {
          ...resumeSession,
          status: 'in_progress',
          started_at: resumeSession.started_at || now,
          remaining_seconds:
            resumeSession.remaining_seconds > 0 ? resumeSession.remaining_seconds : duration,
          total_questions: loadedQuestions.length,
          sub_test_name: activeExam.subject_name || activeExam.title,
          browser_info: navigator.userAgent.slice(0, 60),
        }
      : {
          id: generateUuid(),
          school_id: schoolId,
          exam_id: activeExam.id,
          student_id: studentId,
          student_name: studentFullName,
          student_nisn: studentRecord?.nisn || studentUsername,
          class_name: studentRecord?.class_name || '-',
          status: 'in_progress',
          started_at: now,
          remaining_seconds: duration,
          answered_count: 0,
          total_questions: loadedQuestions.length,
          sub_test_name: activeExam.subject_name || activeExam.title,
          browser_info: navigator.userAgent.slice(0, 60),
          created_at: now,
        };

    const prevAnswers = tenantStore.getStudentAnswers(sessionToUse.id);
    const restoredMap: Record<string, StudentAnswer> = {};
    prevAnswers.forEach((a) => {
      restoredMap[a.question_id] = a;
    });
    sessionToUse.answered_count = countAnsweredQuestions(loadedQuestions, restoredMap);

    tenantStore.updateSession(sessionToUse);
    setOptionsByQuestionId(optMap);
    setExamQuestions(loadedQuestions);
    setAnswersMap(restoredMap);
    setCurrentIdx(0);
    setActiveSession(sessionToUse);
    setSecondsLeft(sessionToUse.remaining_seconds);
    setShowQuestionDrawer(false);
    setShowFinishModal(false);
    setFinishChecked(false);
    setTabSwitchCount(0);
    setTabWarningBanner(null);
    setStage('in_exam');

    tenantStore.addAuditLog({
      school_id: schoolId,
      user_id: user?.id || 'student',
      user_role: 'student',
      user_email: user?.email || '',
      action: 'START_EXAM',
      entity_type: 'EXAM_SESSION',
      entity_id: activeExam.id,
      details: {
        token_used: confirmedTokenCode,
        exam_title: activeExam.title,
        birth_date_confirmed: `${birthYear}-${birthMonth}-${birthDay}`,
      },
    });
  };

  const persistAnswerUpdate = (question: Question, nextAnswer: StudentAnswer) => {
    tenantStore.saveStudentAnswer(nextAnswer);
    const nextMap = { ...answersMap, [question.id]: nextAnswer };
    setAnswersMap(nextMap);

    if (activeSession) {
      const answeredCount = countAnsweredQuestions(examQuestions, nextMap);
      const updatedSession: ExamSession = {
        ...activeSession,
        answered_count: answeredCount,
        total_questions: examQuestions.length,
        remaining_seconds: secondsLeft,
      };
      setActiveSession(updatedSession);
      tenantStore.updateSession(updatedSession);
    }
  };

  const getOrCreateAnswer = (questionId: string): StudentAnswer => {
    const existing = answersMap[questionId];
    if (existing) return existing;
    return {
      id: generateUuid(),
      session_id: activeSession?.id || '',
      question_id: questionId,
      answer_payload: {},
      is_flagged: false,
      updated_at: new Date().toISOString(),
    };
  };

  const handleSelectSingle = (q: Question, optionKey: string, optionId: string) => {
    const base = getOrCreateAnswer(q.id);
    persistAnswerUpdate(q, {
      ...base,
      selected_option_id: optionId,
      answer_payload: { ...base.answer_payload, selected_keys: [optionKey] },
      updated_at: new Date().toISOString(),
    });
  };

  const handleToggleComplex = (q: Question, optionKey: string) => {
    const base = getOrCreateAnswer(q.id);
    const current = base.answer_payload?.selected_keys || [];
    const exists = current.includes(optionKey);
    const nextKeys = exists ? current.filter((k) => k !== optionKey) : [...current, optionKey];
    persistAnswerUpdate(q, {
      ...base,
      answer_payload: { ...base.answer_payload, selected_keys: nextKeys },
      updated_at: new Date().toISOString(),
    });
  };

  const handleSelectCategory = (q: Question, statementId: string, label: string) => {
    const base = getOrCreateAnswer(q.id);
    const currentCat = base.answer_payload?.category_answers || {};
    persistAnswerUpdate(q, {
      ...base,
      answer_payload: {
        ...base.answer_payload,
        category_answers: { ...currentCat, [statementId]: label },
      },
      updated_at: new Date().toISOString(),
    });
  };

  const handleToggleFlag = (q: Question) => {
    const base = getOrCreateAnswer(q.id);
    persistAnswerUpdate(q, {
      ...base,
      is_flagged: !base.is_flagged,
      updated_at: new Date().toISOString(),
    });
  };

  const formatTimerClock = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const currentQuestion = examQuestions[currentIdx] || null;
  const answeredTotal = countAnsweredQuestions(examQuestions, answersMap);
  const flaggedTotal = examQuestions.filter((q) => answersMap[q.id]?.is_flagged).length;
  const unansweredTotal = Math.max(0, examQuestions.length - answeredTotal);

  const promptFontClass =
    fontScale === 'sm'
      ? 'text-sm leading-relaxed'
      : fontScale === 'lg'
      ? 'text-lg sm:text-xl leading-relaxed'
      : 'text-[15px] sm:text-base leading-relaxed';

  // ==================== 1 & 2. POPUP KONFIRMASI ANBK (MOBILE NATIVE) ====================
  if (stage === 'confirm_data' || stage === 'confirm_test') {
    return (
      <div className="min-h-[100dvh] bg-[#eef2f6] flex flex-col">
        {/* ANBK Royal Blue Top App Bar */}
        <header className="bg-[#0d5bd9] text-white h-12 sm:h-14 px-3 sm:px-6 flex items-center justify-between shadow-sm shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <TutWuriLogo size={30} className="shrink-0" />
            <div className="min-w-0 leading-tight">
              <div className="text-xs sm:text-sm font-bold tracking-tight truncate">
                {currentSchool?.name || 'SINTESA CBT'}
              </div>
              <div className="text-[10px] text-blue-100 truncate">
                {studentUsername} · {studentFullName}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => handleSyncFromSchool(false)}
              disabled={isSyncing}
              className="min-h-[36px] px-2.5 sm:px-3 bg-white/15 hover:bg-white/25 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              title="Sinkronkan paket ujian & token dari Admin Sekolah"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span className="hidden xs:inline sm:inline">
                {isSyncing ? 'Menyinkronkan...' : 'Sinkronkan'}
              </span>
            </button>
            <button
              type="button"
              onClick={logout}
              className="min-h-[36px] px-2.5 bg-white/10 hover:bg-rose-600 text-white rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
              title="Keluar"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </header>

        {/* Sync Feedback Banner */}
        {syncToast && (
          <div className="max-w-[460px] w-full mx-auto px-3 pt-3">
            <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{syncToast}</span>
            </div>
          </div>
        )}

        {/* Modal Backdrop & Centered ANBK Card */}
        <main className="flex-1 flex items-start sm:items-center justify-center px-3 py-4 sm:p-6">
          {/* POPUP 1: KONFIRMASI DATA PESERTA */}
          {stage === 'confirm_data' && (
            <div className="w-full max-w-[460px] bg-white rounded-2xl sm:rounded-3xl shadow-[0_14px_40px_rgba(15,23,42,0.12)] border border-slate-200/70 p-5 sm:p-7 relative overflow-hidden">
              {/* Subtle ANBK Emblem Background Graphic */}
              <div
                aria-hidden="true"
                className="pointer-events-none select-none absolute -top-6 -right-10 opacity-[0.055]"
              >
                <TutWuriLogo size={240} />
              </div>

              <div className="relative z-10">
                <h1 className="text-xl sm:text-2xl font-semibold text-slate-800 tracking-tight mb-5">
                  Konfirmasi data Peserta
                </h1>

                {confirmError && (
                  <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-xs text-rose-800">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{confirmError}</span>
                  </div>
                )}

                <form onSubmit={handleConfirmParticipantSubmit} className="space-y-3.5">
                  {/* 1. Username */}
                  <div className="pb-2 border-b border-slate-200">
                    <div className="text-xs font-bold text-slate-800 mb-0.5">Username</div>
                    <div className="text-sm text-slate-800 font-medium">{studentUsername}</div>
                  </div>

                  {/* 2. Nama Peserta (Display) */}
                  <div className="pb-2 border-b border-slate-200">
                    <div className="text-xs font-bold text-slate-800 mb-0.5">Nama Peserta</div>
                    <div className="text-sm text-slate-800 font-medium uppercase">
                      {studentUsername} - {studentFullName}
                    </div>
                  </div>

                  {/* 3. Jenis Kelamin */}
                  <div className="pb-2 border-b border-slate-200">
                    <div className="text-xs font-bold text-slate-800 mb-0.5">Jenis Kelamin</div>
                    <div className="text-sm text-slate-800">{studentGenderLabel}</div>
                  </div>

                  {/* 4. Mata Ujian (Synced dari Admin Sekolah) */}
                  <div className="pb-1.5 border-b border-slate-200">
                    <div className="flex items-center justify-between mb-0.5">
                      <label htmlFor="anbk-exam-select" className="text-xs font-bold text-slate-800">
                        Mata Ujian
                      </label>
                      {availableExams.length === 0 && (
                        <button
                          type="button"
                          onClick={() => handleSyncFromSchool(false)}
                          className="text-[11px] font-semibold text-[#0d6efd] hover:underline"
                        >
                          Sinkronkan Paket Ujian
                        </button>
                      )}
                    </div>
                    {availableExams.length > 1 ? (
                      <select
                        id="anbk-exam-select"
                        value={activeExam?.id || ''}
                        onChange={(e) => setSelectedExamId(e.target.value)}
                        className="w-full bg-transparent text-sm text-slate-800 py-1 focus:outline-hidden cursor-pointer"
                      >
                        {availableExams.map((ex) => (
                          <option key={ex.id} value={ex.id}>
                            {ex.title}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="text-sm text-slate-800 py-0.5">
                        {activeExam ? activeExam.title : 'Belum ada paket ujian dari Admin Sekolah'}
                      </div>
                    )}
                  </div>

                  {/* 5. Input Nama Peserta */}
                  <div className="border-b border-slate-300 focus-within:border-[#0d6efd] transition-colors">
                    <label htmlFor="anbk-confirm-name" className="block text-xs font-bold text-slate-800 mb-1">
                      Nama Peserta
                    </label>
                    <input
                      id="anbk-confirm-name"
                      type="text"
                      value={confirmNameInput}
                      onChange={(e) => setConfirmNameInput(e.target.value)}
                      placeholder="Ketikkan Nama Peserta"
                      autoComplete="off"
                      className="w-full pb-2 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-hidden min-h-[40px]"
                    />
                  </div>

                  {/* 6. Tanggal Lahir (Hari | Bulan | Tahun) */}
                  <div>
                    <div className="text-xs font-bold text-slate-800 mb-1.5">Tanggal Lahir</div>
                    <div className="grid grid-cols-3 gap-2">
                      <select
                        aria-label="Hari lahir"
                        value={birthDay}
                        onChange={(e) => setBirthDay(e.target.value)}
                        className="w-full bg-[#e9ecef] text-sm text-slate-800 px-2.5 py-2.5 rounded-sm min-h-[44px] focus:outline-hidden focus:ring-2 focus:ring-[#0d6efd] cursor-pointer"
                      >
                        <option value="">Hari</option>
                        {DAY_OPTIONS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>

                      <select
                        aria-label="Bulan lahir"
                        value={birthMonth}
                        onChange={(e) => setBirthMonth(e.target.value)}
                        className="w-full bg-[#e9ecef] text-sm text-slate-800 px-2.5 py-2.5 rounded-sm min-h-[44px] focus:outline-hidden focus:ring-2 focus:ring-[#0d6efd] cursor-pointer"
                      >
                        <option value="">Bulan</option>
                        {MONTH_OPTIONS.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </select>

                      <select
                        aria-label="Tahun lahir"
                        value={birthYear}
                        onChange={(e) => setBirthYear(e.target.value)}
                        className="w-full bg-[#e9ecef] text-sm text-slate-800 px-2.5 py-2.5 rounded-sm min-h-[44px] focus:outline-hidden focus:ring-2 focus:ring-[#0d6efd] cursor-pointer"
                      >
                        <option value="">Tahun</option>
                        {YEAR_OPTIONS.map((y) => (
                          <option key={y} value={y}>
                            {y}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* 7. Token (Dirilis Admin Sekolah) */}
                  <div className="border-b border-slate-300 focus-within:border-[#0d6efd] transition-colors pt-0.5">
                    <label htmlFor="anbk-token-input" className="block text-xs font-bold text-[#0d6efd] mb-1">
                      Token {activeCentralRule?.require_token === false ? '(Opsional)' : ''}
                    </label>
                    <input
                      id="anbk-token-input"
                      type="text"
                      maxLength={10}
                      value={tokenInput}
                      onChange={(e) => setTokenInput(e.target.value.toUpperCase())}
                      placeholder={
                        activeCentralRule?.require_token === false
                          ? 'Opsional — boleh dikosongkan jika tidak dibagikan proktor'
                          : 'Ketikkan token di sini'
                      }
                      autoComplete="off"
                      className="w-full pb-2 text-base sm:text-sm font-mono font-semibold tracking-wider text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 bg-transparent focus:outline-hidden uppercase min-h-[40px]"
                    />
                  </div>

                  {/* 8. Submit Button */}
                  <div className="pt-3">
                    <button
                      type="submit"
                      className="w-full min-h-[46px] bg-[#0d6efd] hover:bg-[#0b5ed7] active:scale-[0.99] text-white font-semibold text-sm rounded-full shadow-sm transition cursor-pointer"
                    >
                      Submit
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* POPUP 2: KONFIRMASI TES */}
          {stage === 'confirm_test' && activeExam && (
            <div className="w-full max-w-[460px] bg-white rounded-2xl sm:rounded-3xl shadow-[0_14px_40px_rgba(15,23,42,0.12)] border border-slate-200/70 p-6 sm:p-8 space-y-5">
              <h1 className="text-xl sm:text-2xl font-semibold text-slate-800 tracking-tight">
                Konfirmasi Tes
              </h1>

              <div className="space-y-4">
                <div className="pb-2.5 border-b border-slate-200">
                  <div className="text-xs font-bold text-slate-800 mb-0.5">Nama Tes</div>
                  <div className="text-sm sm:text-base text-slate-800">{activeExam.title}</div>
                </div>

                <div className="pb-2.5 border-b border-slate-200">
                  <div className="text-xs font-bold text-slate-800 mb-0.5">Status Tes</div>
                  <div className="text-sm sm:text-base text-slate-800">
                    {existingInProgressSession
                      ? 'Lanjutkan Tes'
                      : existingSubmittedSession
                      ? 'Sudah Selesai Dikerjakan'
                      : 'Tes Baru'}
                  </div>
                </div>

                <div className="pb-2.5 border-b border-slate-200">
                  <div className="text-xs font-bold text-slate-800 mb-0.5">Waktu Tes</div>
                  <div className="text-sm sm:text-base text-slate-800 font-mono tabular-nums">
                    {formatAnbkDateTime(activeSchedule)}
                  </div>
                </div>

                <div className="pb-2.5 border-b border-slate-200">
                  <div className="text-xs font-bold text-slate-800 mb-0.5">Alokasi Waktu Tes</div>
                  <div className="text-sm sm:text-base text-slate-800 tabular-nums">
                    {activeExam.duration_minutes || 60} Menit
                  </div>
                </div>
              </div>

              {existingSubmittedSession && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-2">
                  <div className="font-semibold">
                    Sesi untuk paket ujian ini sudah diselesaikan.
                  </div>
                  <p className="text-amber-800">
                    Jika perlu mengulang atau melanjutkan, minta Proktor atau Admin Sekolah melakukan Reset Login lalu tekan Sinkronkan.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleSyncFromSchool(false)}
                    className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                    <span>Sinkronkan Status</span>
                  </button>
                </div>
              )}

              <div className="pt-2 space-y-2.5">
                <button
                  type="button"
                  disabled={Boolean(existingSubmittedSession)}
                  onClick={handleStartExamFromPopup2}
                  className="w-full min-h-[46px] bg-[#0d6efd] hover:bg-[#0b5ed7] disabled:bg-slate-300 disabled:cursor-not-allowed active:scale-[0.99] text-white font-semibold text-sm rounded-full shadow-sm transition cursor-pointer"
                >
                  Mulai
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setConfirmError(null);
                    setStage('confirm_data');
                  }}
                  className="w-full min-h-[40px] text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-full hover:bg-slate-100 transition cursor-pointer"
                >
                  Kembali ke Konfirmasi Data
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    );
  }

  // ==================== 3. ANBK MOBILE-NATIVE EXAM DELIVERY ====================
  if (stage === 'in_exam') {
    const timerDanger = secondsLeft <= 60;
    const timerWarning = secondsLeft > 60 && secondsLeft <= 300;
    const currentAns = currentQuestion ? answersMap[currentQuestion.id] : undefined;
    const currentNorm = currentQuestion ? normalizeQType(currentQuestion.type) : 'pg_tunggal';
    const currentOptions = currentQuestion
      ? optionsByQuestionId[currentQuestion.id] || currentQuestion.options || []
      : [];

    return (
      <div className="min-h-[100dvh] bg-[#eef2f6] flex flex-col">
        {/* Sticky ANBK Top Bar (48px - stays well within 15% mobile sticky cap) */}
        <header className="sticky top-0 z-30 h-12 bg-[#0d5bd9] text-white px-3 sm:px-6 flex items-center justify-between gap-2 shadow-sm">
          <div className="flex items-center gap-2 min-w-0">
            <TutWuriLogo size={26} className="shrink-0" />
            <span className="text-xs sm:text-sm font-bold truncate max-w-[155px] sm:max-w-xs">
              {activeExam?.title || 'Ujian ANBK'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className={`px-2.5 py-1 rounded-lg font-mono text-xs sm:text-sm font-bold tabular-nums flex items-center gap-1.5 ${
                timerDanger
                  ? 'bg-rose-600 text-white'
                  : timerWarning
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-[#0947ad] text-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>{formatTimerClock(secondsLeft)}</span>
            </div>

            <button
              type="button"
              onClick={() => setShowQuestionDrawer(true)}
              className="min-h-[36px] px-2.5 sm:px-3 bg-white/15 hover:bg-white/25 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
              <span>Daftar Soal</span>
            </button>
          </div>
        </header>

        {/* Scrollable Question Stage */}
        <main className="flex-1 max-w-4xl w-full mx-auto px-3 sm:px-6 pt-3 pb-24 space-y-3">
          {tabWarningBanner && (
            <div className="p-3 bg-rose-50 border border-rose-300 rounded-xl flex items-start justify-between gap-2 text-xs text-rose-900 shadow-xs">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span className="font-semibold">{tabWarningBanner}</span>
              </div>
              <button
                type="button"
                onClick={() => setTabWarningBanner(null)}
                className="text-rose-500 hover:text-rose-700 font-bold"
              >
                ✕
              </button>
            </div>
          )}
          {examQuestions.length === 0 || !currentQuestion ? (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 sm:p-8 text-center space-y-4 mt-4">
              <div className="w-12 h-12 bg-blue-50 text-[#0d6efd] rounded-2xl flex items-center justify-center mx-auto">
                <FileQuestion className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-900">Belum Ada Butir Soal</h2>
                <p className="text-xs text-slate-600 leading-relaxed max-w-md mx-auto">
                  Token Anda sudah terverifikasi, namun Bank Soal untuk paket ujian ini belum memiliki butir soal dari Admin Sekolah.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleStartExamFromPopup2}
                  className="min-h-[44px] px-4 bg-[#0d6efd] hover:bg-[#0b5ed7] text-white font-semibold text-xs rounded-full inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Sinkronkan Soal</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStage('confirm_data')}
                  className="min-h-[44px] px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-full cursor-pointer"
                >
                  Kembali
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* ANBK Sub-Header: Nomor Soal, Tipe, dan Pengatur Ukuran Font */}
              <div className="bg-white rounded-2xl border border-slate-200/80 px-4 py-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs sm:text-sm font-bold text-slate-900 whitespace-nowrap">
                    Soal No. {currentIdx + 1}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="text-xs text-slate-600 truncate">
                    {currentNorm === 'pg_tunggal'
                      ? 'Pilihan Ganda'
                      : currentNorm === 'pg_kompleks'
                      ? 'Pilihan Ganda Kompleks'
                      : currentNorm === 'survei_karakter'
                      ? 'Survei Karakter'
                      : currentNorm === 'survei_lingkungan_belajar'
                      ? 'Survei Lingkungan Belajar'
                      : 'PG Kategori'}
                  </span>
                </div>

                {/* Pengatur Ukuran Huruf ala ANBK */}
                <div className="flex items-center gap-1 shrink-0" aria-label="Ukuran huruf soal">
                  {(['sm', 'md', 'lg'] as FontScale[]).map((sz, i) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setFontScale(sz)}
                      className={`min-h-[34px] min-w-[34px] px-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                        fontScale === sz
                          ? 'bg-[#0d6efd] text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {i === 0 ? 'A-' : i === 1 ? 'A' : 'A+'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Hairline Progress */}
              <div className="px-1">
                <div className="flex items-center justify-between text-[11px] text-slate-600 mb-1 tabular-nums">
                  <span>
                    Terjawab {answeredTotal} dari {examQuestions.length} soal
                  </span>
                  {flaggedTotal > 0 && (
                    <span className="text-amber-700 font-semibold">{flaggedTotal} ragu-ragu</span>
                  )}
                </div>
                <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#0d6efd] transition-all duration-200"
                    style={{
                      width: `${examQuestions.length ? (answeredTotal / examQuestions.length) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>

              {/* Kartu Soal Utama */}
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-6 space-y-5">
                {currentQuestion.image_url && (
                  <div className="relative bg-slate-50 border border-slate-200/80 rounded-xl p-2 flex flex-col items-center">
                    <img
                      src={currentQuestion.image_url}
                      alt={`Ilustrasi Soal ${currentIdx + 1}`}
                      referrerPolicy="no-referrer"
                      onClick={() => setZoomedImageUrl(currentQuestion.image_url || null)}
                      className="max-h-64 sm:max-h-80 w-auto object-contain rounded-lg cursor-zoom-in"
                    />
                    <button
                      type="button"
                      onClick={() => setZoomedImageUrl(currentQuestion.image_url || null)}
                      className="mt-2 text-[11px] font-semibold text-[#0d6efd] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                      <span>Perbesar Gambar</span>
                    </button>
                  </div>
                )}

                <div className={`text-slate-900 whitespace-pre-line font-medium ${promptFontClass}`}>
                  {currentQuestion.prompt}
                </div>

                {/* PG TUNGGAL & SURVEI ANBK (KARAKTER / LINGKUNGAN BELAJAR) */}
                {(currentNorm === 'pg_tunggal' ||
                  currentNorm === 'survei_karakter' ||
                  currentNorm === 'survei_lingkungan_belajar') && (
                  <div className="space-y-2.5">
                    {(currentNorm === 'survei_karakter' ||
                      currentNorm === 'survei_lingkungan_belajar') && (
                      <div className="text-xs font-medium text-teal-800 bg-teal-50/70 border border-teal-200/80 rounded-lg px-3 py-2">
                        {currentNorm === 'survei_karakter'
                          ? 'Pilih satu pernyataan yang paling sesuai dengan sikap atau kebiasaan diri Anda.'
                          : 'Pilih satu pernyataan yang paling menggambarkan kondisi kelas dan sekolah Anda.'}
                      </div>
                    )}
                    {currentOptions.map((opt) => {
                      const picked = currentAns?.answer_payload?.selected_keys?.[0] === opt.option_key;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSelectSingle(currentQuestion, opt.option_key, opt.id)}
                          className={`w-full min-h-[52px] text-left p-3.5 rounded-xl border-2 flex items-start gap-3 transition cursor-pointer ${
                            picked
                              ? 'bg-blue-50/80 border-[#0d6efd] text-slate-950'
                              : 'bg-white border-slate-200 hover:border-blue-300 text-slate-800'
                          }`}
                        >
                          <span
                            className={`w-8 h-8 rounded-full font-mono font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 ${
                              picked
                                ? 'bg-[#0d6efd] text-white'
                                : 'bg-slate-100 text-slate-700 border border-slate-300'
                            }`}
                          >
                            {opt.option_key}
                          </span>
                          <span className={`pt-1 ${promptFontClass}`}>{opt.option_text}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* PG KOMPLEKS */}
                {currentNorm === 'pg_kompleks' && (
                  <div className="space-y-2.5">
                    <div className="text-xs font-medium text-slate-600 pb-1 border-b border-slate-100">
                      Pilih satu atau lebih jawaban yang benar.
                    </div>
                    {currentOptions.map((opt) => {
                      const selectedKeys = currentAns?.answer_payload?.selected_keys || [];
                      const checked = selectedKeys.includes(opt.option_key);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleToggleComplex(currentQuestion, opt.option_key)}
                          className={`w-full min-h-[52px] text-left p-3.5 rounded-xl border-2 flex items-start gap-3 transition cursor-pointer ${
                            checked
                              ? 'bg-blue-50/80 border-[#0d6efd] text-slate-950'
                              : 'bg-white border-slate-200 hover:border-blue-300 text-slate-800'
                          }`}
                        >
                          <span
                            className={`w-8 h-8 rounded-lg font-mono font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 ${
                              checked
                                ? 'bg-[#0d6efd] text-white'
                                : 'bg-slate-100 text-slate-700 border border-slate-300'
                            }`}
                          >
                            {checked ? <CheckSquare className="w-4 h-4" /> : opt.option_key}
                          </span>
                          <span className={`pt-1 ${promptFontClass}`}>{opt.option_text}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* PG KATEGORI / BENAR-SALAH */}
                {currentNorm === 'pg_kategori' &&
                  (() => {
                    const labels =
                      currentQuestion.category_labels && currentQuestion.category_labels.length >= 2
                        ? currentQuestion.category_labels
                        : ['Benar', 'Salah'];
                    const statements = currentQuestion.category_statements || [];
                    const catAnswers = currentAns?.answer_payload?.category_answers || {};

                    return (
                      <>
                        {/* Mobile-Native Stacked Touch Cards (<sm) */}
                        <div className="sm:hidden space-y-3">
                          {statements.map((st, sIdx) => (
                            <div
                              key={st.id}
                              className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-3"
                            >
                              <div className="text-sm text-slate-900 font-medium leading-relaxed">
                                <span className="font-mono text-slate-500 mr-1.5">{sIdx + 1}.</span>
                                {st.text}
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                {labels.map((lbl) => {
                                  const picked = catAnswers[st.id] === lbl;
                                  return (
                                    <button
                                      key={lbl}
                                      type="button"
                                      onClick={() =>
                                        handleSelectCategory(currentQuestion, st.id, lbl)
                                      }
                                      className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                                        picked
                                          ? 'bg-[#0d6efd] border-[#0d6efd] text-white'
                                          : 'bg-white border-slate-300 text-slate-700 hover:border-blue-400'
                                      }`}
                                    >
                                      {picked && <Check className="w-3.5 h-3.5 shrink-0" />}
                                      <span className="truncate">{lbl}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Desktop/Tablet ANBK Matrix Table (sm+) */}
                        <div className="hidden sm:block overflow-x-auto border border-slate-200 rounded-xl">
                          <table className="w-full text-sm text-left">
                            <thead className="bg-slate-100 text-slate-800 font-bold border-b border-slate-200">
                              <tr>
                                <th className="py-3 px-4">Pernyataan</th>
                                {labels.map((lbl) => (
                                  <th key={lbl} className="py-3 px-3 text-center w-28">
                                    {lbl}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {statements.map((st, sIdx) => (
                                <tr key={st.id} className="hover:bg-slate-50/70">
                                  <td className="py-3.5 px-4 text-slate-900">
                                    <span className="font-mono text-slate-400 mr-2">{sIdx + 1}.</span>
                                    {st.text}
                                  </td>
                                  {labels.map((lbl) => {
                                    const picked = catAnswers[st.id] === lbl;
                                    return (
                                      <td key={lbl} className="py-3 px-3 text-center">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleSelectCategory(currentQuestion, st.id, lbl)
                                          }
                                          className={`w-7 h-7 rounded-full border-2 inline-flex items-center justify-center transition cursor-pointer ${
                                            picked
                                              ? 'border-[#0d6efd] bg-[#0d6efd]'
                                              : 'border-slate-300 bg-white hover:border-blue-400'
                                          }`}
                                          aria-label={`${st.text} - ${lbl}`}
                                        >
                                          {picked && <span className="w-2.5 h-2.5 rounded-full bg-white" />}
                                        </button>
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    );
                  })()}
              </div>
            </>
          )}
        </main>

        {/* Thumb-Zone Fixed Bottom ANBK Action Bar (56px) */}
        {examQuestions.length > 0 && currentQuestion && (
          <footer className="fixed bottom-0 inset-x-0 z-30 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 px-3 sm:px-6 flex items-center">
            <div className="max-w-4xl w-full mx-auto grid grid-cols-3 gap-2 items-center">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="min-h-[42px] px-2.5 sm:px-4 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1 transition cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>Sebelumnya</span>
              </button>

              <button
                type="button"
                onClick={() => handleToggleFlag(currentQuestion)}
                className={`min-h-[42px] px-2.5 sm:px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                  currentAns?.is_flagged
                    ? 'bg-amber-500 text-slate-950 ring-2 ring-amber-300'
                    : 'bg-amber-400 hover:bg-amber-500 text-slate-950'
                }`}
              >
                <Flag className="w-3.5 h-3.5 shrink-0" />
                <span>{currentAns?.is_flagged ? 'Ragu' : 'Ragu-ragu'}</span>
              </button>

              {currentIdx < examQuestions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIdx((i) => Math.min(examQuestions.length - 1, i + 1))}
                  className="min-h-[42px] px-2.5 sm:px-4 rounded-xl bg-[#0d6efd] hover:bg-[#0b5ed7] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1 transition cursor-pointer whitespace-nowrap"
                >
                  <span>Berikutnya</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setFinishChecked(false);
                    setShowFinishModal(true);
                  }}
                  className="min-h-[42px] px-2.5 sm:px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>Selesai</span>
                </button>
              )}
            </div>
          </footer>
        )}

        {/* MOBILE-NATIVE BOTTOM SHEET: DAFTAR SOAL ALA ANBK */}
        {showQuestionDrawer && (
          <div
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center"
            onClick={() => setShowQuestionDrawer(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl max-h-[85dvh] flex flex-col shadow-2xl overflow-hidden"
            >
              {/* Drag Handle for Mobile */}
              <div className="sm:hidden pt-3 pb-1 flex justify-center">
                <div className="w-10 h-1.5 bg-slate-300 rounded-full" />
              </div>

              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Daftar Soal</h3>
                  <p className="text-xs text-slate-500 tabular-nums">
                    Dijawab {answeredTotal} · Ragu {flaggedTotal} · Belum {unansweredTotal}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowQuestionDrawer(false)}
                  className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
                  aria-label="Tutup daftar soal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-4">
                <div className="grid grid-cols-5 sm:grid-cols-6 gap-2.5">
                  {examQuestions.map((q, idx) => {
                    const ans = answersMap[q.id];
                    const answered = isQuestionAnswered(q, ans);
                    const isCurrent = idx === currentIdx;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => {
                          setCurrentIdx(idx);
                          setShowQuestionDrawer(false);
                        }}
                        className={`min-h-[48px] rounded-xl font-mono text-sm font-bold border transition cursor-pointer relative ${
                          isCurrent
                            ? 'ring-2 ring-[#0d6efd] ring-offset-1 border-[#0d6efd] bg-slate-900 text-white'
                            : ans?.is_flagged
                            ? 'bg-amber-400 border-amber-500 text-slate-950'
                            : answered
                            ? 'bg-[#0d6efd] border-[#0d6efd] text-white'
                            : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>

                {/* Explicit Legend */}
                <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs text-slate-700">
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded bg-[#0d6efd] inline-block shrink-0" />
                    <span>Sudah Dijawab</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded bg-amber-400 border border-amber-500 inline-block shrink-0" />
                    <span>Ragu-ragu</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded bg-white border border-slate-300 inline-block shrink-0" />
                    <span>Belum Dijawab</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded bg-slate-900 inline-block shrink-0" />
                    <span>Soal Aktif</span>
                  </div>
                </div>
              </div>

              <div className="p-4 border-t border-slate-200 bg-slate-50">
                <button
                  type="button"
                  onClick={() => {
                    setShowQuestionDrawer(false);
                    setFinishChecked(false);
                    setShowFinishModal(true);
                  }}
                  className="w-full min-h-[46px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-full font-bold text-sm transition cursor-pointer"
                >
                  Kumpulkan Tes
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL KONFIRMASI TES SELESAI (ALA ANBK) */}
        {showFinishModal && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
              <div className="flex items-center gap-3 text-amber-600">
                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Konfirmasi Tes Selesai</h3>
                  <p className="text-xs text-slate-500">Periksa kembali status jawaban Anda.</p>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1.5 text-xs text-slate-700 tabular-nums">
                <div className="flex justify-between">
                  <span>Sudah Dijawab</span>
                  <span className="font-bold text-slate-900">{answeredTotal} soal</span>
                </div>
                <div className="flex justify-between">
                  <span>Ditandai Ragu-ragu</span>
                  <span className="font-bold text-amber-700">{flaggedTotal} soal</span>
                </div>
                <div className="flex justify-between">
                  <span>Belum Dijawab</span>
                  <span className="font-bold text-rose-700">{unansweredTotal} soal</span>
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={finishChecked}
                  onChange={(e) => setFinishChecked(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded accent-[#0d6efd]"
                />
                <span>
                  Saya yakin telah selesai mengerjakan dan ingin mengumpulkan seluruh jawaban tes.
                </span>
              </label>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowFinishModal(false)}
                  className="flex-1 min-h-[44px] bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-full text-xs font-bold cursor-pointer"
                >
                  Kembali
                </button>
                <button
                  type="button"
                  disabled={!finishChecked}
                  onClick={finalizeExamSubmission}
                  className="flex-1 min-h-[44px] bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white rounded-full text-xs font-bold cursor-pointer"
                >
                  Selesai & Kirim
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL PERBESAR GAMBAR SOAL */}
        {zoomedImageUrl && (
          <div
            className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
            onClick={() => setZoomedImageUrl(null)}
          >
            <div className="relative max-w-3xl w-full flex flex-col items-center">
              <button
                type="button"
                onClick={() => setZoomedImageUrl(null)}
                className="self-end mb-2 min-h-[40px] min-w-[40px] rounded-full bg-white text-slate-900 flex items-center justify-center cursor-pointer"
                aria-label="Tutup pratinjau gambar"
              >
                <X className="w-5 h-5" />
              </button>
              <img
                src={zoomedImageUrl}
                alt="Perbesaran Ilustrasi Soal"
                referrerPolicy="no-referrer"
                className="max-h-[80dvh] w-auto object-contain rounded-xl bg-white p-2"
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== 4. STATUS SELESAI TES ====================
  return (
    <div className="min-h-[100dvh] bg-[#eef2f6] flex flex-col">
      <header className="bg-[#0d5bd9] text-white h-12 sm:h-14 px-3 sm:px-6 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <TutWuriLogo size={28} className="shrink-0" />
          <span className="text-xs sm:text-sm font-bold truncate">
            {currentSchool?.name || 'SINTESA CBT'}
          </span>
        </div>
        <button
          type="button"
          onClick={logout}
          className="min-h-[36px] px-3 bg-white/15 hover:bg-rose-600 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Keluar</span>
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="max-w-[460px] w-full bg-white rounded-2xl sm:rounded-3xl shadow-[0_14px_40px_rgba(15,23,42,0.12)] border border-slate-200/70 p-6 sm:p-8 text-center space-y-5">
          <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>

          <div>
            <h1 className="text-xl font-bold text-slate-900">Tes Selesai</h1>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Seluruh jawaban Anda telah tersimpan dan tersinkronisasi ke portal Admin Sekolah serta Pengawas.
            </p>
          </div>

          <div className="text-left space-y-2.5 border-y border-slate-200 py-4 text-xs sm:text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Peserta</span>
              <span className="font-semibold text-slate-900 text-right">{studentFullName}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Username / NISN</span>
              <span className="font-mono text-slate-800">{studentUsername}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Mata Ujian</span>
              <span className="font-semibold text-slate-900 text-right">{activeExam?.title || '-'}</span>
            </div>
            {finalResultSummary && (
              <div className="flex justify-between gap-2 tabular-nums">
                <span className="text-slate-500">Soal Terjawab</span>
                <span className="font-bold text-slate-900">
                  {finalResultSummary.answered} / {finalResultSummary.total}
                </span>
              </div>
            )}
            {(() => {
              const showScoreNow = activeCentralRule
                ? activeCentralRule.show_result_to_student
                : schoolSettings.allow_student_review_score;

              if (finalResultSummary && showScoreNow) {
                return (
                  <div className="flex justify-between gap-2 tabular-nums">
                    <span className="text-slate-500">Nilai Akhir</span>
                    <span className="font-bold text-emerald-700">{finalResultSummary.score}</span>
                  </div>
                );
              }
              return (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Status Nilai</span>
                  <span className="font-semibold text-slate-700">Direkap oleh Sekolah / Pusat</span>
                </div>
              );
            })()}
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                setConfirmNameInput('');
                setTokenInput('');
                setConfirmError(null);
                setStage('confirm_data');
              }}
              className="w-full min-h-[46px] bg-[#0d6efd] hover:bg-[#0b5ed7] text-white font-semibold text-sm rounded-full shadow-sm transition cursor-pointer"
            >
              Kembali ke Konfirmasi Peserta
            </button>
            <button
              type="button"
              onClick={logout}
              className="w-full min-h-[42px] bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-full transition cursor-pointer"
            >
              Logout Peserta
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};

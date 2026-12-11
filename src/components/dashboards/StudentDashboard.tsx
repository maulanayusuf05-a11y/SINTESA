import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { tenantStore, generateUuid } from '../../lib/supabase';
import { ExamSession, Question, StudentAnswer } from '../../types/database';
import {
  Clock,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  FileQuestion,
  Flag,
  CheckSquare,
  AlertTriangle,
} from 'lucide-react';

interface StudentDashboardProps {
  activeTab: string;
}

const normalizeQType = (t: Question['type']): 'pg_tunggal' | 'pg_kompleks' | 'pg_kategori' => {
  if (t === 'pg_kompleks') return 'pg_kompleks';
  if (t === 'pg_kategori' || t === 'true_false') return 'pg_kategori';
  return 'pg_tunggal';
};

export const StudentDashboard: React.FC<StudentDashboardProps> = () => {
  const { user, currentSchool } = useAuth();
  const schoolId = currentSchool?.id || '';

  const exams = tenantStore.getExams(schoolId);
  const students = tenantStore.getStudents(schoolId);
  const studentRecord = students.find(
    (s) =>
      s.id === user?.id ||
      (s.user_id && s.user_id === user?.id) ||
      (user?.email && s.nisn === user.email.split('@')[0])
  );

  const availableExams = exams.filter((e) => e.status === 'ongoing' || e.status === 'scheduled');
  const [selectedExamId, setSelectedExamId] = useState<string>(
    availableExams[0]?.id || exams[0]?.id || ''
  );
  const activeExam =
    exams.find((e) => e.id === selectedExamId) || availableExams[0] || exams[0] || null;

  // State Pengerjaan Ujian
  const [examState, setExamState] = useState<'overview' | 'token_entry' | 'in_exam' | 'submitted'>('overview');
  const [tokenInput, setTokenInput] = useState('');
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(3600);
  const [activeSession, setActiveSession] = useState<ExamSession | null>(null);

  // Soal & Jawaban
  const [examQuestions, setExamQuestions] = useState<Question[]>([]);
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [answersMap, setAnswersMap] = useState<Record<string, StudentAnswer>>({});
  const [showFinishModal, setShowFinishModal] = useState(false);
  const [finalResultSummary, setFinalResultSummary] = useState<{
    answered: number;
    total: number;
    score: number;
  } | null>(null);

  const secondsRef = useRef(secondsLeft);
  secondsRef.current = secondsLeft;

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
      }
    });

    if (totalWeight <= 0) return 0;
    return Math.round((earnedWeight / totalWeight) * 100 * 100) / 100;
  };

  // Timer Effect saat ujian berlangsung + sinkronisasi sisa waktu berkala
  useEffect(() => {
    if (examState !== 'in_exam') return;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleFinishSession();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const progressSync = setInterval(() => {
      if (activeSession) {
        tenantStore.updateSession({
          ...activeSession,
          remaining_seconds: secondsRef.current,
          answered_count: countAnsweredQuestions(examQuestions, answersMap),
          total_questions: examQuestions.length,
        });
      }
    }, 15000);

    return () => {
      clearInterval(timer);
      clearInterval(progressSync);
    };
  }, [examState, activeSession?.id]);

  // Validasi Token Ujian
  const handleValidateToken = (e: React.FormEvent) => {
    e.preventDefault();
    setTokenError(null);

    if (!activeExam) {
      setTokenError('Belum ada jadwal ujian aktif yang ditetapkan untuk sekolah Anda.');
      return;
    }

    const entered = tokenInput.trim().toUpperCase();
    const latestTokens = tenantStore.getTokens(schoolId);
    const validSchoolToken = latestTokens.find((t) => {
      if (t.token_code.toUpperCase() !== entered || !t.is_active) return false;
      if (t.exam_id && t.exam_id !== activeExam.id) return false;
      if (t.valid_until) {
        const exp = Date.parse(t.valid_until);
        if (!Number.isNaN(exp) && exp <= Date.now()) return false;
      }
      return true;
    });

    if (!validSchoolToken) {
      setTokenError(
        'Token ujian tidak valid, tidak sesuai paket ujian, atau sudah kedaluwarsa. Silakan minta token aktif yang dirilis Admin Sekolah / Pengawas ruangan.'
      );
      return;
    }

    // Muat butir soal dari Bank Soal ujian aktif
    let loadedQuestions = tenantStore.getQuestions(activeExam.question_bank_id, schoolId);
    if (activeExam.randomize_questions && loadedQuestions.length > 1) {
      loadedQuestions = [...loadedQuestions].sort(() => Math.random() - 0.5);
    }

    const studentId = studentRecord?.id || user?.id || generateUuid();
    const existingSessions = tenantStore.getSessions(schoolId);
    const existingSession = existingSessions.find(
      (s) => s.exam_id === activeExam.id && s.student_id === studentId && s.status !== 'submitted'
    );

    const duration = (activeExam.duration_minutes || 60) * 60;
    const now = new Date().toISOString();

    const sessionToUse: ExamSession = existingSession
      ? {
          ...existingSession,
          status: 'in_progress',
          started_at: existingSession.started_at || now,
          remaining_seconds: existingSession.remaining_seconds > 0 ? existingSession.remaining_seconds : duration,
          total_questions: loadedQuestions.length,
          browser_info: navigator.userAgent.slice(0, 60),
        }
      : {
          id: generateUuid(),
          school_id: schoolId,
          exam_id: activeExam.id,
          student_id: studentId,
          student_name: user?.full_name || studentRecord?.full_name || 'Peserta Didik',
          student_nisn: studentRecord?.nisn || (user?.email ? user.email.split('@')[0] : '-'),
          class_name: studentRecord?.class_name || '-',
          status: 'in_progress',
          started_at: now,
          remaining_seconds: duration,
          answered_count: 0,
          total_questions: loadedQuestions.length,
          browser_info: navigator.userAgent.slice(0, 60),
          created_at: now,
        };

    // Pulihkan jawaban jika melanjutkan sesi
    const prevAnswers = tenantStore.getStudentAnswers(sessionToUse.id);
    const restoredMap: Record<string, StudentAnswer> = {};
    prevAnswers.forEach((a) => {
      restoredMap[a.question_id] = a;
    });
    sessionToUse.answered_count = countAnsweredQuestions(loadedQuestions, restoredMap);

    tenantStore.updateSession(sessionToUse);
    setExamQuestions(loadedQuestions);
    setAnswersMap(restoredMap);
    setCurrentIdx(0);
    setActiveSession(sessionToUse);
    setSecondsLeft(sessionToUse.remaining_seconds);
    setExamState('in_exam');

    tenantStore.addAuditLog({
      school_id: schoolId,
      user_id: user?.id || 'student',
      user_role: 'student',
      user_email: user?.email || '',
      action: 'START_EXAM',
      entity_type: 'EXAM_SESSION',
      entity_id: activeExam.id,
      details: { token_used: entered, exam_title: activeExam.title },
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

  const handleFinishSession = () => {
    const answered = countAnsweredQuestions(examQuestions, answersMap);
    const total = examQuestions.length;
    const score = computeAutoScore(examQuestions, answersMap);

    if (activeSession) {
      tenantStore.updateSession({
        ...activeSession,
        status: 'submitted',
        finished_at: new Date().toISOString(),
        remaining_seconds: 0,
        answered_count: answered,
        total_questions: total,
        score,
      });
    }

    setShowFinishModal(false);
    setFinalResultSummary({ answered, total, score });
    setExamState('submitted');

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
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const displayNisn = studentRecord?.nisn || (user?.email ? user.email.split('@')[0] : '-');
  const currentQuestion = examQuestions[currentIdx] || null;
  const answeredTotal = countAnsweredQuestions(examQuestions, answersMap);

  return (
    <div className="space-y-6">
      {/* 1. STATE: OVERVIEW / BERANDA PESERTA DIDIK */}
      {examState === 'overview' && (
        <>
          <div className="bg-gradient-to-r from-emerald-700 via-teal-700 to-slate-900 rounded-2xl p-6 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center font-bold text-2xl border border-white/30">
                {user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'S'}
              </div>
              <div>
                <span className="px-2 py-0.5 bg-emerald-400/30 text-emerald-100 rounded text-[10px] font-bold uppercase tracking-wider">
                  Peserta Didik Terdaftar
                </span>
                <h1 className="text-xl sm:text-2xl font-black tracking-tight mt-0.5">
                  {user?.full_name || 'Peserta Didik'}
                </h1>
                <p className="text-xs text-emerald-100 mt-1 flex flex-wrap items-center gap-2">
                  <span>{currentSchool?.name || 'Sekolah Belum Ditautkan'}</span>
                  <span>•</span>
                  <span>{studentRecord?.class_name || 'Rombel Belum Diatur'}</span>
                  <span>•</span>
                  <span className="font-mono bg-black/20 px-2 py-0.5 rounded">
                    NISN: {displayNisn}
                  </span>
                </p>
              </div>
            </div>

            <div className="bg-white/10 p-3.5 rounded-xl border border-white/20 text-xs">
              <div className="text-emerald-200 font-bold mb-1">Status Sesi Ujian:</div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping"></span>
                <span className="font-semibold text-white">
                  {activeExam ? 'Jadwal Ujian Tersedia' : 'Menunggu Jadwal Ujian'}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-emerald-600" />
                Daftar Asesmen / Ujian Hari Ini
              </h2>
              <p className="text-xs text-slate-500">
                Pilih mata pelajaran yang dijadwalkan oleh sekolah Anda dan masukkan token pengawas
              </p>
            </div>

            {availableExams.length > 0 ? (
              <div className="space-y-3">
                {availableExams.map((ex) => {
                  const qCount = tenantStore.getQuestions(ex.question_bank_id, schoolId).length;
                  return (
                    <div
                      key={ex.id}
                      className="p-5 bg-gradient-to-br from-slate-50 to-blue-50/40 border border-slate-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <span className="px-2 py-0.5 bg-blue-100 text-blue-800 rounded text-[10px] font-bold uppercase">
                          {ex.subject_name || 'Mata Pelajaran'}
                        </span>
                        <h3 className="text-base font-bold text-slate-900">{ex.title}</h3>
                        <div className="text-xs text-slate-500 flex flex-wrap items-center gap-3">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            Durasi: {ex.duration_minutes} Menit
                          </span>
                          <span>•</span>
                          <span>{qCount} Butir Soal</span>
                          <span>•</span>
                          <span>KKM: {ex.passing_grade}</span>
                        </div>
                      </div>

                      <div>
                        <button
                          onClick={() => {
                            setSelectedExamId(ex.id);
                            setTokenError(null);
                            setTokenInput('');
                            setExamState('token_entry');
                          }}
                          className="w-full sm:w-auto px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md transition flex items-center justify-center gap-2"
                        >
                          <span>Masuk Ruang Ujian</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-8 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl bg-slate-50">
                Belum ada jadwal ujian aktif untuk kelas Anda saat ini.
              </div>
            )}
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 text-amber-900 text-xs space-y-2">
            <div className="font-bold flex items-center gap-2 text-amber-800 text-sm">
              <Sparkles className="w-4 h-4 text-amber-600" />
              Petunjuk Mengerjakan Ujian:
            </div>
            <ul className="list-disc list-inside space-y-1 text-amber-800/90 pl-1">
              <li>Berdoa sebelum memulai mengerjakan soal ujian.</li>
              <li>Minta <strong>Token Ujian</strong> yang sedang aktif kepada Guru Pengawas di ruangan Anda.</li>
              <li>Perhatikan jenis soal: <strong>PG Tunggal</strong> (pilih 1), <strong>PG Kompleks</strong> (pilih lebih dari 1), dan <strong>PG Kategori</strong> (pilih kategori tiap pernyataan).</li>
              <li>Pastikan semua jawaban sudah diperiksa sebelum menekan tombol Selesai.</li>
            </ul>
          </div>
        </>
      )}

      {/* 2. STATE: TOKEN ENTRY */}
      {examState === 'token_entry' && (
        <div className="max-w-md mx-auto bg-white rounded-2xl border border-slate-200 shadow-xl p-6 sm:p-8 space-y-5">
          <div className="text-center space-y-1">
            <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-2">
              <KeyRound className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-slate-900">Masukkan Token Ujian</h2>
            <p className="text-xs text-slate-500">
              {activeExam?.title} {activeExam?.subject_name ? `(${activeExam.subject_name})` : ''}
            </p>
          </div>

          {tokenError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-xs text-red-800">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{tokenError}</span>
            </div>
          )}

          <form onSubmit={handleValidateToken} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 text-center">
                Kode Token Ujian
              </label>
              <input
                type="text"
                required
                maxLength={10}
                placeholder="Masukkan token aktif"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value.toUpperCase())}
                className="w-full text-center text-xl font-mono font-bold tracking-widest px-4 py-3 border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-500 uppercase"
              />
              <span className="text-[11px] text-slate-400 block text-center mt-1">
                Token diberikan oleh Guru Pengawas di ruang ujian
              </span>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setExamState('overview')}
                className="flex-1 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition"
              >
                Kembali
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-md transition"
              >
                Verifikasi Token
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 3. STATE: IN EXAM */}
      {examState === 'in_exam' && (
        <div className="space-y-4">
          <div className="bg-slate-900 text-white rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
            <div>
              <div className="text-[10px] uppercase font-bold text-emerald-400">
                {activeExam?.subject_name || 'Sesi Ujian'} • {studentRecord?.class_name || 'Peserta'}
              </div>
              <h2 className="text-sm font-bold text-white truncate max-w-sm sm:max-w-md">
                {activeExam?.title}
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <div className="px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-xs font-semibold text-emerald-300">
                Dijawab: {answeredTotal} / {examQuestions.length}
              </div>
              <div className="flex items-center gap-2 bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-700">
                <Clock className="w-4 h-4 text-amber-400 animate-pulse" />
                <span className="font-mono text-sm font-bold text-amber-300">
                  {formatTime(secondsLeft)}
                </span>
              </div>
            </div>
          </div>

          {examQuestions.length === 0 || !currentQuestion ? (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-8 text-center space-y-4 max-w-xl mx-auto">
              <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto">
                <FileQuestion className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-slate-900">Sesi Ujian Terverifikasi</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Token ujian valid dan kehadiran Anda tercatat pada pemantauan pengawas, namun Bank Soal untuk ujian ini belum memiliki butir soal.
                </p>
              </div>
              <button
                onClick={handleFinishSession}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition"
              >
                Akhiri Sesi
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left: Question Area */}
              <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-5">
                {(() => {
                  const norm = normalizeQType(currentQuestion.type);
                  const ans = answersMap[currentQuestion.id];
                  const selectedKeys = ans?.answer_payload?.selected_keys || [];
                  const catAnswers = ans?.answer_payload?.category_answers || {};

                  return (
                    <>
                      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                          <span className="px-3 py-1 rounded-lg bg-slate-900 text-white text-xs font-bold">
                            Soal No. {currentIdx + 1}
                          </span>
                          <span
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                              norm === 'pg_tunggal'
                                ? 'bg-blue-50 text-blue-700 border-blue-200'
                                : norm === 'pg_kompleks'
                                ? 'bg-purple-50 text-purple-700 border-purple-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {norm === 'pg_tunggal'
                              ? 'PG Tunggal (Pilih 1 Jawaban)'
                              : norm === 'pg_kompleks'
                              ? 'PG Kompleks (Boleh Pilih Lebih dari 1)'
                              : 'PG Kategori (Pilih Kategori Tiap Pernyataan)'}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleFlag(currentQuestion)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition ${
                            ans?.is_flagged
                              ? 'bg-amber-100 border-amber-400 text-amber-900'
                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          <Flag className="w-3.5 h-3.5" />
                          <span>{ans?.is_flagged ? 'Ragu-ragu' : 'Tandai Ragu'}</span>
                        </button>
                      </div>

                      <div className="text-sm sm:text-base text-slate-900 leading-relaxed whitespace-pre-line font-medium">
                        {currentQuestion.prompt}
                      </div>

                      {/* Options UI per type */}
                      {norm === 'pg_tunggal' && (
                        <div className="space-y-2.5">
                          {(currentQuestion.options || []).map((opt) => {
                            const isPicked = selectedKeys[0] === opt.option_key;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => handleSelectSingle(currentQuestion, opt.option_key, opt.id)}
                                className={`w-full text-left p-3.5 rounded-xl border-2 flex items-start gap-3 transition ${
                                  isPicked
                                    ? 'bg-blue-50 border-blue-600 text-blue-950 shadow-xs'
                                    : 'bg-white border-slate-200 hover:border-blue-300 text-slate-700'
                                }`}
                              >
                                <span
                                  className={`w-7 h-7 rounded-full font-mono font-bold text-xs flex items-center justify-center shrink-0 ${
                                    isPicked
                                      ? 'bg-blue-600 text-white'
                                      : 'bg-slate-100 text-slate-700 border border-slate-300'
                                  }`}
                                >
                                  {opt.option_key}
                                </span>
                                <span className="text-xs sm:text-sm pt-0.5 leading-relaxed">
                                  {opt.option_text}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {norm === 'pg_kompleks' && (
                        <div className="space-y-2.5">
                          <div className="text-[11px] font-semibold text-purple-700 bg-purple-50 border border-purple-200 px-3 py-1.5 rounded-lg">
                            Petunjuk: Anda dapat mencentang lebih dari satu jawaban yang benar.
                          </div>
                          {(currentQuestion.options || []).map((opt) => {
                            const isChecked = selectedKeys.includes(opt.option_key);
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => handleToggleComplex(currentQuestion, opt.option_key)}
                                className={`w-full text-left p-3.5 rounded-xl border-2 flex items-start gap-3 transition ${
                                  isChecked
                                    ? 'bg-purple-50 border-purple-600 text-purple-950 shadow-xs'
                                    : 'bg-white border-slate-200 hover:border-purple-300 text-slate-700'
                                }`}
                              >
                                <span
                                  className={`w-7 h-7 rounded-lg font-mono font-bold text-xs flex items-center justify-center shrink-0 ${
                                    isChecked
                                      ? 'bg-purple-600 text-white'
                                      : 'bg-slate-100 text-slate-700 border border-slate-300'
                                  }`}
                                >
                                  {isChecked ? <CheckSquare className="w-4 h-4" /> : opt.option_key}
                                </span>
                                <span className="text-xs sm:text-sm pt-0.5 leading-relaxed">
                                  {opt.option_text}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {norm === 'pg_kategori' && (() => {
                        const labels =
                          currentQuestion.category_labels &&
                          currentQuestion.category_labels.length >= 2
                            ? currentQuestion.category_labels
                            : ['Benar', 'Salah'];
                        const statements = currentQuestion.category_statements || [];
                        return (
                          <div className="overflow-x-auto border border-slate-200 rounded-xl">
                            <table className="w-full text-xs sm:text-sm text-left">
                              <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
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
                                    <td className="py-3 px-4 text-slate-800">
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
                                            className={`w-6 h-6 rounded-full border-2 inline-flex items-center justify-center transition ${
                                              picked
                                                ? 'border-amber-600 bg-amber-600'
                                                : 'border-slate-300 bg-white hover:border-amber-400'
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
                        );
                      })()}

                      {/* Navigation Footer */}
                      <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                        <button
                          type="button"
                          disabled={currentIdx === 0}
                          onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                          className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          <span>Sebelumnya</span>
                        </button>

                        {currentIdx < examQuestions.length - 1 ? (
                          <button
                            type="button"
                            onClick={() =>
                              setCurrentIdx((i) => Math.min(examQuestions.length - 1, i + 1))
                            }
                            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 transition"
                          >
                            <span>Berikutnya</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setShowFinishModal(true)}
                            className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition"
                          >
                            Selesai &amp; Kumpulkan
                          </button>
                        )}
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* Right: Question Navigator */}
              <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4 h-fit">
                <div className="pb-2 border-b border-slate-100">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Navigasi Nomor Soal
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Terjawab {answeredTotal} dari {examQuestions.length} soal
                  </p>
                </div>

                <div className="grid grid-cols-5 gap-2">
                  {examQuestions.map((q, idx) => {
                    const ans = answersMap[q.id];
                    const answered = isQuestionAnswered(q, ans);
                    const isCurrent = idx === currentIdx;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setCurrentIdx(idx)}
                        className={`h-10 rounded-xl font-mono text-xs font-bold border transition ${
                          isCurrent
                            ? 'ring-2 ring-blue-600 border-blue-600 bg-blue-600 text-white'
                            : ans?.is_flagged
                            ? 'bg-amber-100 border-amber-400 text-amber-900'
                            : answered
                            ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-1.5 text-[11px] text-slate-600">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-400 inline-block" />
                    <span>Sudah Dijawab</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded bg-amber-100 border border-amber-400 inline-block" />
                    <span>Ditandai Ragu-ragu</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded bg-slate-50 border border-slate-200 inline-block" />
                    <span>Belum Dijawab</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowFinishModal(true)}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition"
                >
                  Akhiri &amp; Kumpulkan Jawaban
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. STATE: SUBMITTED */}
      {examState === 'submitted' && (
        <div className="max-w-md mx-auto bg-white rounded-2xl border border-slate-200 shadow-xl p-8 text-center space-y-4">
          <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Sesi Ujian Selesai!</h2>
            <p className="text-xs text-slate-500 mt-1">
              Seluruh jawaban Anda telah disimpan ke sistem sekolah dan tercatat oleh pengawas.
            </p>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700 text-left space-y-1.5 font-mono">
            <div>Peserta: {user?.full_name}</div>
            <div>Mata Pelajaran: {activeExam?.subject_name || '-'}</div>
            {finalResultSummary && (
              <>
                <div>
                  Terjawab: {finalResultSummary.answered} / {finalResultSummary.total} Soal
                </div>
                <div className="font-bold text-emerald-700">
                  Skor Sementara: {finalResultSummary.score}
                </div>
              </>
            )}
          </div>

          <button
            onClick={() => setExamState('overview')}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl transition"
          >
            Kembali ke Beranda Peserta
          </button>
        </div>
      )}

      {/* MODAL KONFIRMASI KUMPULKAN UJIAN */}
      {showFinishModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-3 text-amber-600">
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Kumpulkan Jawaban Sekarang?</h3>
                <p className="text-xs text-slate-500">Pastikan seluruh soal sudah diperiksa.</p>
              </div>
            </div>
            <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-200">
              Anda baru menjawab <strong>{answeredTotal}</strong> dari{' '}
              <strong>{examQuestions.length}</strong> soal. Setelah dikumpulkan, Anda tidak dapat mengubah jawaban lagi.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowFinishModal(false)}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
              >
                Periksa Lagi
              </button>
              <button
                type="button"
                onClick={handleFinishSession}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold"
              >
                Ya, Kumpulkan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { tenantStore } from '../../../lib/supabase';
import { School, ExamSession, QuestionBank, Question, StudentAnswer } from '../../../types/database';
import { TkaRekapLaporanView } from './TkaRekapLaporanView';
import {
  FileText,
  BarChart3,
  ClipboardCheck,
  Download,
  CheckCircle,
} from 'lucide-react';

interface TkaHasilAnalisisViewProps {
  subTab?: string;
  onNavigate?: (sub: string) => void;
  hideTopBar?: boolean;
}

export const TkaHasilAnalisisView: React.FC<TkaHasilAnalisisViewProps> = ({
  subTab = 'rekapitulasi_hasil',
  onNavigate,
  hideTopBar = false,
}) => {
  const normalizeSubTab = (tab?: string) => {
    if (tab === 'analisis_nilai') return 'analisis_nilai';
    if (tab === 'analisis_butir_soal') return 'analisis_butir_soal';
    return 'rekapitulasi_hasil';
  };

  const [activeSubTab, setActiveSubTab] = useState<string>(normalizeSubTab(subTab));

  useEffect(() => {
    setActiveSubTab(normalizeSubTab(subTab));
  }, [subTab]);

  const handleTabChange = (tab: string) => {
    setActiveSubTab(tab);
    if (onNavigate) onNavigate(tab);
  };

  const [schools] = useState<School[]>(() => tenantStore.getSchools());
  const [exams] = useState(() => tenantStore.getExams());
  const [sessions] = useState<ExamSession[]>(() => tenantStore.getSessions());
  const [banks] = useState<QuestionBank[]>(() => tenantStore.getQuestionBanks());
  const [questions] = useState<Question[]>(() => tenantStore.getQuestions());
  const [answers] = useState<StudentAnswer[]>(() => tenantStore.getStudentAnswers());

  const [scoreSchoolFilter, setScoreSchoolFilter] = useState('all');
  const [scoreExamFilter, setScoreExamFilter] = useState('all');
  const [itemBankId, setItemBankId] = useState<string>(() => banks[0]?.id || 'all');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  // =========================================================================
  // ANALISIS NILAI CALCULATIONS
  // =========================================================================
  const gradedSessions = sessions.filter((s) => {
    const matchScore = typeof s.score === 'number';
    const matchSchool = scoreSchoolFilter === 'all' || s.school_id === scoreSchoolFilter;
    const matchExam = scoreExamFilter === 'all' || s.exam_id === scoreExamFilter;
    return matchScore && matchSchool && matchExam;
  });

  const numericScores = gradedSessions.map((s) => Number(s.score ?? 0)).sort((a, b) => a - b);
  const count = numericScores.length;
  const avgScore = count > 0 ? numericScores.reduce((a, b) => a + b, 0) / count : 0;
  const maxScore = count > 0 ? numericScores[count - 1] : 0;
  const minScore = count > 0 ? numericScores[0] : 0;
  const medianScore =
    count === 0
      ? 0
      : count % 2 === 1
      ? numericScores[Math.floor(count / 2)]
      : (numericScores[count / 2 - 1] + numericScores[count / 2]) / 2;

  const buckets = [
    { label: 'Sangat Mahir (85 - 100)', count: numericScores.filter((v) => v >= 85).length, color: 'bg-emerald-600' },
    { label: 'Cakap (70 - 84)', count: numericScores.filter((v) => v >= 70 && v < 85).length, color: 'bg-blue-600' },
    { label: 'Dasar (55 - 69)', count: numericScores.filter((v) => v >= 55 && v < 70).length, color: 'bg-amber-500' },
    { label: 'Perlu Bimbingan (< 55)', count: numericScores.filter((v) => v < 55).length, color: 'bg-rose-600' },
  ];

  const handleExportScoreAnalysis = () => {
    const rows = schools.map((sch) => {
      const schScores = gradedSessions
        .filter((s) => s.school_id === sch.id)
        .map((s) => Number(s.score ?? 0));
      const schAvg = schScores.length
        ? (schScores.reduce((a, b) => a + b, 0) / schScores.length).toFixed(1)
        : '0';
      const schPassed = schScores.filter((v) => v >= 70).length;
      return [
        sch.npsn,
        sch.name,
        schScores.length,
        schAvg,
        schScores.length ? Math.max(...schScores) : '-',
        schScores.length ? Math.min(...schScores) : '-',
        schScores.length ? `${Math.round((schPassed / schScores.length) * 100)}%` : '0%',
      ];
    });
    const ws = XLSX.utils.aoa_to_sheet([
      ['NPSN', 'Sekolah', 'Peserta Dinilai', 'Rata-Rata', 'Tertinggi', 'Terendah', 'Ketuntasan (>=70)'],
      ...(rows.length ? rows : [['-', 'Belum ada data', 0, 0, '-', '-', '0%']]),
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Analisis Nilai');
    XLSX.writeFile(wb, `analisis_nilai_${new Date().toISOString().slice(0, 10)}.xlsx`);
    showToast('Analisis nilai berhasil diunduh ke Excel.');
  };

  // =========================================================================
  // ANALISIS BUTIR SOAL CALCULATIONS
  // =========================================================================
  const targetQuestions = questions.filter((q) => itemBankId === 'all' || q.bank_id === itemBankId);

  const isAnswerCorrect = (q: Question, ans: StudentAnswer): boolean => {
    if (q.type === 'pg_kategori') {
      const stmts = q.category_statements || [];
      if (stmts.length === 0) return false;
      const picked = ans.answer_payload?.category_answers || {};
      return stmts.every((st) => picked[st.id] === st.correct_category);
    }
    if (q.type === 'pg_kompleks') {
      const correctKeys = (q.options || [])
        .filter((o) => o.is_correct)
        .map((o) => o.option_key)
        .sort();
      const pickedKeys = [...(ans.answer_payload?.selected_keys || [])].sort();
      return (
        correctKeys.length > 0 &&
        correctKeys.length === pickedKeys.length &&
        correctKeys.every((k, i) => k === pickedKeys[i])
      );
    }
    if (q.type === 'survei_karakter' || q.type === 'survei_lingkungan_belajar') {
      const chosenKey = ans.answer_payload?.selected_keys?.[0];
      const correctOpt = (q.options || []).find((o) => o.is_correct);
      if (!correctOpt) {
        return Boolean(chosenKey || ans.selected_option_id || ans.answer_text);
      }
      return (
        ans.selected_option_id === correctOpt.id ||
        ans.selected_option_id === correctOpt.option_key ||
        ans.answer_text === correctOpt.option_key ||
        chosenKey === correctOpt.option_key
      );
    }
    // pg_tunggal / multiple_choice
    const correctOpt = (q.options || []).find((o) => o.is_correct);
    if (!correctOpt) return false;
    return (
      ans.selected_option_id === correctOpt.id ||
      ans.selected_option_id === correctOpt.option_key ||
      ans.answer_text === correctOpt.option_key
    );
  };

  const itemStats = targetQuestions.map((q) => {
    const qAnswers = answers.filter((a) => a.question_id === q.id);
    const totalResp = qAnswers.length;
    const correctCount = qAnswers.filter((a) => isAnswerCorrect(q, a)).length;
    const wrongCount = Math.max(0, totalResp - correctCount);
    const pIndex = totalResp > 0 ? correctCount / totalResp : null;
    const difficulty =
      pIndex === null
        ? 'Belum Ada Data'
        : pIndex >= 0.7
        ? 'Mudah'
        : pIndex >= 0.3
        ? 'Sedang'
        : 'Sukar';

    return {
      question: q,
      totalResp,
      correctCount,
      wrongCount,
      pPct: pIndex !== null ? Math.round(pIndex * 100) : null,
      difficulty,
    };
  });

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed top-16 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl border border-slate-700 text-xs font-semibold flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header & Subtabs */}
      {!hideTopBar && (
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">Hasil dan Analisis</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Rekapitulasi hasil ujian, statistik capaian nilai, dan analisis kualitas butir soal.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            <button
              onClick={() => handleTabChange('rekapitulasi_hasil')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                activeSubTab === 'rekapitulasi_hasil'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Rekapitulasi Hasil</span>
            </button>
            <button
              onClick={() => handleTabChange('analisis_nilai')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                activeSubTab === 'analisis_nilai'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Analisis Nilai</span>
            </button>
            <button
              onClick={() => handleTabChange('analisis_butir_soal')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                activeSubTab === 'analisis_butir_soal'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>Analisis Butir Soal</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: REKAPITULASI HASIL */}
      {activeSubTab === 'rekapitulasi_hasil' && <TkaRekapLaporanView subTab="kehadiran" />}

      {/* TAB 2: ANALISIS NILAI */}
      {activeSubTab === 'analisis_nilai' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Statistik & Distribusi Nilai</h2>
                <p className="text-xs text-slate-500">
                  Dihitung langsung dari sesi peserta yang telah tersimpan nilainya.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={scoreSchoolFilter}
                  onChange={(e) => setScoreSchoolFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="all">Semua Sekolah</option>
                  {schools.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={scoreExamFilter}
                  onChange={(e) => setScoreExamFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="all">Semua Paket Ujian</option>
                  {exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.title}
                    </option>
                  ))}
                </select>
                <button
                  onClick={handleExportScoreAnalysis}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Ekspor Excel</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="text-xs text-slate-500">Rata-Rata Nasional</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-blue-700 mt-1">
                  {avgScore.toFixed(1)}
                </div>
              </div>
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="text-xs text-slate-500">Nilai Median</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {medianScore.toFixed(1)}
                </div>
              </div>
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="text-xs text-slate-500">Nilai Tertinggi</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                  {maxScore.toFixed(0)}
                </div>
              </div>
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="text-xs text-slate-500">Nilai Terendah</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-rose-700 mt-1">
                  {minScore.toFixed(0)}
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <div className="text-xs font-bold text-slate-800">
                Sebaran Kategori Nilai ({count} Peserta Dinilai)
              </div>
              {buckets.map((b) => {
                const pct = count > 0 ? Math.round((b.count / count) * 100) : 0;
                return (
                  <div key={b.label} className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-700 font-medium">{b.label}</span>
                      <span className="font-mono tabular-nums font-bold text-slate-900">
                        {b.count} siswa ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className={`${b.color} h-full`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="overflow-x-auto pt-2">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-y border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Sekolah</th>
                    <th className="py-2.5 px-3 text-right">Peserta Dinilai</th>
                    <th className="py-2.5 px-3 text-right">Rata-Rata</th>
                    <th className="py-2.5 px-3 text-right">Tertinggi</th>
                    <th className="py-2.5 px-3 text-right">Terendah</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {schools.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        Belum ada data sekolah.
                      </td>
                    </tr>
                  ) : (
                    schools.map((sch) => {
                      const sc = gradedSessions
                        .filter((s) => s.school_id === sch.id)
                        .map((s) => Number(s.score ?? 0));
                      const avg = sc.length
                        ? (sc.reduce((a, b) => a + b, 0) / sc.length).toFixed(1)
                        : '-';
                      return (
                        <tr key={sch.id} className="hover:bg-slate-50/80">
                          <td className="py-2.5 px-3 font-semibold text-slate-900">{sch.name}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">{sc.length}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-blue-700">
                            {avg}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {sc.length ? Math.max(...sc) : '-'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {sc.length ? Math.min(...sc) : '-'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ANALISIS BUTIR SOAL */}
      {activeSubTab === 'analisis_butir_soal' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Analisis Tingkat Kesukaran Butir Soal</h2>
              <p className="text-xs text-slate-500">
                Rasio jawaban benar (indeks P) per butir soal dari lembar jawaban peserta yang tercatat.
              </p>
            </div>
            <select
              value={itemBankId}
              onChange={(e) => setItemBankId(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Semua Bank Soal ({questions.length} soal)</option>
              {banks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">No</th>
                  <th className="py-2.5 px-3">Tipe</th>
                  <th className="py-2.5 px-3">Pertanyaan</th>
                  <th className="py-2.5 px-3 text-right">Responden</th>
                  <th className="py-2.5 px-3 text-right">Benar</th>
                  <th className="py-2.5 px-3 text-right">Salah</th>
                  <th className="py-2.5 px-3 text-right">Indeks Benar</th>
                  <th className="py-2.5 px-3">Klasifikasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {itemStats.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      Belum ada butir soal pada bank soal yang dipilih.
                    </td>
                  </tr>
                ) : (
                  itemStats.map((st, idx) => (
                    <tr key={st.question.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-3 font-mono tabular-nums text-slate-500">
                        {st.question.question_number || idx + 1}
                      </td>
                      <td className="py-3 px-3 font-medium text-blue-700 whitespace-nowrap">
                        {st.question.type === 'pg_tunggal'
                          ? 'PG Tunggal'
                          : st.question.type === 'pg_kompleks'
                          ? 'PG Kompleks'
                          : st.question.type === 'pg_kategori'
                          ? 'PG Kategori'
                          : st.question.type === 'survei_karakter'
                          ? 'Survei Karakter'
                          : st.question.type === 'survei_lingkungan_belajar'
                          ? 'Survei Lingkungan Belajar'
                          : st.question.type}
                      </td>
                      <td className="py-3 px-3 text-slate-700 max-w-md">
                        <p className="line-clamp-2">{st.question.prompt}</p>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">{st.totalResp}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                        {st.correctCount}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-rose-700 font-semibold">
                        {st.wrongCount}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-bold">
                        {st.pPct !== null ? `${st.pPct}%` : '-'}
                      </td>
                      <td className="py-3 px-3 font-semibold">
                        <span
                          className={
                            st.difficulty === 'Mudah'
                              ? 'text-emerald-700'
                              : st.difficulty === 'Sedang'
                              ? 'text-blue-700'
                              : st.difficulty === 'Sukar'
                              ? 'text-rose-700'
                              : 'text-slate-400'
                          }
                        >
                          {st.difficulty}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

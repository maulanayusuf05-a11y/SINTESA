import React, { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import { tenantStore } from '../../../lib/supabase';
import { schoolAdminStore } from '../../../lib/schoolAdminStore';
import { TutWuriLogo } from '../../common/TutWuriLogo';
import { Exam, Question, StudentAnswer } from '../../../types/database';
import {
  BarChart2,
  CheckCircle,
  FileSpreadsheet,
  FileText,
  Printer,
  Users,
  TrendingUp,
  ListChecks,
} from 'lucide-react';

interface SchoolRekapLaporanViewProps {
  schoolId: string;
  subTab?: string;
}

const normalizeTab = (
  t?: string
): 'rekapitulasi_hasil' | 'analisis_nilai' | 'analisis_butir_soal' | 'laporan_ujian' => {
  if (t === 'analisis_nilai') return 'analisis_nilai';
  if (t === 'analisis_butir_soal') return 'analisis_butir_soal';
  if (t === 'laporan_ujian' || t === 'laporan' || t === 'bap') return 'laporan_ujian';
  return 'rekapitulasi_hasil';
};

export const SchoolRekapLaporanView: React.FC<SchoolRekapLaporanViewProps> = ({
  schoolId,
  subTab = 'rekapitulasi_hasil',
}) => {
  const [activeSubTab, setActiveSubTab] = useState<
    'rekapitulasi_hasil' | 'analisis_nilai' | 'analisis_butir_soal' | 'laporan_ujian'
  >(() => normalizeTab(subTab));

  useEffect(() => {
    setActiveSubTab(normalizeTab(subTab));
  }, [subTab]);

  const school = tenantStore.getSchoolById(schoolId) || tenantStore.getSchools()[0];
  const students = tenantStore.getStudents(schoolId);
  const classes = tenantStore.getClasses(schoolId);
  const exams: Exam[] = tenantStore.getExams(schoolId);
  const sessions = tenantStore.getSessions(schoolId);
  const proctors = tenantStore.getProctors(schoolId);
  const allAnswers: StudentAnswer[] = tenantStore.getStudentAnswers();
  const schoolSettings = schoolAdminStore.getSchoolSettings(schoolId);

  const [selectedExamId, setSelectedExamId] = useState<string>('all');
  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [itemExamId, setItemExamId] = useState<string>(exams[0]?.id || '');
  const [laporanSubView, setLaporanSubView] = useState<'bap' | 'presensi'>('bap');

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const filteredSessionsByExam =
    selectedExamId === 'all' ? sessions : sessions.filter((s) => s.exam_id === selectedExamId);

  const filteredStudents =
    selectedClassId === 'all'
      ? students
      : students.filter((st) => st.class_id === selectedClassId);

  const studentRows = filteredStudents.map((st) => {
    const sess = filteredSessionsByExam.find(
      (s) => s.student_id === st.id || (s.student_nisn && s.student_nisn === st.nisn)
    );
    const hasAttended =
      sess &&
      (sess.status === 'in_progress' || sess.status === 'submitted' || sess.status === 'graded');
    const score = typeof sess?.score === 'number' ? sess.score : null;
    return {
      ...st,
      sessionStatus: sess?.status || 'not_started',
      statusKehadiran: hasAttended ? 'Hadir' : 'Belum Hadir',
      score,
    };
  });

  const totalHadir = studentRows.filter((s) => s.statusKehadiran === 'Hadir').length;
  const totalSelesai = studentRows.filter(
    (s) => s.sessionStatus === 'submitted' || s.sessionStatus === 'graded'
  ).length;
  const totalBelumHadir = Math.max(0, filteredStudents.length - totalHadir);
  const attendancePct =
    filteredStudents.length > 0 ? Math.round((totalHadir / filteredStudents.length) * 100) : 0;

  const gradedScores = studentRows
    .map((r) => r.score)
    .filter((s): s is number => typeof s === 'number')
    .sort((a, b) => a - b);

  const avgScoreNum =
    gradedScores.length > 0
      ? gradedScores.reduce((acc, s) => acc + s, 0) / gradedScores.length
      : null;
  const avgScore = avgScoreNum !== null ? avgScoreNum.toFixed(1) : '-';
  const maxScore = gradedScores.length > 0 ? Math.max(...gradedScores) : '-';
  const minScore = gradedScores.length > 0 ? Math.min(...gradedScores) : '-';
  const medianScore =
    gradedScores.length > 0
      ? gradedScores.length % 2 === 1
        ? gradedScores[Math.floor(gradedScores.length / 2)]
        : Number(
            (
              (gradedScores[gradedScores.length / 2 - 1] +
                gradedScores[gradedScores.length / 2]) /
              2
            ).toFixed(1)
          )
      : '-';

  const selectedExamObj = exams.find((e) => e.id === selectedExamId);
  const activeKkm = selectedExamObj?.passing_grade ?? schoolSettings.default_passing_grade;
  const passedCount = gradedScores.filter((s) => s >= activeKkm).length;
  const passRatePct =
    gradedScores.length > 0 ? Math.round((passedCount / gradedScores.length) * 100) : 0;

  const mahirCount = gradedScores.filter((s) => s >= 85).length;
  const cakapCount = gradedScores.filter((s) => s >= 70 && s < 85).length;
  const bimbinganCount = gradedScores.filter((s) => s < 70).length;

  const todayFormatted = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const handleExportExcel = () => {
    const rows = studentRows.map((st, idx) => [
      idx + 1,
      st.nisn,
      st.full_name,
      st.class_name || '-',
      st.statusKehadiran,
      st.score !== null ? st.score : '-',
      st.score !== null
        ? st.score >= 85
          ? 'Mahir'
          : st.score >= 70
          ? 'Cakap'
          : 'Perlu Bimbingan'
        : '-',
    ]);

    const sheetData = [
      ['No', 'NISN', 'Nama Lengkap Siswa', 'Rombel', 'Kehadiran', 'Nilai', 'Predikat'],
      ...(rows.length > 0
        ? rows
        : [['-', '-', 'Belum ada data siswa terdaftar', '-', '-', '-', '-']]),
    ];

    const ws = XLSX.utils.aoa_to_sheet(sheetData);
    ws['!cols'] = [
      { wch: 6 },
      { wch: 16 },
      { wch: 28 },
      { wch: 16 },
      { wch: 14 },
      { wch: 10 },
      { wch: 18 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Rekap Hasil');
    XLSX.writeFile(
      wb,
      `rekap_hasil_${school?.npsn || 'sekolah'}_${new Date().toISOString().slice(0, 10)}.xlsx`
    );
    showToast(`Rekap nilai siswa ${school?.name || 'sekolah'} berhasil diunduh (.xlsx).`);
  };

  // ==================== ANALISIS BUTIR SOAL COMPUTATION ====================
  const targetItemExam = exams.find((e) => e.id === itemExamId) || exams[0];
  const itemBankQuestions: Question[] = targetItemExam
    ? tenantStore.getQuestions(targetItemExam.question_bank_id, schoolId)
    : [];
  const itemExamSessions = targetItemExam
    ? sessions.filter((s) => s.exam_id === targetItemExam.id)
    : [];
  const itemSessionIds = new Set(itemExamSessions.map((s) => s.id));
  const relevantAnswers = allAnswers.filter((a) => itemSessionIds.has(a.session_id));

  const isAnswerCorrect = (q: Question, ans: StudentAnswer): boolean => {
    if (q.type === 'pg_tunggal' || q.type === 'multiple_choice' || q.type === 'true_false') {
      const correctOpt = (q.options || []).find((o) => o.is_correct);
      return Boolean(correctOpt && ans.selected_option_id === correctOpt.id);
    }
    if (q.type === 'pg_kompleks') {
      const correctKeys = (q.options || [])
        .filter((o) => o.is_correct)
        .map((o) => o.option_key)
        .sort();
      const selectedKeys = [...(ans.answer_payload?.selected_keys || [])].sort();
      return (
        correctKeys.length > 0 &&
        correctKeys.length === selectedKeys.length &&
        correctKeys.every((k, idx) => k === selectedKeys[idx])
      );
    }
    if (q.type === 'pg_kategori') {
      const stmts = q.category_statements || [];
      const catAns = ans.answer_payload?.category_answers || {};
      return stmts.length > 0 && stmts.every((st) => catAns[st.id] === st.correct_category);
    }
    if (q.type === 'survei_karakter' || q.type === 'survei_lingkungan_belajar') {
      const chosenKey = ans.answer_payload?.selected_keys?.[0];
      const correctOpt = (q.options || []).find((o) => o.is_correct);
      if (!correctOpt) {
        return Boolean(chosenKey || ans.selected_option_id || ans.answer_text);
      }
      return (
        ans.selected_option_id === correctOpt.id ||
        chosenKey === correctOpt.option_key ||
        ans.answer_text === correctOpt.option_key
      );
    }
    return false;
  };

  const itemAnalysisRows = itemBankQuestions.map((q, idx) => {
    const qAnswers = relevantAnswers.filter((a) => a.question_id === q.id);
    const correctCount = qAnswers.filter((a) => isAnswerCorrect(q, a)).length;
    const wrongCount = Math.max(0, qAnswers.length - correctCount);
    const totalAttempts = itemExamSessions.length;
    const emptyCount = Math.max(0, totalAttempts - qAnswers.length);
    const correctRate = qAnswers.length > 0 ? Math.round((correctCount / qAnswers.length) * 100) : null;
    const difficulty =
      correctRate === null
        ? 'Belum Diuji'
        : correctRate >= 70
        ? 'Mudah'
        : correctRate >= 35
        ? 'Sedang'
        : 'Sukar';

    return {
      number: q.question_number || idx + 1,
      id: q.id,
      type: q.type,
      prompt: q.prompt,
      answered: qAnswers.length,
      correctCount,
      wrongCount,
      emptyCount,
      correctRate,
      difficulty,
    };
  });

  return (
    <div className="space-y-5">
      {toastMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{toastMessage}</span>
          </div>
          <button onClick={() => setToastMessage(null)} className="text-slate-400 hover:text-slate-600">
            ✕
          </button>
        </div>
      )}

      {/* Scope Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white rounded-2xl p-5 shadow-sm border border-blue-800/40">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            {activeSubTab === 'analisis_nilai' ? (
              <>
                <TrendingUp className="w-5 h-5 text-blue-400" />
                <span>Analisis Nilai Ujian • {school?.name || 'Satuan Pendidikan'}</span>
              </>
            ) : activeSubTab === 'analisis_butir_soal' ? (
              <>
                <ListChecks className="w-5 h-5 text-blue-400" />
                <span>Analisis Butir Soal • {school?.name || 'Satuan Pendidikan'}</span>
              </>
            ) : activeSubTab === 'laporan_ujian' ? (
              <>
                <FileText className="w-5 h-5 text-blue-400" />
                <span>Laporan Ujian & BAP Resmi • {school?.name || 'Satuan Pendidikan'}</span>
              </>
            ) : (
              <>
                <BarChart2 className="w-5 h-5 text-blue-400" />
                <span>Rekapitulasi Hasil Ujian • {school?.name || 'Satuan Pendidikan'}</span>
              </>
            )}
          </h1>
          <p className="text-xs text-blue-200 mt-1 max-w-2xl leading-relaxed">
            {activeSubTab === 'analisis_nilai'
              ? `Statistik sebaran nilai, ketuntasan KKM (${activeKkm}), dan perbandingan capaian antar kelas di ${school?.name}.`
              : activeSubTab === 'analisis_butir_soal'
              ? `Evaluasi tingkat kesukaran dan ketepatan jawaban peserta per butir soal untuk peningkatan mutu bank soal.`
              : activeSubTab === 'laporan_ujian'
              ? `Cetak Berita Acara Pelaksanaan (BAP), daftar hadir peserta, dan ekspor laporan hasil ujian resmi.`
              : `Rekapitulasi keikutsertaan dan perolehan nilai akhir peserta didik di ${school?.name}.`}
          </p>
        </div>
      </div>

      {/* Filter Bar untuk Rekapitulasi & Analisis Nilai */}
      {(activeSubTab === 'rekapitulasi_hasil' || activeSubTab === 'analisis_nilai') && (
        <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center gap-3 text-xs shadow-xs">
          <div className="flex-1 min-w-[180px]">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Paket Ujian</label>
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
            >
              <option value="all">Semua Paket Ujian ({exams.length})</option>
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title}
                </option>
              ))}
            </select>
          </div>
          <div className="flex-1 min-w-[160px]">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Rombel / Kelas</label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
            >
              <option value="all">Semua Kelas ({students.length} Siswa)</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="pt-4">
            <button
              type="button"
              onClick={handleExportExcel}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Unduh Excel (.xlsx)</span>
            </button>
          </div>
        </div>
      )}

      {/* ==================== 1. REKAPITULASI HASIL ==================== */}
      {activeSubTab === 'rekapitulasi_hasil' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Total Peserta</div>
              <div className="text-xl font-bold text-slate-900 mt-0.5">{filteredStudents.length} Siswa</div>
              <div className="text-[10px] text-slate-500 mt-0.5">Hadir: {attendancePct}%</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-emerald-600 uppercase">Sesi Selesai</div>
              <div className="text-xl font-bold text-emerald-700 mt-0.5">{totalSelesai} Siswa</div>
              <div className="text-[10px] text-emerald-600 mt-0.5">Jawaban terkirim</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-blue-600 uppercase">Rata-rata Nilai</div>
              <div className="text-xl font-bold text-blue-700 mt-0.5">{avgScore}</div>
              <div className="text-[10px] text-blue-600 mt-0.5">Dari {gradedScores.length} nilai</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-amber-600 uppercase">Belum Hadir</div>
              <div className="text-xl font-bold text-amber-700 mt-0.5">{totalBelumHadir} Siswa</div>
              <div className="text-[10px] text-amber-600 mt-0.5">Belum memulai sesi</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-800">
                Daftar Rekapitulasi Hasil & Kehadiran Peserta
              </h3>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak Rekap</span>
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">No</th>
                    <th className="py-2.5 px-3">NISN</th>
                    <th className="py-2.5 px-3">Nama Lengkap Siswa</th>
                    <th className="py-2.5 px-3">Rombel</th>
                    <th className="py-2.5 px-3">Kehadiran</th>
                    <th className="py-2.5 px-3">Nilai Akhir</th>
                    <th className="py-2.5 px-3">Predikat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {studentRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        Belum ada data hasil ujian siswa.
                      </td>
                    </tr>
                  ) : (
                    studentRows.map((st, i) => (
                      <tr key={st.id} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-3 text-slate-400 font-mono">{i + 1}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">{st.nisn}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{st.full_name}</td>
                        <td className="py-2.5 px-3 text-slate-600">{st.class_name || '-'}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              st.statusKehadiran === 'Hadir'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            {st.statusKehadiran}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono font-black text-slate-900">
                          {st.score !== null ? st.score : '-'}
                        </td>
                        <td className="py-2.5 px-3">
                          {st.score !== null ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                              {st.score >= 85
                                ? 'Mahir'
                                : st.score >= 70
                                ? 'Cakap'
                                : 'Perlu Bimbingan'}
                            </span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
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

      {/* ==================== 2. ANALISIS NILAI ==================== */}
      {activeSubTab === 'analisis_nilai' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Rata-rata</div>
              <div className="text-xl font-black text-blue-700 mt-0.5">{avgScore}</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Median</div>
              <div className="text-xl font-black text-indigo-700 mt-0.5">{medianScore}</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-emerald-600 uppercase">Tertinggi</div>
              <div className="text-xl font-black text-emerald-700 mt-0.5">{maxScore}</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-rose-600 uppercase">Terendah</div>
              <div className="text-xl font-black text-rose-700 mt-0.5">{minScore}</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Tuntas KKM ({activeKkm})</div>
              <div className="text-xl font-black text-slate-900 mt-0.5">{passRatePct}%</div>
              <div className="text-[10px] text-slate-500">
                {passedCount} dari {gradedScores.length} nilai
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Distribusi Predikat */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
              <h3 className="text-sm font-bold text-slate-800">Distribusi Predikat Capaian</h3>
              <div className="space-y-3 text-xs">
                {[
                  {
                    label: 'Mahir (Nilai ≥ 85)',
                    count: mahirCount,
                    color: 'bg-emerald-500',
                    text: 'text-emerald-700',
                  },
                  {
                    label: 'Cakap (Nilai 70 - 84)',
                    count: cakapCount,
                    color: 'bg-blue-500',
                    text: 'text-blue-700',
                  },
                  {
                    label: 'Perlu Bimbingan (Nilai < 70)',
                    count: bimbinganCount,
                    color: 'bg-amber-500',
                    text: 'text-amber-700',
                  },
                ].map((item) => {
                  const pct =
                    gradedScores.length > 0 ? Math.round((item.count / gradedScores.length) * 100) : 0;
                  return (
                    <div key={item.label} className="space-y-1">
                      <div className="flex justify-between font-semibold">
                        <span className="text-slate-700">{item.label}</span>
                        <span className={item.text}>
                          {item.count} siswa ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className={`h-full ${item.color}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Rata-rata per Kelas */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
              <h3 className="text-sm font-bold text-slate-800">Perbandingan Capaian per Kelas</h3>
              {classes.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Belum ada data kelas terdaftar.
                </div>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {classes.map((cls) => {
                    const clsScores = students
                      .filter((st) => st.class_id === cls.id)
                      .map((st) => {
                        const s = filteredSessionsByExam.find(
                          (x) => x.student_id === st.id || x.student_nisn === st.nisn
                        );
                        return typeof s?.score === 'number' ? s.score : null;
                      })
                      .filter((n): n is number => n !== null);
                    const clsAvg =
                      clsScores.length > 0
                        ? Math.round(clsScores.reduce((a, b) => a + b, 0) / clsScores.length)
                        : 0;
                    return (
                      <div key={cls.id} className="space-y-1">
                        <div className="flex justify-between">
                          <span className="font-semibold text-slate-800">{cls.name}</span>
                          <span className="font-mono text-slate-600">
                            {clsScores.length > 0 ? `Rata-rata ${clsAvg} (${clsScores.length} nilai)` : 'Belum ada nilai'}
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-indigo-600" style={{ width: `${clsAvg}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 3. ANALISIS BUTIR SOAL ==================== */}
      {activeSubTab === 'analisis_butir_soal' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <ListChecks className="w-4 h-4 text-blue-600" />
                Analisis Tingkat Kesukaran Butir Soal
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Menghitung proporsi jawaban benar, salah, dan indeks kesukaran tiap nomor soal
              </p>
            </div>
            <select
              value={targetItemExam?.id || ''}
              onChange={(e) => setItemExamId(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 min-w-[220px]"
            >
              {exams.length === 0 ? (
                <option value="">Belum ada paket ujian</option>
              ) : (
                exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 w-12">No</th>
                  <th className="py-2.5 px-3">Cuplikan Butir Soal</th>
                  <th className="py-2.5 px-3">Tipe</th>
                  <th className="py-2.5 px-3 text-center">Menjawab</th>
                  <th className="py-2.5 px-3 text-center">Benar</th>
                  <th className="py-2.5 px-3 text-center">Salah</th>
                  <th className="py-2.5 px-3 text-center">% Benar</th>
                  <th className="py-2.5 px-3 text-center">Kategori</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {itemAnalysisRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      {exams.length === 0
                        ? 'Belum ada paket ujian yang tersedia untuk dianalisis.'
                        : 'Bank soal pada paket ujian terpilih belum memiliki butir soal.'}
                    </td>
                  </tr>
                ) : (
                  itemAnalysisRows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-500">{row.number}</td>
                      <td className="py-2.5 px-3 text-slate-800 max-w-md">
                        <div className="line-clamp-2">{row.prompt}</div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[10px] uppercase text-slate-600">
                        {row.type === 'pg_tunggal'
                          ? 'PG Tunggal'
                          : row.type === 'pg_kompleks'
                          ? 'PG Kompleks'
                          : row.type === 'pg_kategori'
                          ? 'PG Kategori'
                          : row.type === 'survei_karakter'
                          ? 'Survei Karakter'
                          : row.type === 'survei_lingkungan_belajar'
                          ? 'Survei Lingk. Belajar'
                          : row.type}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono">{row.answered}</td>
                      <td className="py-2.5 px-3 text-center font-mono text-emerald-700 font-bold">
                        {row.correctCount}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-rose-600 font-bold">
                        {row.wrongCount}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold">
                        {row.correctRate !== null ? `${row.correctRate}%` : '-'}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            row.difficulty === 'Mudah'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : row.difficulty === 'Sedang'
                              ? 'bg-blue-50 text-blue-700 border border-blue-200'
                              : row.difficulty === 'Sukar'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-slate-100 text-slate-500 border border-slate-200'
                          }`}
                        >
                          {row.difficulty}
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

      {/* ==================== 4. LAPORAN UJIAN (BAP + PRESENSI) ==================== */}
      {activeSubTab === 'laporan_ujian' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-1 flex flex-wrap gap-1 shadow-xs">
            <button
              type="button"
              onClick={() => setLaporanSubView('bap')}
              className={`flex-1 min-w-[160px] px-3 py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-2 ${
                laporanSubView === 'bap'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Berita Acara Pelaksanaan (BAP)</span>
            </button>
            <button
              type="button"
              onClick={() => setLaporanSubView('presensi')}
              className={`flex-1 min-w-[160px] px-3 py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-2 ${
                laporanSubView === 'presensi'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Daftar Hadir Peserta</span>
            </button>
          </div>

          {laporanSubView === 'bap' ? (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-blue-600" />
                    Berita Acara Pelaksanaan (BAP) Ujian ({school?.name || 'Sekolah'})
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Dokumen pertanggungjawaban resmi pelaksanaan tes di sekolah ini
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Ekspor Excel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Cetak Formulir BAP</span>
                  </button>
                </div>
              </div>

              <div className="border-2 border-slate-300 rounded-2xl p-6 bg-slate-50/40 space-y-4 text-xs">
                <div className="flex items-center justify-center gap-3 pb-3 border-b border-slate-200 text-center">
                  {school?.logo_url ? (
                    <img
                      src={school.logo_url}
                      alt={school.name}
                      className="w-11 h-11 object-contain rounded-lg shrink-0"
                    />
                  ) : (
                    <TutWuriLogo size={42} className="shrink-0" />
                  )}
                  <div>
                    <div className="font-extrabold text-sm text-slate-900 uppercase">
                      BERITA ACARA PELAKSANAAN ASESMEN SINTESA
                    </div>
                    <div className="font-bold text-slate-700 text-xs">
                      {school?.name || '-'} • NPSN: {school?.npsn || '-'}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Tahun Ajaran {school?.academic_year || '2025/2026'}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 text-slate-700 leading-relaxed">
                  <p>
                    Pada hari ini, <strong>{todayFormatted}</strong>, telah dilaksanakan Asesmen SINTESA di Satuan Pendidikan:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 bg-white border border-slate-200 rounded-xl">
                    <div>
                      • Nama Satuan Pendidikan: <strong>{school?.name || '-'}</strong>
                    </div>
                    <div>
                      • NPSN: <strong>{school?.npsn || '-'}</strong>
                    </div>
                    <div>
                      • Jumlah Siswa Terdaftar: <strong>{students.length} Siswa</strong>
                    </div>
                    <div>
                      • Jumlah Siswa Hadir: <strong>{totalHadir} Siswa</strong>
                    </div>
                    <div>
                      • Jumlah Siswa Selesai: <strong>{totalSelesai} Siswa</strong>
                    </div>
                    <div>
                      • Jumlah Belum Hadir: <strong>{totalBelumHadir} Siswa</strong>
                    </div>
                  </div>
                  <p>
                    Catatan Pelaksanaan: Demikian berita acara pelaksanaan ujian ini dibuat dengan sebenar-benarnya untuk dipergunakan sebagaimana mestinya.
                  </p>
                </div>

                <div className="pt-4 grid grid-cols-2 gap-4 text-center">
                  <div>
                    <div className="text-[11px] text-slate-500">Proktor / Pengawas Ruang</div>
                    <div className="mt-12 font-bold text-slate-900">
                      ({proctors[0]?.full_name || '....................................'})
                    </div>
                    <div className="text-[10px] text-slate-500">NIP. {proctors[0]?.nip || '-'}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Kepala Satuan Pendidikan</div>
                    <div className="mt-12 font-bold text-slate-900">
                      ({school?.principal_name || '....................................'})
                    </div>
                    <div className="text-[10px] text-slate-500">
                      NIP. {school?.principal_nip || '-'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-800">
                  Daftar Hadir Peserta Ujian ({school?.name || 'Sekolah'})
                </h3>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak Presensi</span>
                </button>
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">No</th>
                      <th className="py-2.5 px-3">NISN</th>
                      <th className="py-2.5 px-3">Nama Siswa</th>
                      <th className="py-2.5 px-3">Rombel</th>
                      <th className="py-2.5 px-3">Kehadiran</th>
                      <th className="py-2.5 px-3">Tanda Tangan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {studentRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400">
                          Belum ada peserta didik terdaftar pada sekolah ini.
                        </td>
                      </tr>
                    ) : (
                      studentRows.map((st, i) => (
                        <tr key={st.id} className="hover:bg-slate-50/80">
                          <td className="py-2.5 px-3 text-slate-400 font-mono">{i + 1}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-600">{st.nisn}</td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900">{st.full_name}</td>
                          <td className="py-2.5 px-3 text-slate-600">{st.class_name || '-'}</td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                st.statusKehadiran === 'Hadir'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-slate-100 text-slate-600 border border-slate-200'
                              }`}
                            >
                              {st.statusKehadiran}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-slate-400 font-mono">{i + 1}. ..............</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

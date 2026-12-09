import React, { useEffect, useState } from 'react';
import { useAuth } from '../../../contexts/AuthContext';
import { tenantStore, generateUuid } from '../../../lib/supabase';
import { schoolAdminStore } from '../../../lib/schoolAdminStore';
import { tkaStore } from '../../../lib/tkaStore';
import { proctorStore } from '../../../lib/proctorStore';
import { Exam, ExamToken } from '../../../types/database';
import {
  PlayCircle,
  KeyRound,
  Copy,
  Check,
  RefreshCw,
  Clock,
  Power,
  CheckCircle2,
} from 'lucide-react';

interface ProctorStatusTesViewProps {
  schoolId: string;
  onTokenUpdated?: () => void;
  onToast: (msg: string) => void;
}

const formatCountdown = (secs: number): string => {
  const safe = Math.max(0, Math.floor(secs));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

export const ProctorStatusTesView: React.FC<ProctorStatusTesViewProps> = ({
  schoolId,
  onTokenUpdated,
  onToast,
}) => {
  const { user } = useAuth();

  const [exams, setExams] = useState<Exam[]>(() => tenantStore.getExams(schoolId));
  const [tokens, setTokens] = useState<ExamToken[]>(() => tenantStore.getTokens(schoolId));
  const sessionSlots = schoolAdminStore.getSessionSlots(schoolId);
  const schedules = schoolAdminStore.getExamSchedules(schoolId);
  const settings = schoolAdminStore.getSchoolSettings(schoolId);
  const centerToken = tkaStore.getActiveToken();

  const defaultExam =
    exams.find((e) => e.status === 'ongoing') ||
    exams.find((e) => e.status === 'scheduled') ||
    exams[0] ||
    null;

  const [selectedExamId, setSelectedExamId] = useState<string>(defaultExam?.id || '');
  const [selectedSessionId, setSelectedSessionId] = useState<string>(sessionSlots[0]?.id || '');
  const [selectedStatus, setSelectedStatus] = useState<Exam['status']>(
    defaultExam?.status || 'ongoing'
  );
  const [copied, setCopied] = useState(false);

  const selectedExam = exams.find((e) => e.id === selectedExamId) || exams[0] || null;
  const effectiveExamId = selectedExam?.id || '';

  useEffect(() => {
    if (selectedExam) {
      setSelectedStatus(selectedExam.status);
    }
  }, [selectedExamId]);

  const activeExamToken =
    tokens.find((t) => t.is_active && (!effectiveExamId || t.exam_id === effectiveExamId)) ||
    tokens.find((t) => t.is_active) ||
    null;

  const [secondsLeft, setSecondsLeft] = useState<number>(() => {
    if (activeExamToken?.valid_until) {
      return Math.max(
        0,
        Math.floor((new Date(activeExamToken.valid_until).getTime() - Date.now()) / 1000)
      );
    }
    return (settings.token_auto_rotate_minutes || 15) * 60;
  });

  useEffect(() => {
    const timer = setInterval(() => {
      if (activeExamToken?.valid_until) {
        const diff = Math.max(
          0,
          Math.floor((new Date(activeExamToken.valid_until).getTime() - Date.now()) / 1000)
        );
        setSecondsLeft(diff);
      } else {
        setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [activeExamToken?.id, activeExamToken?.valid_until]);

  const handleSaveStatusTes = () => {
    if (!selectedExam) {
      onToast('Belum ada paket ujian di sekolah ini.');
      return;
    }

    tenantStore.saveExam({
      ...selectedExam,
      status: selectedStatus,
    });

    if (selectedSessionId) {
      proctorStore.setKelompokActive(
        schoolId,
        selectedExam.id,
        selectedSessionId,
        selectedStatus === 'ongoing' || selectedStatus === 'scheduled'
      );
    }

    tenantStore.addAuditLog({
      school_id: schoolId,
      user_id: user?.id || 'proctor',
      user_role: 'proctor',
      user_email: user?.email || '',
      action: 'UPDATE_STATUS_TES',
      entity_type: 'EXAM',
      entity_id: selectedExam.id,
      details: {
        exam_title: selectedExam.title,
        new_status: selectedStatus,
        session_id: selectedSessionId,
      },
    });

    setExams(tenantStore.getExams(schoolId));
    onToast(
      `Status tes "${selectedExam.title}" disimpan menjadi ${selectedStatus.toUpperCase()}.`
    );
  };

  const handleReleaseNewToken = () => {
    if (!selectedExam) {
      onToast('Pilih paket ujian terlebih dahulu sebelum merilis token.');
      return;
    }

    // Deactivate previous active tokens for this school/exam cleanly
    tokens
      .filter((t) => t.is_active && t.exam_id === selectedExam.id)
      .forEach((oldTok) => {
        tenantStore.saveToken({ ...oldTok, is_active: false });
      });

    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const rotateMinutes = settings.token_auto_rotate_minutes || 15;
    const validUntil = new Date(Date.now() + rotateMinutes * 60 * 1000).toISOString();

    tenantStore.saveToken({
      id: generateUuid(),
      school_id: schoolId,
      exam_id: selectedExam.id,
      token_code: code,
      valid_until: validUntil,
      created_by: user?.id || 'proctor',
      is_active: true,
    });

    tenantStore.addAuditLog({
      school_id: schoolId,
      user_id: user?.id || 'proctor',
      user_role: 'proctor',
      user_email: user?.email || '',
      action: 'GENERATE_TOKEN',
      entity_type: 'EXAM_TOKEN',
      entity_id: selectedExam.id,
      details: { token_code: code, exam_title: selectedExam.title },
    });

    setTokens(tenantStore.getTokens(schoolId));
    setSecondsLeft(rotateMinutes * 60);
    onTokenUpdated?.();
    onToast(`Token ujian baru "${code}" berhasil dirilis untuk ${selectedExam.title}.`);
  };

  const handleDeactivateToken = (tok: ExamToken) => {
    tenantStore.saveToken({ ...tok, is_active: false });
    setTokens(tenantStore.getTokens(schoolId));
    onTokenUpdated?.();
    onToast(`Token "${tok.token_code}" dinonaktifkan.`);
  };

  const handleCopyToken = (code?: string) => {
    if (!code) {
      onToast('Belum ada token aktif untuk disalin.');
      return;
    }
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    onToast(`Token "${code}" disalin ke clipboard.`);
  };

  const displayTokenCode = activeExamToken?.token_code || centerToken.code || '';
  const selectedSchedule = schedules.find((sc) => sc.exam_id === effectiveExamId);

  return (
    <div className="space-y-5">
      {/* 1. Status Tes Configuration */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="bg-[#1b365d] text-white px-5 py-3.5">
          <h1 className="text-base font-bold text-white flex items-center gap-2">
            <PlayCircle className="w-4 h-4 text-blue-300" />
            <span>Status Tes & Rilis Token ANBK</span>
          </h1>
          <p className="text-xs text-slate-200 mt-0.5">
            Atur status pelaksanaan tes per paket/kelompok sesi dan kelola rilis token ujian untuk peserta didik.
          </p>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1.5">
                Daftar Tes / Paket Ujian
              </label>
              <select
                value={effectiveExamId}
                onChange={(e) => setSelectedExamId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-semibold text-slate-800"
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

            <div>
              <label className="block font-bold text-slate-700 mb-1.5">
                Kelompok / Sesi Ujian
              </label>
              <select
                value={selectedSessionId}
                onChange={(e) => setSelectedSessionId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-semibold text-slate-800"
              >
                {sessionSlots.map((slot) => (
                  <option key={slot.id} value={slot.id}>
                    {slot.name} ({slot.start_time} - {slot.end_time})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1.5">
                Status Pelaksanaan Tes
              </label>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value as Exam['status'])}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-semibold text-slate-800"
              >
                <option value="ongoing">Aktif / Dibuka (Siswa Bisa Login)</option>
                <option value="scheduled">Terjadwal (Menunggu Sesi)</option>
                <option value="completed">Selesai / Ditutup</option>
                <option value="draft">Non-Aktif / Draft</option>
              </select>
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-slate-700">
                Status Saat Ini:{' '}
                <span
                  className={`font-bold ${
                    selectedExam?.status === 'ongoing'
                      ? 'text-emerald-700'
                      : selectedExam?.status === 'scheduled'
                      ? 'text-blue-700'
                      : selectedExam?.status === 'completed'
                      ? 'text-slate-800'
                      : 'text-rose-700'
                  }`}
                >
                  {selectedExam?.status === 'ongoing'
                    ? 'Aktif (Siswa Dapat Mengerjakan)'
                    : selectedExam?.status === 'scheduled'
                    ? 'Terjadwal'
                    : selectedExam?.status === 'completed'
                    ? 'Selesai / Ditutup'
                    : 'Non-Aktif'}
                </span>
              </div>
              <div className="text-[11px] text-slate-500">
                Durasi: {selectedExam?.duration_minutes || 60} menit · KKM:{' '}
                {selectedExam?.passing_grade || 75}
                {selectedSchedule
                  ? ` · Jadwal: ${selectedSchedule.exam_date} (${selectedSchedule.start_time}-${selectedSchedule.end_time})`
                  : ''}
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveStatusTes}
              disabled={!selectedExam}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-xs transition whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              SET &amp; Simpan Status
            </button>
          </div>
        </div>
      </div>

      {/* 2. Token Display Panel */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-blue-600" />
              <span>Token Ujian Sesi Aktif</span>
            </h2>
            <p className="text-xs text-slate-500">
              Berikan token ini kepada peserta didik di ruang ujian untuk membuka lembar tes.
            </p>
          </div>
          {activeExamToken && (
            <button
              type="button"
              onClick={() => handleDeactivateToken(activeExamToken)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0"
            >
              <Power className="w-3.5 h-3.5" />
              <span>Nonaktifkan Token</span>
            </button>
          )}
        </div>

        <div className="bg-slate-900 rounded-xl p-6 text-white text-center space-y-4">
          <div className="text-[11px] uppercase tracking-widest text-blue-300 font-bold">
            {selectedExam ? selectedExam.title : 'Token Sesi Ujian'}
          </div>

          <div className="inline-block bg-white/10 border border-blue-400/40 rounded-xl px-8 py-3.5">
            <span className="font-mono text-4xl font-black tracking-widest text-yellow-300 select-all">
              {displayTokenCode || 'BELUM RILIS'}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => handleCopyToken(displayTokenCode)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold transition whitespace-nowrap"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Tersalin!' : 'Salin Token'}</span>
            </button>

            <button
              type="button"
              onClick={handleReleaseNewToken}
              disabled={!selectedExam}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-white/15 hover:bg-white/25 text-white rounded-lg text-xs font-bold transition whitespace-nowrap disabled:opacity-50"
            >
              <RefreshCw className="w-4 h-4 text-blue-300" />
              <span>Rilis Token Baru</span>
            </button>
          </div>

          <div className="flex items-center justify-center gap-2 text-xs text-blue-200 font-mono tabular-nums">
            <Clock className="w-3.5 h-3.5 text-yellow-400" />
            {activeExamToken ? (
              <span>
                Masa berlaku token lokal tersisa:{' '}
                <strong className="text-yellow-300">{formatCountdown(secondsLeft)}</strong>
              </span>
            ) : centerToken.code ? (
              <span>Menggunakan Token Pusat ({centerToken.testCode})</span>
            ) : (
              <span>Klik "Rilis Token Baru" untuk mengaktifkan token ruang ujian</span>
            )}
          </div>
        </div>

        {/* Token History Table */}
        <div className="pt-2">
          <h3 className="text-xs font-bold text-slate-800 mb-2">Riwayat Rilis Token Sekolah</h3>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-bold border-b border-slate-200">
                <tr>
                  <th className="py-2 px-3">Kode Token</th>
                  <th className="py-2 px-3">Paket Ujian</th>
                  <th className="py-2 px-3">Berlaku Hingga</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tokens.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500">
                      Belum ada riwayat token lokal yang dirilis.
                    </td>
                  </tr>
                ) : (
                  [...tokens]
                    .reverse()
                    .slice(0, 8)
                    .map((tok) => {
                      const exTitle =
                        exams.find((e) => e.id === tok.exam_id)?.title || 'Paket Ujian';
                      return (
                        <tr key={tok.id} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-mono font-bold text-slate-900">
                            {tok.token_code}
                          </td>
                          <td className="py-2 px-3 text-slate-700">{exTitle}</td>
                          <td className="py-2 px-3 font-mono tabular-nums text-slate-600">
                            {new Date(tok.valid_until).toLocaleString('id-ID', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td className="py-2 px-3">
                            {tok.is_active ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Aktif</span>
                              </span>
                            ) : (
                              <span className="text-slate-500">Non-Aktif</span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-right">
                            {tok.is_active && (
                              <button
                                type="button"
                                onClick={() => handleDeactivateToken(tok)}
                                className="text-rose-700 hover:underline font-semibold"
                              >
                                Nonaktifkan
                              </button>
                            )}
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
    </div>
  );
};

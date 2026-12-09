import React, { useEffect, useState } from 'react';
import { useAuth } from '../../../contexts/AuthContext';
import { tenantStore, generateUuid } from '../../../lib/supabase';
import { schoolAdminStore } from '../../../lib/schoolAdminStore';
import { tkaStore } from '../../../lib/tkaStore';
import { proctorStore } from '../../../lib/proctorStore';
import { Exam, ExamToken } from '../../../types/database';
import {
  KeyRound,
  Copy,
  Check,
  RefreshCw,
  Clock,
  Power,
  CheckCircle2,
  ArrowUpDown,
} from 'lucide-react';

interface ProctorStatusTesViewProps {
  schoolId: string;
  onTokenUpdated?: () => void;
  onToast: (msg: string) => void;
  onSuccessModal?: (message: string, title?: string, highlightCode?: string) => void;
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
  onSuccessModal,
}) => {
  const { user, currentSchool } = useAuth();

  const [exams, setExams] = useState<Exam[]>(() => tenantStore.getExams(schoolId));
  const [tokens, setTokens] = useState<ExamToken[]>(() => tenantStore.getTokens(schoolId));
  const sessionSlots = schoolAdminStore.getSessionSlots(schoolId);
  const schedules = schoolAdminStore.getExamSchedules(schoolId);
  const settings = schoolAdminStore.getSchoolSettings(schoolId);
  const centerToken = tkaStore.getActiveToken();

  const [selectedKelompokMap, setSelectedKelompokMap] = useState<Record<string, string>>({});
  const [extensionMap, setExtensionMap] = useState<Record<string, number>>({});
  const [copied, setCopied] = useState(false);

  const activeExam =
    exams.find((e) => e.status === 'ongoing') ||
    exams.find((e) => e.status === 'scheduled') ||
    exams[0] ||
    null;

  const activeExamToken =
    tokens.find((t) => t.is_active && (!activeExam || t.exam_id === activeExam.id)) ||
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

  const getExamKelompokId = (examId: string): string => {
    return selectedKelompokMap[examId] || sessionSlots[0]?.id || '1';
  };

  const getExamExtensionMinutes = (examId: string): number => {
    return extensionMap[examId] ?? 0;
  };

  const handleSetExamKelompok = (exam: Exam) => {
    const sessionId = getExamKelompokId(exam.id);
    const extraMinutes = getExamExtensionMinutes(exam.id);
    const updatedDuration =
      extraMinutes > 0 && exam.duration_minutes < 300
        ? exam.duration_minutes + extraMinutes
        : exam.duration_minutes;

    tenantStore.saveExam({
      ...exam,
      status: 'ongoing',
      duration_minutes: updatedDuration,
    });

    if (sessionId) {
      proctorStore.setKelompokActive(schoolId, exam.id, sessionId, true);
    }

    tenantStore.addAuditLog({
      school_id: schoolId,
      user_id: user?.id || 'proctor',
      user_role: 'proctor',
      user_email: user?.email || '',
      action: 'SET_STATUS_TES',
      entity_type: 'EXAM',
      entity_id: exam.id,
      details: {
        exam_title: exam.title,
        session_id: sessionId,
        extension_minutes: extraMinutes,
      },
    });

    if (extraMinutes > 0) {
      setExtensionMap((prev) => ({ ...prev, [exam.id]: 0 }));
    }

    setExams(tenantStore.getExams(schoolId));
    if (onSuccessModal) {
      onSuccessModal('Data Kelompok Berhasil Diaktifkan', 'Success');
    } else {
      onToast('Data Kelompok Berhasil Diaktifkan.');
    }
  };

  const handleReleaseTokenForExam = (exam: Exam) => {
    tokens
      .filter((t) => t.is_active && t.exam_id === exam.id)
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
      exam_id: exam.id,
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
      entity_id: exam.id,
      details: { token_code: code, exam_title: exam.title },
    });

    setTokens(tenantStore.getTokens(schoolId));
    setSecondsLeft(rotateMinutes * 60);
    onTokenUpdated?.();

    if (onSuccessModal) {
      onSuccessModal(`Token Tes untuk ${exam.title} berhasil dirilis.`, 'Success', code);
    } else {
      onToast(`Token ujian baru "${code}" berhasil dirilis.`);
    }
  };

  const handleToggleExamStatus = (exam: Exam, nextStatus: Exam['status']) => {
    tenantStore.saveExam({ ...exam, status: nextStatus });
    setExams(tenantStore.getExams(schoolId));
    onToast(
      `Status tes "${exam.title}" diubah menjadi ${
        nextStatus === 'ongoing'
          ? 'Aktif'
          : nextStatus === 'completed'
          ? 'Selesai'
          : nextStatus === 'scheduled'
          ? 'Terjadwal'
          : 'Non-Aktif'
      }.`
    );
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

  return (
    <div className="space-y-5">
      {/* 1. LIST STATUS TES TABLE CARD (Matches SINTESA Proktor Reference Screenshot) */}
      <div className="bg-white rounded-md border border-slate-200/90 shadow-xs p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-sm font-bold text-slate-800">List Status Tes</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Aktifkan kelompok sesi tes dan rilis token akses ujian SINTESA untuk peserta di{' '}
              {currentSchool?.name || 'sekolah'}.
            </p>
          </div>
          {activeExam && (
            <button
              type="button"
              onClick={() => handleReleaseTokenForExam(activeExam)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0095ff] hover:bg-[#0080e0] text-white rounded-md text-xs font-semibold shadow-xs transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Rilis Token Baru</span>
            </button>
          )}
        </div>

        {/* Light Gray Header Table matching screenshot */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#e9ecef] text-slate-700 font-bold text-[12px]">
                <th className="py-3 px-4 rounded-l-md w-12">No</th>
                <th className="py-3 px-4">
                  <span className="inline-flex items-center gap-2">
                    Kode Tes
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </span>
                </th>
                <th className="py-3 px-4">
                  <span className="inline-flex items-center gap-2">
                    Waktu Tes
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </span>
                </th>
                <th className="py-3 px-4">
                  <span className="inline-flex items-center gap-2">
                    Waktu Perpanjangan Tes
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </span>
                </th>
                <th className="py-3 px-4">
                  <span className="inline-flex items-center gap-2">
                    Kelompok Tes
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </span>
                </th>
                <th className="py-3 px-4 text-center">
                  <span className="inline-flex items-center gap-2">
                    Set
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </span>
                </th>
                <th className="py-3 px-4 rounded-r-md text-center">Token Tes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {exams.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Belum ada paket tes yang tersedia di satuan pendidikan ini.
                  </td>
                </tr>
              ) : (
                exams.map((exam, idx) => {
                  const schedule = schedules.find((sc) => sc.exam_id === exam.id);
                  const npsnSuffix = (currentSchool?.npsn || '26').slice(-2);
                  const testCode = `SIMSINTESA${npsnSuffix}${String(idx + 1).padStart(2, '0')}`;
                  const selectedSlotId = getExamKelompokId(exam.id);
                  const isActiveGroup =
                    exam.status === 'ongoing' &&
                    proctorStore.isKelompokActive(schoolId, exam.id, selectedSlotId);

                  return (
                    <tr key={exam.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3.5 px-4 font-mono tabular-nums text-slate-600">
                        {idx + 1}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-mono font-semibold text-slate-800">{testCode}</div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[220px]">
                          {exam.title}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-slate-700">
                        <div>
                          {schedule
                            ? `${schedule.start_time} - ${schedule.end_time}`
                            : `${exam.duration_minutes} Menit`}
                        </div>
                        <div className="text-[11px] font-sans text-slate-500">
                          {exam.status === 'ongoing' ? (
                            <span className="text-emerald-700 font-semibold">Aktif</span>
                          ) : exam.status === 'scheduled' ? (
                            <span className="text-blue-700 font-semibold">Terjadwal</span>
                          ) : exam.status === 'completed' ? (
                            <span className="text-slate-600 font-semibold">Selesai</span>
                          ) : (
                            <span className="text-slate-500">Draft</span>
                          )}
                          {' · '}
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleExamStatus(
                                exam,
                                exam.status === 'ongoing' ? 'completed' : 'ongoing'
                              )
                            }
                            className="text-[#0095ff] hover:underline font-medium"
                          >
                            {exam.status === 'ongoing' ? 'Tutup Tes' : 'Buka Tes'}
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          value={getExamExtensionMinutes(exam.id)}
                          onChange={(e) =>
                            setExtensionMap((prev) => ({
                              ...prev,
                              [exam.id]: Number(e.target.value),
                            }))
                          }
                          className="px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono text-slate-700"
                        >
                          <option value={0}>0 Menit</option>
                          <option value={15}>+15 Menit</option>
                          <option value={30}>+30 Menit</option>
                          <option value={60}>+60 Menit</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          value={selectedSlotId}
                          onChange={(e) =>
                            setSelectedKelompokMap((prev) => ({
                              ...prev,
                              [exam.id]: e.target.value,
                            }))
                          }
                          className="px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-700"
                        >
                          {sessionSlots.map((slot, sIdx) => (
                            <option key={slot.id} value={slot.id}>
                              {sIdx + 1} · {slot.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleSetExamKelompok(exam)}
                          className={`px-6 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                            isActiveGroup
                              ? 'bg-slate-400 hover:bg-slate-500 text-white'
                              : 'bg-slate-600 hover:bg-slate-700 text-white'
                          }`}
                        >
                          Set
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleReleaseTokenForExam(exam)}
                          className="px-4 py-1.5 bg-[#0095ff] hover:bg-[#0080e0] text-white rounded-md text-xs font-semibold shadow-xs transition whitespace-nowrap cursor-pointer"
                        >
                          Rilis Token
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. ACTIVE TOKEN & TOKEN HISTORY */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white rounded-md border border-slate-200/90 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#0095ff]" />
              <span>Token Sesi Aktif</span>
            </h2>
            {activeExamToken && (
              <button
                type="button"
                onClick={() => handleDeactivateToken(activeExamToken)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-semibold transition"
              >
                <Power className="w-3 h-3" />
                <span>Nonaktifkan</span>
              </button>
            )}
          </div>

          <div className="bg-slate-900 rounded-lg p-5 text-white text-center space-y-3">
            <div className="text-[11px] uppercase tracking-wider text-blue-300 font-semibold truncate">
              {activeExam ? activeExam.title : 'Token Ruang SINTESA'}
            </div>
            <div className="font-mono text-3xl font-black tracking-widest text-yellow-300 select-all py-1">
              {displayTokenCode || 'BELUM RILIS'}
            </div>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => handleCopyToken(displayTokenCode)}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-[#0095ff] hover:bg-[#0080e0] text-white rounded text-xs font-semibold transition"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Tersalin' : 'Salin Token'}</span>
              </button>
            </div>
            <div className="flex items-center justify-center gap-1.5 text-[11px] text-blue-200 font-mono tabular-nums pt-1">
              <Clock className="w-3.5 h-3.5 text-yellow-400" />
              {activeExamToken ? (
                <span>
                  Sisa waktu:{' '}
                  <strong className="text-yellow-300">{formatCountdown(secondsLeft)}</strong>
                </span>
              ) : centerToken.code ? (
                <span>Token Pusat ({centerToken.testCode})</span>
              ) : (
                <span>Klik Rilis Token pada tabel</span>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 bg-white rounded-md border border-slate-200/90 shadow-xs p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-800 pb-2.5 border-b border-slate-100">
            Riwayat Rilis Token Sekolah
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#e9ecef] text-slate-700 font-bold text-[11px]">
                  <th className="py-2.5 px-3 rounded-l-md">Kode Token</th>
                  <th className="py-2.5 px-3">Paket Ujian</th>
                  <th className="py-2.5 px-3">Berlaku Hingga</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 rounded-r-md text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tokens.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      Belum ada riwayat token lokal yang dirilis.
                    </td>
                  </tr>
                ) : (
                  [...tokens]
                    .reverse()
                    .slice(0, 6)
                    .map((tok) => {
                      const exTitle =
                        exams.find((e) => e.id === tok.exam_id)?.title || 'Paket Ujian';
                      return (
                        <tr key={tok.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-mono font-bold text-slate-900">
                            {tok.token_code}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700">{exTitle}</td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600">
                            {new Date(tok.valid_until).toLocaleString('id-ID', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td className="py-2.5 px-3">
                            {tok.is_active ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Aktif</span>
                              </span>
                            ) : (
                              <span className="text-slate-500">Non-Aktif</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right">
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

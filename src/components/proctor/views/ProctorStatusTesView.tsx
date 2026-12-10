import React, { useMemo, useState } from 'react';
import { useAuth } from '../../../contexts/AuthContext';
import { tenantStore, generateUuid } from '../../../lib/supabase';
import { schoolAdminStore } from '../../../lib/schoolAdminStore';
import { proctorStore } from '../../../lib/proctorStore';
import { Exam, ExamToken } from '../../../types/database';
import { ArrowUpDown } from 'lucide-react';

interface ProctorStatusTesViewProps {
  schoolId: string;
  onTokenUpdated?: () => void;
  onToast: (msg: string) => void;
  onSuccessModal?: (message: string, title?: string, highlightCode?: string) => void;
}

type SortField =
  | 'kode_tes'
  | 'waktu_tes'
  | 'perpanjangan'
  | 'kelompok'
  | 'set'
  | 'token_tes';

interface StatusTesRow {
  exam: Exam;
  rowNumber: number;
  kodeTes: string;
  waktuTes: string;
  waktuPerpanjangan: string;
  kelompokNumber: string;
  sessionId: string;
  isSetActive: boolean;
  activeToken: ExamToken | null;
}

const formatDateShort = (dateStr?: string): string => {
  const d = dateStr ? new Date(dateStr) : new Date();
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return `${now.getDate()}/${now.getMonth() + 1}/${now.getFullYear()}`;
  }
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
};

const formatDotTime = (hhmm?: string, fallback = '07.00'): string => {
  if (!hhmm) return fallback;
  return hhmm.slice(0, 5).replace(':', '.');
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
  const [kelompokStates, setKelompokStates] = useState(() =>
    proctorStore.getKelompokStates(schoolId)
  );
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  const sessionSlots = schoolAdminStore.getSessionSlots(schoolId);
  const schedules = schoolAdminStore.getExamSchedules(schoolId);
  const settings = schoolAdminStore.getSchoolSettings(schoolId);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const handleSetExam = (row: StatusTesRow) => {
    const { exam, sessionId } = row;

    tenantStore.saveExam({
      ...exam,
      status: 'ongoing',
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
        kode_tes: row.kodeTes,
        session_id: sessionId,
      },
    });

    setExams(tenantStore.getExams(schoolId));
    setKelompokStates(proctorStore.getKelompokStates(schoolId));

    if (onSuccessModal) {
      onSuccessModal('Data Kelompok Berhasil Diaktifkan', 'Success');
    } else {
      onToast('Data Kelompok Berhasil Diaktifkan.');
    }
  };

  const handleReleaseToken = (row: StatusTesRow) => {
    const { exam } = row;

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
      details: { token_code: code, exam_title: exam.title, kode_tes: row.kodeTes },
    });

    setTokens(tenantStore.getTokens(schoolId));
    onTokenUpdated?.();

    if (onSuccessModal) {
      onSuccessModal(`Token Tes untuk ${row.kodeTes} berhasil dirilis.`, 'Success', code);
    } else {
      onToast(`Token Tes "${code}" berhasil dirilis.`);
    }
  };

  const rows = useMemo<StatusTesRow[]>(() => {
    const npsnSuffix = (currentSchool?.npsn || '26').slice(-2);
    const defaultSlot = sessionSlots[0];
    const defaultSlotId = defaultSlot?.id || '1';

    return exams.map((exam, idx) => {
      const schedule = schedules.find((sc) => sc.exam_id === exam.id);
      const kodeTes = `SIMSINTESA${npsnSuffix}${String(idx + 1).padStart(2, '0')}`;

      const dateLabel = formatDateShort(schedule?.exam_date || exam.created_at);
      const startLabel = formatDotTime(
        schedule?.start_time || defaultSlot?.start_time,
        '07.00'
      );
      const endLabel = formatDotTime(
        schedule?.end_time || defaultSlot?.end_time,
        '15.30'
      );
      const waktuTes = `${dateLabel} ${startLabel} - ${endLabel}`;

      const stateRecord = kelompokStates.find(
        (k) => k.exam_id === exam.id && k.session_id === defaultSlotId
      );
      const activeToken =
        tokens.find((t) => t.is_active && t.exam_id === exam.id) || null;
      const isSetActive =
        Boolean(activeToken) ||
        (exam.status === 'ongoing' && Boolean(stateRecord?.is_active));

      return {
        exam,
        rowNumber: idx + 1,
        kodeTes,
        waktuTes,
        waktuPerpanjangan: '-',
        kelompokNumber: '1',
        sessionId: defaultSlotId,
        isSetActive,
        activeToken,
      };
    });
  }, [exams, schedules, sessionSlots, kelompokStates, tokens, currentSchool?.npsn]);

  const sortedRows = useMemo(() => {
    if (!sortField) return rows;

    return [...rows].sort((a, b) => {
      let valA = '';
      let valB = '';

      if (sortField === 'kode_tes') {
        valA = a.kodeTes;
        valB = b.kodeTes;
      } else if (sortField === 'waktu_tes') {
        valA = a.waktuTes;
        valB = b.waktuTes;
      } else if (sortField === 'perpanjangan') {
        valA = a.waktuPerpanjangan;
        valB = b.waktuPerpanjangan;
      } else if (sortField === 'kelompok') {
        valA = a.kelompokNumber;
        valB = b.kelompokNumber;
      } else if (sortField === 'set') {
        valA = a.isSetActive ? '1' : '0';
        valB = b.isSetActive ? '1' : '0';
      } else {
        valA = a.activeToken?.token_code || (a.isSetActive ? 'Rilis Token' : '-');
        valB = b.activeToken?.token_code || (b.isSetActive ? 'Rilis Token' : '-');
      }

      const cmp = valA.localeCompare(valB, 'id', { numeric: true });
      return sortAsc ? cmp : -cmp;
    });
  }, [rows, sortField, sortAsc]);

  return (
    <div className="bg-white rounded-md border border-slate-200/80 shadow-xs p-5">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-[#f1f4f8] text-slate-700 font-bold text-[12px]">
              <th className="py-3.5 px-4 rounded-l-md w-14">No</th>
              <th className="py-3.5 px-4">
                <button
                  type="button"
                  onClick={() => handleSort('kode_tes')}
                  className="inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Kode Tes</span>
                  <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                </button>
              </th>
              <th className="py-3.5 px-4">
                <button
                  type="button"
                  onClick={() => handleSort('waktu_tes')}
                  className="inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Waktu Tes</span>
                  <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                </button>
              </th>
              <th className="py-3.5 px-4">
                <button
                  type="button"
                  onClick={() => handleSort('perpanjangan')}
                  className="inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Waktu Perpanjangan Tes</span>
                  <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                </button>
              </th>
              <th className="py-3.5 px-4">
                <button
                  type="button"
                  onClick={() => handleSort('kelompok')}
                  className="inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Kelompok Tes</span>
                  <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                </button>
              </th>
              <th className="py-3.5 px-4 text-center">
                <button
                  type="button"
                  onClick={() => handleSort('set')}
                  className="inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Set</span>
                  <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                </button>
              </th>
              <th className="py-3.5 px-4 rounded-r-md text-center">
                <button
                  type="button"
                  onClick={() => handleSort('token_tes')}
                  className="inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Token Tes</span>
                  <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                </button>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sortedRows.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-500">
                  Belum ada data status tes yang tersedia.
                </td>
              </tr>
            ) : (
              sortedRows.map((row) => (
                <tr key={row.exam.id} className="hover:bg-slate-50/70 transition">
                  <td className="py-4 px-4 font-mono tabular-nums text-slate-600">
                    {row.rowNumber}
                  </td>
                  <td className="py-4 px-4 font-mono text-slate-700 whitespace-nowrap">
                    {row.kodeTes}
                  </td>
                  <td className="py-4 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {row.waktuTes}
                  </td>
                  <td className="py-4 px-4 text-slate-600">{row.waktuPerpanjangan}</td>
                  <td className="py-4 px-4 font-mono tabular-nums text-slate-700">
                    {row.kelompokNumber}
                  </td>
                  <td className="py-4 px-4 text-center">
                    <button
                      type="button"
                      onClick={() => handleSetExam(row)}
                      className={`px-7 py-2 rounded-md text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                        row.isSetActive
                          ? 'bg-slate-400 hover:bg-slate-500 text-white'
                          : 'bg-[#0095ff] hover:bg-[#0080e0] text-white shadow-xs'
                      }`}
                    >
                      Set
                    </button>
                  </td>
                  <td className="py-4 px-4 text-center">
                    {row.isSetActive ? (
                      <div className="inline-flex items-center justify-center gap-2">
                        {row.activeToken && (
                          <span className="font-mono font-bold text-slate-800 tracking-wider">
                            {row.activeToken.token_code}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleReleaseToken(row)}
                          className="px-4 py-2 bg-[#0095ff] hover:bg-[#0080e0] text-white rounded-md text-xs font-semibold shadow-xs transition whitespace-nowrap cursor-pointer"
                        >
                          Rilis Token
                        </button>
                      </div>
                    ) : (
                      <span className="text-slate-600">-</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

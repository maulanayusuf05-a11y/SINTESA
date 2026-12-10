import React, { useMemo, useState } from 'react';
import { tenantStore } from '../../../lib/supabase';
import { findStudentProfile } from '../../../lib/accountUtils';
import { schoolAdminStore } from '../../../lib/schoolAdminStore';
import { Student } from '../../../types/database';
import { ArrowUpDown, Search } from 'lucide-react';

interface ProctorDaftarPesertaViewProps {
  schoolId: string;
  onToast?: (msg: string) => void;
}

type SortField = 'username' | 'full_name' | 'kelompok' | 'nik';

interface DaftarPesertaRow {
  student: Student;
  username: string;
  kelompokNumber: string;
  sessionId: string;
  nikNumber: string;
}

export const ProctorDaftarPesertaView: React.FC<ProctorDaftarPesertaViewProps> = ({
  schoolId,
}) => {
  const students = tenantStore.getStudents(schoolId);
  const profiles = tenantStore.getProfiles();
  const exams = tenantStore.getExams(schoolId);
  const sessionSlots = schoolAdminStore.getSessionSlots(schoolId);
  const allocations = schoolAdminStore.getParticipantAllocations(schoolId);

  const activeExam =
    exams.find((e) => e.status === 'ongoing') ||
    exams.find((e) => e.status === 'scheduled') ||
    exams[0] ||
    null;

  const [pendingKelompokId, setPendingKelompokId] = useState<string>('all');
  const [appliedKelompokId, setAppliedKelompokId] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  const getKelompokNumber = (sessionId: string): string => {
    const idx = sessionSlots.findIndex((s) => s.id === sessionId);
    return idx >= 0 ? String(idx + 1) : '1';
  };

  const handleApplyFilter = () => {
    setAppliedKelompokId(pendingKelompokId);
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const rows = useMemo<DaftarPesertaRow[]>(() => {
    const defaultSlotId = sessionSlots[0]?.id || '1';

    return students
      .filter((st) => st.is_active !== false)
      .map((student) => {
        const prof = findStudentProfile(student, profiles);
        const alloc =
          allocations.find(
            (a) =>
              a.student_id === student.id &&
              (!activeExam || a.exam_id === activeExam.id)
          ) ||
          allocations.find((a) => a.student_id === student.id) ||
          null;

        const sessionId = alloc?.session_id || defaultSlotId;
        const username = prof?.email || student.nisn;
        const nikNumber = student.nis || student.nisn;

        return {
          student,
          username,
          kelompokNumber: getKelompokNumber(sessionId),
          sessionId,
          nikNumber,
        };
      });
  }, [students, profiles, allocations, activeExam, sessionSlots]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    const filtered = rows.filter((row) => {
      const matchKelompok =
        appliedKelompokId === 'all' || row.sessionId === appliedKelompokId;
      const matchSearch =
        !q ||
        row.username.toLowerCase().includes(q) ||
        row.student.full_name.toLowerCase().includes(q) ||
        row.nikNumber.toLowerCase().includes(q);
      return matchKelompok && matchSearch;
    });

    if (!sortField) return filtered;

    return [...filtered].sort((a, b) => {
      let valA = '';
      let valB = '';
      if (sortField === 'username') {
        valA = a.username;
        valB = b.username;
      } else if (sortField === 'full_name') {
        valA = a.student.full_name;
        valB = b.student.full_name;
      } else if (sortField === 'kelompok') {
        valA = a.kelompokNumber;
        valB = b.kelompokNumber;
      } else {
        valA = a.nikNumber;
        valB = b.nikNumber;
      }
      const cmp = valA.localeCompare(valB, 'id', { numeric: true });
      return sortAsc ? cmp : -cmp;
    });
  }, [rows, appliedKelompokId, searchTerm, sortField, sortAsc]);

  return (
    <div className="space-y-5">
      {/* Filter Block (Kelompok dropdown + Apply) */}
      <div className="space-y-2.5">
        <h2 className="text-sm font-semibold text-slate-700">Filter</h2>
        <div className="flex flex-wrap items-end gap-3 text-xs">
          <div className="w-full sm:w-64">
            <label
              htmlFor="daftar-peserta-kelompok-filter"
              className="block font-medium text-slate-600 mb-1.5"
            >
              Kelompok
            </label>
            <select
              id="daftar-peserta-kelompok-filter"
              value={pendingKelompokId}
              onChange={(e) => setPendingKelompokId(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-slate-700 font-medium focus:outline-none focus:border-[#0095ff]"
            >
              <option value="all">Pilih Kelompok</option>
              {sessionSlots.map((slot, idx) => (
                <option key={slot.id} value={slot.id}>
                  {idx + 1}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleApplyFilter}
            className="px-6 py-2 bg-[#0095ff] hover:bg-[#0080e0] text-white font-semibold rounded-md shadow-xs transition cursor-pointer whitespace-nowrap shrink-0"
          >
            Apply
          </button>
        </div>
      </div>

      {/* Main White Card: Search + 5-Column Table */}
      <div className="bg-white rounded-md border border-slate-200/80 shadow-xs p-5 space-y-4">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search by Username, Nama dan NIK"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-md text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#0095ff]"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#f1f4f8] text-slate-700 font-bold text-[12px]">
                <th className="py-3.5 px-4 rounded-l-md w-14">No</th>
                <th className="py-3.5 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('username')}
                    className="inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>Username</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                </th>
                <th className="py-3.5 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('full_name')}
                    className="inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>Nama</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                </th>
                <th className="py-3.5 px-4 text-center">
                  <button
                    type="button"
                    onClick={() => handleSort('kelompok')}
                    className="inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Kelompok</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                </th>
                <th className="py-3.5 px-4 rounded-r-md text-center">
                  <button
                    type="button"
                    onClick={() => handleSort('nik')}
                    className="inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>NIK/No. Peserta</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    Tidak ada data peserta yang sesuai dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, idx) => (
                  <tr
                    key={row.student.id}
                    className={
                      idx % 2 === 1
                        ? 'bg-slate-50/50 hover:bg-slate-50 transition'
                        : 'hover:bg-slate-50/70 transition'
                    }
                  >
                    <td className="py-3.5 px-4 font-mono tabular-nums text-slate-600">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-slate-700">
                      {row.username}
                    </td>
                    <td className="py-3.5 px-4 text-slate-800 uppercase font-medium">
                      {row.student.full_name}
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono tabular-nums text-slate-700">
                      {row.kelompokNumber}
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono tabular-nums text-slate-700">
                      {row.nikNumber}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../../contexts/AuthContext';
import { tenantStore, generateUuid } from '../../../lib/supabase';
import { findStudentProfile } from '../../../lib/accountUtils';
import { schoolAdminStore, ParticipantAllocation } from '../../../lib/schoolAdminStore';
import { proctorStore } from '../../../lib/proctorStore';
import { Student } from '../../../types/database';
import { ArrowUpDown, RotateCcw, Search } from 'lucide-react';

interface ProctorKelompokTesViewProps {
  schoolId: string;
  onToast: (msg: string) => void;
  onSuccessModal?: (message: string, title?: string) => void;
  onWarningModal?: (message: string, title?: string) => void;
}

type KelompokStatusFilter = 'all' | 'active' | 'non_active';
type SortField = 'status' | 'kode_test' | 'username' | 'full_name' | 'kelompok';

interface KelompokRow {
  student: Student;
  username: string;
  kodeTest: string;
  kelompokNumber: string;
  sessionId: string;
  allocation: ParticipantAllocation | null;
  isActive: boolean;
}

export const ProctorKelompokTesView: React.FC<ProctorKelompokTesViewProps> = ({
  schoolId,
  onToast,
  onSuccessModal,
  onWarningModal,
}) => {
  const { user, currentSchool } = useAuth();

  const exams = tenantStore.getExams(schoolId);
  const students = tenantStore.getStudents(schoolId);
  const profiles = tenantStore.getProfiles();
  const rooms = schoolAdminStore.getExamRooms(schoolId);
  const sessionSlots = schoolAdminStore.getSessionSlots(schoolId);
  const questionBanks = tenantStore.getQuestionBanks(schoolId);

  const defaultExam =
    exams.find((e) => e.status === 'ongoing') ||
    exams.find((e) => e.status === 'scheduled') ||
    exams[0] ||
    null;

  // Pending filter values (before clicking Apply)
  const [pendingStatusFilter, setPendingStatusFilter] =
    useState<KelompokStatusFilter>('all');
  const [pendingExamId, setPendingExamId] = useState<string>(defaultExam?.id || '');
  const [pendingKelompokId, setPendingKelompokId] = useState<string>(
    sessionSlots[0]?.id || '1'
  );

  // Applied filter values
  const [appliedStatusFilter, setAppliedStatusFilter] =
    useState<KelompokStatusFilter>('all');
  const [appliedExamId, setAppliedExamId] = useState<string>(defaultExam?.id || '');
  const [appliedKelompokId, setAppliedKelompokId] = useState<string>(
    sessionSlots[0]?.id || '1'
  );

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [allocations, setAllocations] = useState<ParticipantAllocation[]>(() =>
    schoolAdminStore.getParticipantAllocations(schoolId)
  );
  const [, setVersion] = useState<number>(0);

  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  const selectedExam = exams.find((e) => e.id === appliedExamId) || exams[0] || null;
  const effectiveExamId = selectedExam?.id || '';

  const getTestCode = (examId: string): string => {
    const idx = exams.findIndex((e) => e.id === examId);
    const npsnSuffix = (currentSchool?.npsn || '26').slice(-2);
    return `SIMSINTESA${npsnSuffix}${String(Math.max(0, idx) + 1).padStart(2, '0')}`;
  };

  const getKelompokNumber = (sessionId: string): string => {
    const idx = sessionSlots.findIndex((s) => s.id === sessionId);
    return idx >= 0 ? String(idx + 1) : '1';
  };

  const showRequireStatusTesPopup = () => {
    const msg = 'Anda perlu melakukan Set Kelompok terlebih dahulu pada menu Status Tes.';
    if (onWarningModal) {
      onWarningModal(msg, '');
    } else {
      onToast(msg);
    }
  };

  useEffect(() => {
    if (!proctorStore.isStatusTesSet(schoolId, effectiveExamId || undefined)) {
      showRequireStatusTesPopup();
    }
    // Trigger once when entering Kelompok Tes (or changing school/exam)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolId, effectiveExamId]);

  const handleApplyFilter = () => {
    if (!proctorStore.isStatusTesSet(schoolId, pendingExamId || effectiveExamId || undefined)) {
      showRequireStatusTesPopup();
      return;
    }
    setAppliedStatusFilter(pendingStatusFilter);
    setAppliedExamId(pendingExamId);
    setAppliedKelompokId(pendingKelompokId);
    setSelectedStudentIds([]);
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const rows = useMemo<KelompokRow[]>(() => {
    const testCode = effectiveExamId ? getTestCode(effectiveExamId) : 'SIMSINTESA01';
    const defaultSlotId =
      appliedKelompokId !== 'all'
        ? appliedKelompokId
        : sessionSlots[0]?.id || '1';

    return students
      .filter((st) => st.is_active !== false)
      .map((student) => {
        const prof = findStudentProfile(student, profiles);
        const username = prof?.email || student.nisn;
        const alloc =
          allocations.find(
            (a) =>
              a.student_id === student.id &&
              (!effectiveExamId || a.exam_id === effectiveExamId)
          ) || null;

        const rowSessionId = alloc?.session_id || defaultSlotId;
        const isActive =
          Boolean(alloc) &&
          Boolean(effectiveExamId) &&
          proctorStore.isKelompokActive(schoolId, effectiveExamId, rowSessionId);

        return {
          student,
          username,
          kodeTest: testCode,
          kelompokNumber: getKelompokNumber(rowSessionId),
          sessionId: rowSessionId,
          allocation: alloc,
          isActive,
        };
      });
  }, [
    students,
    profiles,
    allocations,
    effectiveExamId,
    appliedKelompokId,
    sessionSlots,
    schoolId,
    exams,
    currentSchool?.npsn,
  ]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    const filtered = rows.filter((row) => {
      const matchStatus =
        appliedStatusFilter === 'all' ||
        (appliedStatusFilter === 'active' ? row.isActive : !row.isActive);

      const matchKelompok =
        appliedKelompokId === 'all' ||
        !row.allocation ||
        row.sessionId === appliedKelompokId;

      const matchQuery =
        !q ||
        row.username.toLowerCase().includes(q) ||
        row.student.full_name.toLowerCase().includes(q);

      return matchStatus && matchKelompok && matchQuery;
    });

    if (!sortField) return filtered;

    return [...filtered].sort((a, b) => {
      let valA = '';
      let valB = '';
      if (sortField === 'status') {
        valA = a.isActive ? 'Active' : 'Non Active';
        valB = b.isActive ? 'Active' : 'Non Active';
      } else if (sortField === 'kode_test') {
        valA = a.kodeTest;
        valB = b.kodeTest;
      } else if (sortField === 'username') {
        valA = a.username;
        valB = b.username;
      } else if (sortField === 'full_name') {
        valA = a.student.full_name;
        valB = b.student.full_name;
      } else {
        valA = a.kelompokNumber;
        valB = b.kelompokNumber;
      }
      const cmp = valA.localeCompare(valB, 'id', { numeric: true });
      return sortAsc ? cmp : -cmp;
    });
  }, [rows, appliedStatusFilter, appliedKelompokId, searchTerm, sortField, sortAsc]);

  const ensureSessionsForStudents = (targetStudents: Student[]) => {
    if (!selectedExam) return;
    const existingSessions = tenantStore.getSessions(schoolId);
    const totalQuestions =
      questionBanks.find((b) => b.id === selectedExam.question_bank_id)?.total_questions || 0;

    targetStudents.forEach((st) => {
      const exists = existingSessions.some(
        (s) => s.exam_id === selectedExam.id && s.student_id === st.id
      );
      if (!exists) {
        tenantStore.updateSession({
          id: generateUuid(),
          school_id: schoolId,
          exam_id: selectedExam.id,
          student_id: st.id,
          student_name: st.full_name,
          student_nisn: st.nisn,
          class_name: st.class_name,
          status: 'not_started',
          remaining_seconds: (selectedExam.duration_minutes || 60) * 60,
          answered_count: 0,
          total_questions: totalQuestions,
          created_at: new Date().toISOString(),
        });
      }
    });
  };

  const toggleSelectAll = () => {
    if (
      filteredRows.length > 0 &&
      selectedStudentIds.length === filteredRows.length
    ) {
      setSelectedStudentIds([]);
    } else {
      setSelectedStudentIds(filteredRows.map((r) => r.student.id));
    }
  };

  const toggleSelectStudent = (studentId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId]
    );
  };

  const handleAssign = () => {
    if (!proctorStore.isStatusTesSet(schoolId, effectiveExamId || undefined)) {
      showRequireStatusTesPopup();
      return;
    }
    if (!selectedExam) {
      onToast('Belum ada paket tes yang tersedia.');
      return;
    }
    if (selectedStudentIds.length === 0) {
      onToast('Centang minimal 1 peserta untuk di-Assign.');
      return;
    }

    const targetSlot =
      sessionSlots.find((s) => s.id === appliedKelompokId) || sessionSlots[0];
    const defaultRoom = rooms.find((r) => r.is_active) || rooms[0];
    if (!targetSlot || !defaultRoom) {
      onToast('Pastikan sesi dan ruang ujian telah tersedia.');
      return;
    }

    const chosenStudents = students.filter((st) =>
      selectedStudentIds.includes(st.id)
    );
    const currentInRoom = allocations.filter(
      (a) =>
        a.exam_id === selectedExam.id &&
        a.room_id === defaultRoom.id &&
        a.session_id === targetSlot.id
    ).length;

    const payload = chosenStudents.map((st, idx) => ({
      school_id: schoolId,
      student_id: st.id,
      student_name: st.full_name,
      student_nisn: st.nisn,
      class_name: st.class_name || '-',
      exam_id: selectedExam.id,
      exam_title: selectedExam.title,
      room_id: defaultRoom.id,
      room_name: `${defaultRoom.code} - ${defaultRoom.name}`,
      session_id: targetSlot.id,
      session_name: `${targetSlot.name} (${targetSlot.start_time}-${targetSlot.end_time})`,
      seat_number: `${defaultRoom.code}-${String(currentInRoom + idx + 1).padStart(3, '0')}`,
    }));

    const next = schoolAdminStore.saveParticipantAllocationsBatch(
      schoolId,
      selectedExam.id,
      payload
    );
    ensureSessionsForStudents(chosenStudents);
    proctorStore.setKelompokActive(schoolId, selectedExam.id, targetSlot.id, true);

    tenantStore.addAuditLog({
      school_id: schoolId,
      user_id: user?.id || 'proctor',
      user_role: 'proctor',
      user_email: user?.email || '',
      action: 'ASSIGN_KELOMPOK_TES',
      entity_type: 'EXAM',
      entity_id: selectedExam.id,
      details: {
        exam_title: selectedExam.title,
        session_name: targetSlot.name,
        assigned_count: payload.length,
      },
    });

    setAllocations(next);
    setSelectedStudentIds([]);
    setVersion((v) => v + 1);
    if (onSuccessModal) {
      onSuccessModal('Data Kelompok Berhasil Diaktifkan');
    } else {
      onToast(`${payload.length} peserta berhasil di-Assign ke Kelompok ${getKelompokNumber(targetSlot.id)}.`);
    }
  };

  const handleUnassign = () => {
    if (selectedStudentIds.length === 0) {
      onToast('Centang minimal 1 peserta untuk di-Unassign.');
      return;
    }

    const targets = filteredRows.filter(
      (r) => selectedStudentIds.includes(r.student.id) && r.allocation
    );
    if (targets.length === 0) {
      onToast('Peserta terpilih belum berstatus Active / Assigned.');
      return;
    }

    targets.forEach((row) => {
      if (row.allocation) {
        schoolAdminStore.deleteParticipantAllocation(row.allocation.id);
      }
    });

    tenantStore.addAuditLog({
      school_id: schoolId,
      user_id: user?.id || 'proctor',
      user_role: 'proctor',
      user_email: user?.email || '',
      action: 'UNASSIGN_KELOMPOK_TES',
      entity_type: 'EXAM',
      entity_id: effectiveExamId,
      details: { unassigned_count: targets.length },
    });

    setAllocations(schoolAdminStore.getParticipantAllocations(schoolId));
    setSelectedStudentIds([]);
    setVersion((v) => v + 1);
    if (onSuccessModal) {
      onSuccessModal(`${targets.length} peserta berhasil di-Unassign dari kelompok tes.`);
    } else {
      onToast(`${targets.length} peserta berhasil di-Unassign.`);
    }
  };

  const handleResetSelected = () => {
    if (selectedStudentIds.length === 0) {
      onToast('Centang minimal 1 peserta untuk di-Reset.');
      return;
    }

    const existingSessions = tenantStore.getSessions(schoolId);
    let resetCount = 0;

    selectedStudentIds.forEach((studentId) => {
      const st = students.find((s) => s.id === studentId);
      if (!st) return;

      const targetSession =
        existingSessions.find(
          (s) => s.student_id === studentId && (!effectiveExamId || s.exam_id === effectiveExamId)
        ) || null;

      if (targetSession) {
        tenantStore.updateSession({
          ...targetSession,
          status: 'not_started',
          finished_by_admin: false,
          ip_address: undefined,
          browser_info: undefined,
          remaining_seconds:
            targetSession.remaining_seconds > 0
              ? targetSession.remaining_seconds
              : (selectedExam?.duration_minutes || 60) * 60,
        });
      }

      proctorStore.addResetRequest({
        school_id: schoolId,
        session_id: targetSession?.id || generateUuid(),
        student_id: st.id,
        student_name: st.full_name,
        student_nisn: st.nisn,
        class_name: st.class_name || '-',
        exam_id: effectiveExamId,
        exam_title: selectedExam?.title || '-',
        reason: 'Reset peserta dari menu Kelompok Tes',
        requested_by: user?.full_name || 'Proktor',
        status: 'approved',
        resolved_by: user?.full_name || 'Proktor',
        resolved_at: new Date().toISOString(),
      });
      resetCount += 1;
    });

    setSelectedStudentIds([]);
    setVersion((v) => v + 1);
    if (onSuccessModal) {
      onSuccessModal(`Reset sesi untuk ${resetCount} peserta berhasil diproses.`);
    } else {
      onToast(`Reset sesi untuk ${resetCount} peserta berhasil diproses.`);
    }
  };

  return (
    <div className="space-y-5">
      {/* Filter Block (Matches uploaded screenshot 1: Status, 2: Kode Tes, 3: Kelompok, 4: Apply) */}
      <div className="space-y-2.5">
        <h2 className="text-sm font-semibold text-slate-700">Filter</h2>
        <div className="flex flex-wrap items-end gap-3 text-xs">
          <div className="w-full sm:w-52">
            <label
              htmlFor="kelompok-status-filter"
              className="block font-medium text-slate-600 mb-1.5"
            >
              Status
            </label>
            <select
              id="kelompok-status-filter"
              value={pendingStatusFilter}
              onChange={(e) =>
                setPendingStatusFilter(e.target.value as KelompokStatusFilter)
              }
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-slate-700 font-medium focus:outline-none focus:border-[#0095ff]"
            >
              <option value="all">Semua</option>
              <option value="active">Aktif</option>
              <option value="non_active">Non Aktif</option>
            </select>
          </div>

          <div className="w-full sm:w-56">
            <label
              htmlFor="kelompok-kode-tes-filter"
              className="block font-medium text-slate-600 mb-1.5"
            >
              Kode Tes
            </label>
            <select
              id="kelompok-kode-tes-filter"
              value={pendingExamId}
              onChange={(e) => setPendingExamId(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-slate-700 font-medium focus:outline-none focus:border-[#0095ff]"
            >
              {exams.length === 0 ? (
                <option value="">Belum ada Kode Tes</option>
              ) : (
                exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {getTestCode(ex.id)}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="w-full sm:w-52">
            <label
              htmlFor="kelompok-group-filter"
              className="block font-medium text-slate-600 mb-1.5"
            >
              Kelompok
            </label>
            <select
              id="kelompok-group-filter"
              value={pendingKelompokId}
              onChange={(e) => setPendingKelompokId(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-slate-700 font-medium focus:outline-none focus:border-[#0095ff]"
            >
              <option value="all">Semua</option>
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

      {/* Main White Card: Search + Unassign/Assign/Reset + Table */}
      <div className="bg-white rounded-md border border-slate-200/80 shadow-xs p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search by Username atau Nama Peserta"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-md text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#0095ff]"
            />
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleUnassign}
              className="px-4 py-2 rounded-md border border-blue-200 bg-white hover:bg-blue-50 text-[#0095ff] text-xs font-semibold transition whitespace-nowrap cursor-pointer"
            >
              Unassign
            </button>
            <button
              type="button"
              onClick={handleAssign}
              className="px-4 py-2 rounded-md bg-[#0095ff] hover:bg-[#0080e0] text-white text-xs font-semibold shadow-xs transition whitespace-nowrap cursor-pointer"
            >
              Assign
            </button>
            <button
              type="button"
              onClick={handleResetSelected}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#f1416c] hover:bg-[#d9214e] text-white text-xs font-semibold shadow-xs transition whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Table with exact columns from screenshot */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#f1f4f8] text-slate-700 font-bold text-[12px] border-b border-slate-200">
                <th className="py-3 px-4 w-12">
                  <input
                    type="checkbox"
                    checked={
                      filteredRows.length > 0 &&
                      selectedStudentIds.length === filteredRows.length
                    }
                    onChange={toggleSelectAll}
                    aria-label="Pilih semua peserta"
                    className="rounded border-slate-300 text-[#0095ff] focus:ring-[#0095ff] cursor-pointer"
                  />
                </th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('status')}
                    className="inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>Status</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('kode_test')}
                    className="inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>Kode Test</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('username')}
                    className="inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>Username</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('full_name')}
                    className="inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>Nama Peserta</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                </th>
                <th className="py-3 px-4 text-center">
                  <button
                    type="button"
                    onClick={() => handleSort('kelompok')}
                    className="inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Kelompok</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    Tidak ada data peserta yang sesuai dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const isChecked = selectedStudentIds.includes(row.student.id);
                  return (
                    <tr key={row.student.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3.5 px-4">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectStudent(row.student.id)}
                          aria-label={`Pilih ${row.student.full_name}`}
                          className="rounded border-slate-300 text-[#0095ff] focus:ring-[#0095ff] cursor-pointer"
                        />
                      </td>
                      <td className="py-3.5 px-4">
                        {row.isActive ? (
                          <span className="inline-block px-4 py-1.5 rounded bg-emerald-50 text-emerald-700 text-xs font-medium text-center min-w-[104px]">
                            Active
                          </span>
                        ) : (
                          <span className="inline-block px-4 py-1.5 rounded bg-[#ffe4e6] text-[#e11d48] text-xs font-medium text-center min-w-[104px]">
                            Non Active
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-700">
                        {row.kodeTest}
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
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

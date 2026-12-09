import React, { useState } from 'react';
import { useAuth } from '../../../contexts/AuthContext';
import { tenantStore, generateUuid } from '../../../lib/supabase';
import { schoolAdminStore, ParticipantAllocation } from '../../../lib/schoolAdminStore';
import { proctorStore } from '../../../lib/proctorStore';
import { Layers, CheckCircle2, Trash2, Users, Power } from 'lucide-react';

interface ProctorKelompokTesViewProps {
  schoolId: string;
  onToast: (msg: string) => void;
  onSuccessModal?: (message: string, title?: string) => void;
}

export const ProctorKelompokTesView: React.FC<ProctorKelompokTesViewProps> = ({
  schoolId,
  onToast,
  onSuccessModal,
}) => {
  const { user } = useAuth();

  const exams = tenantStore.getExams(schoolId);
  const students = tenantStore.getStudents(schoolId);
  const classes = tenantStore.getClasses(schoolId);
  const rooms = schoolAdminStore.getExamRooms(schoolId);
  const sessionSlots = schoolAdminStore.getSessionSlots(schoolId);
  const questionBanks = tenantStore.getQuestionBanks(schoolId);

  const defaultExam =
    exams.find((e) => e.status === 'ongoing') ||
    exams.find((e) => e.status === 'scheduled') ||
    exams[0] ||
    null;

  const [selectedExamId, setSelectedExamId] = useState<string>(defaultExam?.id || '');
  const [selectedSessionId, setSelectedSessionId] = useState<string>(sessionSlots[0]?.id || '');
  const [selectedRoomId, setSelectedRoomId] = useState<string>(rooms[0]?.id || '');
  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [allocations, setAllocations] = useState<ParticipantAllocation[]>(() =>
    schoolAdminStore.getParticipantAllocations(schoolId)
  );
  const [, setKelompokVersion] = useState(0);

  const selectedExam = exams.find((e) => e.id === selectedExamId) || exams[0] || null;
  const effectiveExamId = selectedExam?.id || '';

  const examAllocations = allocations.filter(
    (a) => !effectiveExamId || a.exam_id === effectiveExamId
  );

  const ensureSessionsForStudents = (targetStudents: typeof students) => {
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

  const handleAssignAll = () => {
    const room = rooms.find((r) => r.id === selectedRoomId) || rooms[0];
    const slot = sessionSlots.find((s) => s.id === selectedSessionId) || sessionSlots[0];
    if (!selectedExam || !room || !slot) {
      onToast('Pastikan paket ujian, ruang, dan sesi tersedia.');
      return;
    }

    const targetStudents = students.filter(
      (st) =>
        st.is_active !== false &&
        (selectedClassId === 'all' || st.class_id === selectedClassId)
    );
    if (targetStudents.length === 0) {
      onToast('Tidak ada peserta aktif pada filter kelas terpilih.');
      return;
    }

    const activeRooms = rooms.filter((r) => r.is_active);
    const orderedRooms = activeRooms.length > 0 ? activeRooms : [room];
    const startIdx = Math.max(0, orderedRooms.findIndex((r) => r.id === room.id));
    const rotatedRooms = [...orderedRooms.slice(startIdx), ...orderedRooms.slice(0, startIdx)];

    const payload: Omit<ParticipantAllocation, 'id' | 'created_at'>[] = [];
    let roomIdx = 0;
    let seatNum = 1;

    targetStudents.forEach((st) => {
      const currentRoom = rotatedRooms[roomIdx] || room;
      payload.push({
        school_id: schoolId,
        student_id: st.id,
        student_name: st.full_name,
        student_nisn: st.nisn,
        class_name: st.class_name || '-',
        exam_id: selectedExam.id,
        exam_title: selectedExam.title,
        room_id: currentRoom.id,
        room_name: `${currentRoom.code} - ${currentRoom.name}`,
        session_id: slot.id,
        session_name: `${slot.name} (${slot.start_time}-${slot.end_time})`,
        seat_number: `${currentRoom.code}-${String(seatNum).padStart(3, '0')}`,
      });
      seatNum += 1;
      if (seatNum > currentRoom.capacity && roomIdx + 1 < rotatedRooms.length) {
        roomIdx += 1;
        seatNum = 1;
      }
    });

    const next = schoolAdminStore.saveParticipantAllocationsBatch(
      schoolId,
      selectedExam.id,
      payload
    );
    ensureSessionsForStudents(targetStudents);
    proctorStore.setKelompokActive(schoolId, selectedExam.id, slot.id, true);

    tenantStore.addAuditLog({
      school_id: schoolId,
      user_id: user?.id || 'proctor',
      user_role: 'proctor',
      user_email: user?.email || '',
      action: 'ASSIGN_ALL_KELOMPOK_TES',
      entity_type: 'EXAM',
      entity_id: selectedExam.id,
      details: {
        exam_title: selectedExam.title,
        session_name: slot.name,
        assigned_count: payload.length,
      },
    });

    setAllocations(next);
    setKelompokVersion((v) => v + 1);
    if (onSuccessModal) {
      onSuccessModal('Data Kelompok Berhasil Diaktifkan');
    } else {
      onToast(
        `Assign All berhasil: ${payload.length} peserta diaktifkan ke ${slot.name} (${selectedExam.title}).`
      );
    }
  };

  const handleAssignSelected = () => {
    const room = rooms.find((r) => r.id === selectedRoomId) || rooms[0];
    const slot = sessionSlots.find((s) => s.id === selectedSessionId) || sessionSlots[0];
    if (!selectedExam || !room || !slot || selectedStudentIds.length === 0) {
      onToast('Pilih ujian, ruang, sesi, dan centang minimal 1 peserta.');
      return;
    }

    const chosen = students.filter((st) => selectedStudentIds.includes(st.id));
    const currentInRoom = examAllocations.filter(
      (a) => a.room_id === room.id && a.session_id === slot.id
    ).length;

    const payload = chosen.map((st, idx) => ({
      school_id: schoolId,
      student_id: st.id,
      student_name: st.full_name,
      student_nisn: st.nisn,
      class_name: st.class_name || '-',
      exam_id: selectedExam.id,
      exam_title: selectedExam.title,
      room_id: room.id,
      room_name: `${room.code} - ${room.name}`,
      session_id: slot.id,
      session_name: `${slot.name} (${slot.start_time}-${slot.end_time})`,
      seat_number: `${room.code}-${String(currentInRoom + idx + 1).padStart(3, '0')}`,
    }));

    const next = schoolAdminStore.saveParticipantAllocationsBatch(
      schoolId,
      selectedExam.id,
      payload
    );
    ensureSessionsForStudents(chosen);
    proctorStore.setKelompokActive(schoolId, selectedExam.id, slot.id, true);

    setAllocations(next);
    setSelectedStudentIds([]);
    setKelompokVersion((v) => v + 1);
    if (onSuccessModal) {
      onSuccessModal('Data Kelompok Berhasil Diaktifkan');
    } else {
      onToast(`${payload.length} peserta terpilih dialokasikan ke ${slot.name} · ${room.name}.`);
    }
  };

  const handleToggleKelompokActive = (sessionId: string, nextActive: boolean) => {
    if (!effectiveExamId) return;
    proctorStore.setKelompokActive(schoolId, effectiveExamId, sessionId, nextActive);
    setKelompokVersion((v) => v + 1);
    const slotName = sessionSlots.find((s) => s.id === sessionId)?.name || 'Kelompok';
    if (nextActive && onSuccessModal) {
      onSuccessModal('Data Kelompok Berhasil Diaktifkan');
    } else {
      onToast(`${slotName} ${nextActive ? 'diaktifkan' : 'dinonaktifkan'}.`);
    }
  };

  const handleRemoveAllocation = (id: string) => {
    schoolAdminStore.deleteParticipantAllocation(id);
    setAllocations(schoolAdminStore.getParticipantAllocations(schoolId));
  };

  const handleClearExamAllocations = () => {
    if (!effectiveExamId) return;
    schoolAdminStore.clearParticipantAllocationsForExam(schoolId, effectiveExamId);
    setAllocations(schoolAdminStore.getParticipantAllocations(schoolId));
    onToast('Alokasi kelompok tes pada paket ujian ini telah dikosongkan.');
  };

  const allocatedIds = new Set(examAllocations.map((a) => a.student_id));
  const unassignedStudents = students.filter(
    (st) =>
      st.is_active !== false &&
      !allocatedIds.has(st.id) &&
      (selectedClassId === 'all' || st.class_id === selectedClassId)
  );

  return (
    <div className="space-y-5">
      {/* 1. Kelompok Tes Control Card */}
      <div className="bg-white rounded-md border border-slate-200/90 shadow-xs p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h1 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#0095ff]" />
              <span>Kelompok Tes &amp; Assign Peserta</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Atur pembagian kelompok sesi dan ruang ujian serta aktifkan peserta agar dapat login ke halaman tes.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAssignAll}
            disabled={!selectedExam || students.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0095ff] hover:bg-[#0080e0] text-white rounded-md text-xs font-semibold shadow-xs transition whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Assign All Peserta</span>
          </button>
        </div>

        {/* Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Paket Ujian</label>
            <select
              value={effectiveExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-semibold text-slate-800"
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
            <label className="block font-bold text-slate-700 mb-1">Kelompok / Sesi</label>
            <select
              value={selectedSessionId}
              onChange={(e) => setSelectedSessionId(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-semibold text-slate-800"
            >
              {sessionSlots.map((slot) => (
                <option key={slot.id} value={slot.id}>
                  {slot.name} ({slot.start_time} - {slot.end_time})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Ruang Ujian</label>
            <select
              value={selectedRoomId}
              onChange={(e) => setSelectedRoomId(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-800"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} - {r.name} (Kapasitas {r.capacity})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Filter Kelas</label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-800"
            >
              <option value="all">Semua Kelas</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Summary per Kelompok / Sesi */}
        <div className="pt-1">
          <h2 className="text-xs font-bold text-slate-800 mb-2.5">
            Ringkasan Status Kelompok Tes
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#e9ecef] text-slate-700 font-bold text-[12px]">
                  <th className="py-3 px-3 rounded-l-md">Kelompok / Sesi</th>
                  <th className="py-3 px-3">Jadwal Waktu</th>
                  <th className="py-3 px-3">Peserta Terdaftar di Sesi</th>
                  <th className="py-3 px-3">Status Aktivasi</th>
                  <th className="py-3 px-3 rounded-r-md text-right">Pengaturan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sessionSlots.map((slot) => {
                  const countInSlot = examAllocations.filter(
                    (a) => a.session_id === slot.id
                  ).length;
                  const isActive = effectiveExamId
                    ? proctorStore.isKelompokActive(schoolId, effectiveExamId, slot.id)
                    : slot.is_active;

                  return (
                    <tr key={slot.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-bold text-slate-900">{slot.name}</td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600">
                        {slot.start_time} - {slot.end_time} WIB
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-900 tabular-nums">
                        {countInSlot} Siswa
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {isActive ? 'Aktif & Assigned' : 'Non-Aktif'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleKelompokActive(slot.id, !isActive)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold border transition whitespace-nowrap ${
                            isActive
                              ? 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-300'
                              : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200'
                          }`}
                        >
                          <Power className="w-3 h-3" />
                          <span>{isActive ? 'Nonaktifkan' : 'Aktifkan'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 2. Split Panel: Belum Masuk Kelompok & Daftar Peserta Ter-Assign */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Unassigned Students */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-600" />
                <span>Peserta Belum Masuk Kelompok ({unassignedStudents.length})</span>
              </h2>
              <p className="text-[11px] text-slate-500">
                Centang siswa untuk dimasukkan ke ruang &amp; sesi terpilih.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAssignSelected}
              disabled={selectedStudentIds.length === 0}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              Assign Terpilih ({selectedStudentIds.length})
            </button>
          </div>

          <div className="max-h-80 overflow-y-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0">
                <tr className="bg-[#e9ecef] text-slate-700 font-bold text-[12px]">
                  <th className="py-2.5 px-3 rounded-l-md w-8">
                    <input
                      type="checkbox"
                      checked={
                        unassignedStudents.length > 0 &&
                        selectedStudentIds.length === unassignedStudents.length
                      }
                      onChange={() => {
                        if (selectedStudentIds.length === unassignedStudents.length) {
                          setSelectedStudentIds([]);
                        } else {
                          setSelectedStudentIds(unassignedStudents.map((s) => s.id));
                        }
                      }}
                    />
                  </th>
                  <th className="py-2.5 px-3">NISN</th>
                  <th className="py-2.5 px-3">Nama Siswa</th>
                  <th className="py-2.5 px-3 rounded-r-md">Kelas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {unassignedStudents.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-500">
                      Seluruh peserta aktif sudah dialokasikan ke kelompok tes.
                    </td>
                  </tr>
                ) : (
                  unassignedStudents.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50">
                      <td className="py-2 px-3">
                        <input
                          type="checkbox"
                          checked={selectedStudentIds.includes(st.id)}
                          onChange={() =>
                            setSelectedStudentIds((prev) =>
                              prev.includes(st.id)
                                ? prev.filter((x) => x !== st.id)
                                : [...prev, st.id]
                            )
                          }
                        />
                      </td>
                      <td className="py-2 px-3 font-mono tabular-nums text-slate-700">
                        {st.nisn}
                      </td>
                      <td className="py-2 px-3 font-semibold text-slate-900">{st.full_name}</td>
                      <td className="py-2 px-3 text-slate-600">{st.class_name || '-'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Allocated Students */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Daftar Alokasi Kelompok Tes ({examAllocations.length})
              </h2>
              <p className="text-[11px] text-slate-500">
                Peserta aktif beserta nomor kursi, ruang, dan sesi ujiannya.
              </p>
            </div>
            {examAllocations.length > 0 && (
              <button
                type="button"
                onClick={handleClearExamAllocations}
                className="px-2.5 py-1.5 border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0"
              >
                Kosongkan Semua
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0">
                <tr className="bg-[#e9ecef] text-slate-700 font-bold text-[12px]">
                  <th className="py-2.5 px-3 rounded-l-md">Kursi</th>
                  <th className="py-2.5 px-3">Peserta</th>
                  <th className="py-2.5 px-3">Ruang &amp; Sesi</th>
                  <th className="py-2.5 px-3 rounded-r-md text-right">Hapus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {examAllocations.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-500">
                      Belum ada peserta yang dialokasikan. Klik "Assign All Peserta" di atas.
                    </td>
                  </tr>
                ) : (
                  examAllocations.map((alloc) => (
                    <tr key={alloc.id} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono font-bold text-blue-700">
                        {alloc.seat_number}
                      </td>
                      <td className="py-2 px-3">
                        <div className="font-semibold text-slate-900">{alloc.student_name}</div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {alloc.student_nisn} · {alloc.class_name}
                        </div>
                      </td>
                      <td className="py-2 px-3">
                        <div className="text-slate-800 font-medium">{alloc.room_name}</div>
                        <div className="text-[11px] text-slate-500">{alloc.session_name}</div>
                      </td>
                      <td className="py-2 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemoveAllocation(alloc.id)}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded"
                          title="Keluarkan dari kelompok"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

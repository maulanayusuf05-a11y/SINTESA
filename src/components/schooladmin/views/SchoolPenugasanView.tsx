import React, { useEffect, useState } from 'react';
import { tenantStore } from '../../../lib/supabase';
import {
  schoolAdminStore,
  ProctorAssignment,
  ParticipantAllocation,
} from '../../../lib/schoolAdminStore';
import { SchoolDataPesertaView } from './SchoolDataPesertaView';
import { ClassRoom, Exam, Proctor, Student } from '../../../types/database';
import {
  UserCheck,
  Users,
  Plus,
  Trash2,
  Printer,
  CheckCircle,
  X,
  Wand2,
  DoorOpen,
  Clock,
  KeyRound,
  FileCheck2,
  Search,
} from 'lucide-react';

interface SchoolPenugasanViewProps {
  schoolId: string;
  subTab?: string;
}

const normalizeTab = (t?: string): 'penugasan_pengawas' | 'pembagian_peserta' => {
  if (t === 'penugasan_pengawas') return 'penugasan_pengawas';
  return 'pembagian_peserta';
};

export const SchoolPenugasanView: React.FC<SchoolPenugasanViewProps> = ({
  schoolId,
  subTab = 'penugasan_pengawas',
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'penugasan_pengawas' | 'pembagian_peserta'>(() =>
    normalizeTab(subTab)
  );

  useEffect(() => {
    setActiveSubTab(normalizeTab(subTab));
  }, [subTab]);

  const school = tenantStore.getSchoolById(schoolId) || tenantStore.getSchools()[0];
  const proctors: Proctor[] = tenantStore.getProctors(schoolId);
  const exams: Exam[] = tenantStore.getExams(schoolId);
  const students: Student[] = tenantStore.getStudents(schoolId);
  const classes: ClassRoom[] = tenantStore.getClasses(schoolId);
  const rooms = schoolAdminStore.getExamRooms(schoolId);
  const sessionSlots = schoolAdminStore.getSessionSlots(schoolId);

  const [assignments, setAssignments] = useState<ProctorAssignment[]>(() =>
    schoolAdminStore.getProctorAssignments(schoolId)
  );
  const [allocations, setAllocations] = useState<ParticipantAllocation[]>(() =>
    schoolAdminStore.getParticipantAllocations(schoolId)
  );

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  // ==================== PENUGASAN PENGAWAS STATE ====================
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignProctorId, setAssignProctorId] = useState(proctors[0]?.id || '');
  const [assignExamId, setAssignExamId] = useState(exams[0]?.id || '');
  const [assignRoomId, setAssignRoomId] = useState(rooms[0]?.id || '');
  const [assignSessionId, setAssignSessionId] = useState(sessionSlots[0]?.id || '');
  const [assignDate, setAssignDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [assignRole, setAssignRole] = useState<ProctorAssignment['role_in_room']>('Pengawas Ruang');
  const [assignSearch, setAssignSearch] = useState('');

  // ==================== PEMBAGIAN PESERTA STATE ====================
  const [pesertaSection, setPesertaSection] = useState<
    'alokasi' | 'peserta_ujian' | 'generate_nomor' | 'cetak_kartu' | 'rekap_dnt'
  >('alokasi');

  const [selectedExamId, setSelectedExamId] = useState(exams[0]?.id || '');
  const [selectedRoomId, setSelectedRoomId] = useState(rooms[0]?.id || '');
  const [selectedSessionId, setSelectedSessionId] = useState(sessionSlots[0]?.id || '');
  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [allocSearch, setAllocSearch] = useState('');

  const handleOpenAssignModal = () => {
    setAssignProctorId(proctors[0]?.id || '');
    setAssignExamId(exams[0]?.id || '');
    setAssignRoomId(rooms[0]?.id || '');
    setAssignSessionId(sessionSlots[0]?.id || '');
    setAssignDate(new Date().toISOString().slice(0, 10));
    setAssignRole('Pengawas Ruang');
    setShowAssignModal(true);
  };

  const handleSaveAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    const proctor = proctors.find((p) => p.id === assignProctorId);
    const exam = exams.find((ex) => ex.id === assignExamId);
    const room = rooms.find((r) => r.id === assignRoomId);
    const slot = sessionSlots.find((s) => s.id === assignSessionId);
    if (!proctor || !exam || !room || !slot) {
      showToast('Pastikan data pengawas, paket ujian, ruang, dan sesi tersedia.');
      return;
    }

    schoolAdminStore.saveProctorAssignment({
      school_id: schoolId,
      proctor_id: proctor.id,
      proctor_name: proctor.full_name,
      exam_id: exam.id,
      exam_title: exam.title,
      room_id: room.id,
      room_name: `${room.code} - ${room.name}`,
      session_id: slot.id,
      session_name: `${slot.name} (${slot.start_time}-${slot.end_time})`,
      exam_date: assignDate,
      role_in_room: assignRole,
    });
    setAssignments(schoolAdminStore.getProctorAssignments(schoolId));
    setShowAssignModal(false);
    showToast(`Penugasan ${proctor.full_name} di ${room.name} berhasil disimpan.`);
  };

  const handleDeleteAssignment = (id: string) => {
    schoolAdminStore.deleteProctorAssignment(id);
    setAssignments(schoolAdminStore.getProctorAssignments(schoolId));
    showToast('Penugasan pengawas dihapus.');
  };

  // Alokasi Peserta Handlers
  const examAllocations = allocations.filter((a) => !selectedExamId || a.exam_id === selectedExamId);

  const handleAutoAllocateClass = () => {
    const exam = exams.find((ex) => ex.id === selectedExamId);
    const room = rooms.find((r) => r.id === selectedRoomId);
    const slot = sessionSlots.find((s) => s.id === selectedSessionId);
    if (!exam || !room || !slot) {
      showToast('Pilih paket ujian, ruang, dan sesi terlebih dahulu.');
      return;
    }

    const targetStudents = students.filter(
      (st) => selectedClassId === 'all' || st.class_id === selectedClassId
    );
    if (targetStudents.length === 0) {
      showToast('Tidak ada siswa pada kelas terpilih.');
      return;
    }

    const activeRooms = rooms.filter((r) => r.is_active);
    const fallbackRooms = activeRooms.length > 0 ? activeRooms : [room];
    const startRoomIdx = Math.max(0, fallbackRooms.findIndex((r) => r.id === room.id));
    const orderedRooms = [
      ...fallbackRooms.slice(startRoomIdx),
      ...fallbackRooms.slice(0, startRoomIdx),
    ];

    const payload: Omit<ParticipantAllocation, 'id' | 'created_at'>[] = [];
    let roomIdx = 0;
    let seatInRoom = 1;

    targetStudents.forEach((st) => {
      const currentRoom = orderedRooms[roomIdx] || room;
      const seatNumber = `${currentRoom.code}-${String(seatInRoom).padStart(3, '0')}`;
      payload.push({
        school_id: schoolId,
        student_id: st.id,
        student_name: st.full_name,
        student_nisn: st.nisn,
        class_name: st.class_name || '-',
        exam_id: exam.id,
        exam_title: exam.title,
        room_id: currentRoom.id,
        room_name: `${currentRoom.code} - ${currentRoom.name}`,
        session_id: slot.id,
        session_name: `${slot.name} (${slot.start_time}-${slot.end_time})`,
        seat_number: seatNumber,
      });

      seatInRoom += 1;
      if (seatInRoom > currentRoom.capacity && roomIdx + 1 < orderedRooms.length) {
        roomIdx += 1;
        seatInRoom = 1;
      }
    });

    const next = schoolAdminStore.saveParticipantAllocationsBatch(schoolId, exam.id, payload);
    setAllocations(next);
    showToast(`${payload.length} peserta berhasil dibagi ke ruang & ${slot.name}.`);
  };

  const handleAllocateSelectedStudents = () => {
    const exam = exams.find((ex) => ex.id === selectedExamId);
    const room = rooms.find((r) => r.id === selectedRoomId);
    const slot = sessionSlots.find((s) => s.id === selectedSessionId);
    if (!exam || !room || !slot || selectedStudentIds.length === 0) {
      showToast('Pilih ujian, ruang, sesi, dan minimal 1 siswa.');
      return;
    }

    const existingInRoomCount = examAllocations.filter(
      (a) => a.room_id === room.id && a.session_id === slot.id
    ).length;

    const chosenStudents = students.filter((st) => selectedStudentIds.includes(st.id));
    const payload = chosenStudents.map((st, idx) => ({
      school_id: schoolId,
      student_id: st.id,
      student_name: st.full_name,
      student_nisn: st.nisn,
      class_name: st.class_name || '-',
      exam_id: exam.id,
      exam_title: exam.title,
      room_id: room.id,
      room_name: `${room.code} - ${room.name}`,
      session_id: slot.id,
      session_name: `${slot.name} (${slot.start_time}-${slot.end_time})`,
      seat_number: `${room.code}-${String(existingInRoomCount + idx + 1).padStart(3, '0')}`,
    }));

    const next = schoolAdminStore.saveParticipantAllocationsBatch(schoolId, exam.id, payload);
    setAllocations(next);
    setSelectedStudentIds([]);
    showToast(`${payload.length} siswa terpilih dialokasikan ke ${room.name} (${slot.name}).`);
  };

  const handleRemoveAllocation = (id: string) => {
    schoolAdminStore.deleteParticipantAllocation(id);
    setAllocations(schoolAdminStore.getParticipantAllocations(schoolId));
  };

  const handleClearExamAllocations = () => {
    if (!selectedExamId) return;
    schoolAdminStore.clearParticipantAllocationsForExam(schoolId, selectedExamId);
    setAllocations(schoolAdminStore.getParticipantAllocations(schoolId));
    showToast('Alokasi peserta pada ujian terpilih telah dikosongkan.');
  };

  const toggleStudentSelection = (id: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const filteredAssignments = assignments.filter((a) => {
    const q = assignSearch.toLowerCase();
    return (
      a.proctor_name.toLowerCase().includes(q) ||
      a.exam_title.toLowerCase().includes(q) ||
      a.room_name.toLowerCase().includes(q)
    );
  });

  const filteredAllocations = examAllocations.filter((a) => {
    const q = allocSearch.toLowerCase();
    return (
      a.student_name.toLowerCase().includes(q) ||
      a.student_nisn.includes(allocSearch) ||
      a.room_name.toLowerCase().includes(q) ||
      a.class_name.toLowerCase().includes(q)
    );
  });

  const candidateStudents = students.filter(
    (st) => selectedClassId === 'all' || st.class_id === selectedClassId
  );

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
            {activeSubTab === 'penugasan_pengawas' ? (
              <>
                <UserCheck className="w-5 h-5 text-blue-400" />
                <span>Penugasan Pengawas Ruang • {school?.name || 'Satuan Pendidikan'}</span>
              </>
            ) : (
              <>
                <Users className="w-5 h-5 text-blue-400" />
                <span>Pembagian Peserta Ujian • {school?.name || 'Satuan Pendidikan'}</span>
              </>
            )}
          </h1>
          <p className="text-xs text-blue-200 mt-1 max-w-2xl leading-relaxed">
            {activeSubTab === 'penugasan_pengawas'
              ? `Tetapkan jadwal tugas proktor utama, pengawas ruang, dan teknisi pada setiap sesi dan ruang ujian di ${school?.name}.`
              : `Bagikan peserta didik ke ruang dan sesi ujian, generate nomor peserta, cetak kartu login, serta rekap Daftar Nominasi Tetap (DNT).`}
          </p>
        </div>
      </div>

      {/* ==================== 1. PENUGASAN PENGAWAS ==================== */}
      {activeSubTab === 'penugasan_pengawas' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-blue-600" />
                Daftar Surat Tugas Pengawas ({filteredAssignments.length} Penugasan)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Pemetaan pengawas terhadap ruang, sesi, dan jadwal ujian sekolah
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak Jadwal Pengawas</span>
              </button>
              <button
                type="button"
                onClick={handleOpenAssignModal}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Penugasan</span>
              </button>
            </div>
          </div>

          {(proctors.length === 0 || exams.length === 0) && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
              {proctors.length === 0
                ? 'Belum ada data pengawas di menu Data Master → Data Pengawas. '
                : ''}
              {exams.length === 0
                ? 'Belum ada paket ujian di menu Manajemen Ujian → Data Ujian.'
                : ''}
            </div>
          )}

          <div className="relative text-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Cari nama pengawas, ruang, atau nama ujian..."
              value={assignSearch}
              onChange={(e) => setAssignSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white"
            />
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Tanggal</th>
                  <th className="py-2.5 px-3">Pengawas</th>
                  <th className="py-2.5 px-3">Peran Tugas</th>
                  <th className="py-2.5 px-3">Paket Ujian</th>
                  <th className="py-2.5 px-3">Ruang & Sesi</th>
                  <th className="py-2.5 px-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAssignments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      Belum ada penugasan pengawas ruang. Klik <strong>Tambah Penugasan</strong> untuk menugaskan pengawas.
                    </td>
                  </tr>
                ) : (
                  filteredAssignments.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 font-mono text-slate-700">{a.exam_date}</td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">{a.proctor_name}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                          {a.role_in_room}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{a.exam_title}</td>
                      <td className="py-2.5 px-3 text-slate-700">
                        <div className="font-semibold">{a.room_name}</div>
                        <div className="text-[11px] text-slate-500">{a.session_name}</div>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteAssignment(a.id)}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition"
                          title="Hapus Penugasan"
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
      )}

      {/* ==================== 2. PEMBAGIAN PESERTA UJIAN ==================== */}
      {activeSubTab === 'pembagian_peserta' && (
        <div className="space-y-4">
          {/* Pill Switcher menggabungkan Alokasi Ruang/Sesi + seluruh fitur Data Peserta lama */}
          <div className="bg-white rounded-xl border border-slate-200 p-1 flex flex-wrap gap-1 shadow-xs">
            <button
              type="button"
              onClick={() => setPesertaSection('alokasi')}
              className={`flex-1 min-w-[140px] px-3 py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                pesertaSection === 'alokasi'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <DoorOpen className="w-3.5 h-3.5" />
              <span>Alokasi Ruang & Sesi</span>
            </button>
            <button
              type="button"
              onClick={() => setPesertaSection('peserta_ujian')}
              className={`flex-1 min-w-[140px] px-3 py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                pesertaSection === 'peserta_ujian'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Peserta Ujian</span>
            </button>
            <button
              type="button"
              onClick={() => setPesertaSection('generate_nomor')}
              className={`flex-1 min-w-[140px] px-3 py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                pesertaSection === 'generate_nomor'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Generate Nomor Peserta</span>
            </button>
            <button
              type="button"
              onClick={() => setPesertaSection('cetak_kartu')}
              className={`flex-1 min-w-[140px] px-3 py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                pesertaSection === 'cetak_kartu'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Kartu Login</span>
            </button>
            <button
              type="button"
              onClick={() => setPesertaSection('rekap_dnt')}
              className={`flex-1 min-w-[140px] px-3 py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                pesertaSection === 'rekap_dnt'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>Rekap DNT</span>
            </button>
          </div>

          {pesertaSection === 'alokasi' ? (
            <div className="space-y-5">
              {/* Panel Kontrol Alokasi */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
                <div className="pb-3 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                      <Wand2 className="w-4 h-4 text-blue-600" />
                      Pembagian Peserta ke Ruang & Sesi Ujian
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Pilih ujian, ruang, dan sesi lalu distribusikan siswa secara otomatis atau per siswa
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Paket Ujian</label>
                    <select
                      value={selectedExamId}
                      onChange={(e) => setSelectedExamId(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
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
                    <label className="block text-slate-700 font-semibold mb-1">Ruang Awal / Target</label>
                    <select
                      value={selectedRoomId}
                      onChange={(e) => setSelectedRoomId(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                    >
                      {rooms.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.code} - {r.name} (Kap. {r.capacity})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Sesi Ujian</label>
                    <select
                      value={selectedSessionId}
                      onChange={(e) => setSelectedSessionId(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                    >
                      {sessionSlots.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.start_time}-{s.end_time})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Filter Rombel / Kelas</label>
                    <select
                      value={selectedClassId}
                      onChange={(e) => setSelectedClassId(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                    >
                      <option value="all">Semua Kelas ({students.length} Siswa)</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({students.filter((st) => st.class_id === c.id).length} Siswa)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleAutoAllocateClass}
                      disabled={exams.length === 0 || candidateStudents.length === 0}
                      className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>Bagi Otomatis ({candidateStudents.length} Siswa)</span>
                    </button>
                    {selectedStudentIds.length > 0 && (
                      <button
                        type="button"
                        onClick={handleAllocateSelectedStudents}
                        className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Masukkan {selectedStudentIds.length} Siswa Terpilih</span>
                      </button>
                    )}
                  </div>

                  {examAllocations.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearExamAllocations}
                      className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-semibold"
                    >
                      Reset Alokasi Ujian Ini
                    </button>
                  )}
                </div>

                {/* Daftar siswa kandidat untuk pemilihan manual */}
                {candidateStudents.length > 0 && (
                  <div className="pt-2">
                    <div className="text-[11px] font-bold text-slate-600 mb-1.5">
                      Pilih Siswa Secara Manual (Opsional):
                    </div>
                    <div className="max-h-36 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5 p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs">
                      {candidateStudents.map((st) => (
                        <label key={st.id} className="flex items-center gap-2 cursor-pointer p-1 hover:bg-white rounded">
                          <input
                            type="checkbox"
                            checked={selectedStudentIds.includes(st.id)}
                            onChange={() => toggleStudentSelection(st.id)}
                            className="rounded border-slate-300 text-blue-600"
                          />
                          <span className="truncate font-medium text-slate-800">{st.full_name}</span>
                          <span className="text-[10px] font-mono text-slate-400 ml-auto">{st.class_name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Tabel Hasil Pembagian Peserta */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800">
                      Daftar Peserta Teralokasi ({filteredAllocations.length} Peserta)
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Nomor kursi, ruang ujian, dan sesi pengerjaan per siswa
                    </p>
                  </div>
                  <div className="relative text-xs w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="Cari nama / NISN / ruang..."
                      value={allocSearch}
                      onChange={(e) => setAllocSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3">No. Kursi</th>
                        <th className="py-2.5 px-3">NISN</th>
                        <th className="py-2.5 px-3">Nama Peserta</th>
                        <th className="py-2.5 px-3">Rombel</th>
                        <th className="py-2.5 px-3">Ruang Ujian</th>
                        <th className="py-2.5 px-3">Sesi</th>
                        <th className="py-2.5 px-3 text-center">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredAllocations.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-400">
                            Belum ada peserta yang dialokasikan pada paket ujian ini.
                          </td>
                        </tr>
                      ) : (
                        filteredAllocations.map((a) => (
                          <tr key={a.id} className="hover:bg-slate-50/80">
                            <td className="py-2.5 px-3 font-mono font-bold text-blue-700">{a.seat_number}</td>
                            <td className="py-2.5 px-3 font-mono text-slate-600">{a.student_nisn}</td>
                            <td className="py-2.5 px-3 font-semibold text-slate-900">{a.student_name}</td>
                            <td className="py-2.5 px-3 text-slate-600">{a.class_name}</td>
                            <td className="py-2.5 px-3 text-slate-700 font-medium">{a.room_name}</td>
                            <td className="py-2.5 px-3 text-slate-600">{a.session_name}</td>
                            <td className="py-2.5 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveAllocation(a.id)}
                                className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                                title="Hapus dari alokasi"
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
          ) : (
            <SchoolDataPesertaView schoolId={schoolId} subTab={pesertaSection} />
          )}
        </div>
      )}

      {/* MODAL TAMBAH PENUGASAN PENGAWAS */}
      {showAssignModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-blue-600" />
                Penugasan Pengawas Ruang
              </h3>
              <button type="button" onClick={() => setShowAssignModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveAssignment} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Pengawas / Proktor *</label>
                <select
                  value={assignProctorId}
                  onChange={(e) => setAssignProctorId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  required
                >
                  {proctors.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name} {p.nip ? `(${p.nip})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Paket Ujian *</label>
                <select
                  value={assignExamId}
                  onChange={(e) => setAssignExamId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  required
                >
                  {exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Ruang Ujian *</label>
                  <select
                    value={assignRoomId}
                    onChange={(e) => setAssignRoomId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                    required
                  >
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.code} - {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Sesi Waktu *</label>
                  <select
                    value={assignSessionId}
                    onChange={(e) => setAssignSessionId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                    required
                  >
                    {sessionSlots.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.start_time}-{s.end_time})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Tanggal Tugas *</label>
                  <input
                    type="date"
                    value={assignDate}
                    onChange={(e) => setAssignDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Peran di Ruang *</label>
                  <select
                    value={assignRole}
                    onChange={(e) => setAssignRole(e.target.value as ProctorAssignment['role_in_room'])}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  >
                    <option value="Pengawas Ruang">Pengawas Ruang</option>
                    <option value="Proktor Utama">Proktor Utama</option>
                    <option value="Teknisi">Teknisi</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  className="px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={proctors.length === 0 || exams.length === 0}
                  className="px-4 py-1.5 bg-blue-600 disabled:bg-slate-300 text-white rounded-lg font-bold shadow-xs"
                >
                  Simpan Penugasan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

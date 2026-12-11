import React, { useEffect, useState } from 'react';
import { tenantStore } from '../../../lib/supabase';
import { tkaStore } from '../../../lib/tkaStore';
import {
  schoolAdminStore,
  SchoolExamSchedule,
  SchoolExamSessionSlot,
  SchoolExamRoom,
} from '../../../lib/schoolAdminStore';
import { ClassRoom, Exam } from '../../../types/database';
import {
  Calendar,
  Clock,
  DoorOpen,
  Plus,
  Pencil,
  Trash2,
  CheckCircle,
  X,
  Monitor,
  Server,
  Cpu,
  Wifi,
  AlertTriangle,
  CalendarClock,
} from 'lucide-react';

interface SchoolManajemenUjianViewProps {
  schoolId: string;
  subTab?: string;
}

const normalizeTab = (t?: string): 'jadwal_ujian' | 'sesi_ruang' => {
  if (t === 'sesi_ruang') return 'sesi_ruang';
  return 'jadwal_ujian';
};

export const SchoolManajemenUjianView: React.FC<SchoolManajemenUjianViewProps> = ({
  schoolId,
  subTab = 'jadwal_ujian',
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'jadwal_ujian' | 'sesi_ruang'>(() =>
    normalizeTab(subTab)
  );

  useEffect(() => {
    setActiveSubTab(normalizeTab(subTab));
  }, [subTab]);

  const school = tenantStore.getSchoolById(schoolId) || tenantStore.getSchools()[0];
  const exams: Exam[] = tenantStore.getExams(schoolId);
  const classes: ClassRoom[] = tenantStore.getClasses(schoolId);
  const centerPeriods = tkaStore.getExamPeriods();
  const centerCalendar = tkaStore.getAcademicCalendarEvents();

  const [schedules, setSchedules] = useState<SchoolExamSchedule[]>(() =>
    schoolAdminStore.getExamSchedules(schoolId)
  );
  const [sessions, setSessions] = useState<SchoolExamSessionSlot[]>(() =>
    schoolAdminStore.getSessionSlots(schoolId)
  );
  const [rooms, setRooms] = useState<SchoolExamRoom[]>(() =>
    schoolAdminStore.getExamRooms(schoolId)
  );

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  // ==================== SCHEDULE MODAL STATE ====================
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<SchoolExamSchedule | null>(null);
  const [schedExamId, setSchedExamId] = useState(exams[0]?.id || '');
  const [schedDuration, setSchedDuration] = useState<number>(exams[0]?.duration_minutes || 60);
  const [schedDate, setSchedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [schedStartTime, setSchedStartTime] = useState('07:30');
  const [schedEndTime, setSchedEndTime] = useState('09:30');
  const [schedClassIds, setSchedClassIds] = useState<string[]>([]);
  const [schedNotes, setSchedNotes] = useState('');
  const [schedActive, setSchedActive] = useState(true);
  const [scheduleToDelete, setScheduleToDelete] = useState<SchoolExamSchedule | null>(null);

  // ==================== SESSION SLOT MODAL STATE ====================
  const [showSessionModal, setShowSessionModal] = useState(false);
  const [editingSession, setEditingSession] = useState<SchoolExamSessionSlot | null>(null);
  const [slotName, setSlotName] = useState('');
  const [slotStart, setSlotStart] = useState('07:30');
  const [slotEnd, setSlotEnd] = useState('09:30');
  const [slotNotes, setSlotNotes] = useState('');
  const [slotActive, setSlotActive] = useState(true);

  // ==================== ROOM MODAL STATE ====================
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState<SchoolExamRoom | null>(null);
  const [roomCode, setRoomCode] = useState('');
  const [roomName, setRoomName] = useState('');
  const [roomCapacity, setRoomCapacity] = useState(30);
  const [roomComputers, setRoomComputers] = useState(30);
  const [roomLocation, setRoomLocation] = useState('');
  const [roomActive, setRoomActive] = useState(true);

  // Schedule Handlers
  const openAddSchedule = () => {
    setEditingSchedule(null);
    const defaultEx = exams[0];
    setSchedExamId(defaultEx?.id || '');
    setSchedDuration(defaultEx?.duration_minutes || 60);
    setSchedDate(new Date().toISOString().slice(0, 10));
    setSchedStartTime('07:30');
    setSchedEndTime('09:30');
    setSchedClassIds([]);
    setSchedNotes('');
    setSchedActive(true);
    setShowScheduleModal(true);
  };

  const openEditSchedule = (item: SchoolExamSchedule) => {
    setEditingSchedule(item);
    const matchedEx = exams.find((ex) => ex.id === item.exam_id);
    setSchedExamId(item.exam_id);
    setSchedDuration(matchedEx?.duration_minutes || 60);
    setSchedDate(item.exam_date);
    setSchedStartTime(item.start_time);
    setSchedEndTime(item.end_time);
    setSchedClassIds(item.class_ids || []);
    setSchedNotes(item.notes || '');
    setSchedActive(item.is_active);
    setShowScheduleModal(true);
  };

  const handleToggleSchedClass = (cid: string) => {
    setSchedClassIds((prev) =>
      prev.includes(cid) ? prev.filter((id) => id !== cid) : [...prev, cid]
    );
  };

  const handleSaveSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    const chosenExam = exams.find((ex) => ex.id === schedExamId);
    if (!chosenExam) {
      showToast('Pilih paket ujian terlebih dahulu (buat di menu Data Ujian).');
      return;
    }

    const customDuration = Math.max(5, Number(schedDuration) || chosenExam.duration_minutes || 60);
    if (chosenExam.duration_minutes !== customDuration) {
      tenantStore.saveExam({
        ...chosenExam,
        duration_minutes: customDuration,
      });
    }

    schoolAdminStore.saveExamSchedule({
      id: editingSchedule?.id,
      school_id: schoolId,
      exam_id: chosenExam.id,
      exam_title: chosenExam.title,
      subject_name: chosenExam.subject_name,
      grade_level: chosenExam.grade_level,
      exam_date: schedDate,
      start_time: schedStartTime,
      end_time: schedEndTime,
      class_ids: schedClassIds,
      notes: schedNotes.trim() || undefined,
      is_active: schedActive,
    });
    setSchedules(schoolAdminStore.getExamSchedules(schoolId));
    setShowScheduleModal(false);
    showToast(
      editingSchedule
        ? `Jadwal & durasi (${customDuration} menit) diperbarui.`
        : `Jadwal ujian baru (${customDuration} menit) berhasil disimpan.`
    );
  };

  const handleConfirmDeleteSchedule = () => {
    if (!scheduleToDelete) return;
    schoolAdminStore.deleteExamSchedule(scheduleToDelete.id);
    setSchedules(schoolAdminStore.getExamSchedules(schoolId));
    setScheduleToDelete(null);
    showToast('Jadwal ujian telah dihapus.');
  };

  // Session Handlers
  const openAddSession = () => {
    setEditingSession(null);
    setSlotName(`Sesi ${sessions.length + 1}`);
    setSlotStart('07:30');
    setSlotEnd('09:30');
    setSlotNotes('');
    setSlotActive(true);
    setShowSessionModal(true);
  };

  const openEditSession = (slot: SchoolExamSessionSlot) => {
    setEditingSession(slot);
    setSlotName(slot.name);
    setSlotStart(slot.start_time);
    setSlotEnd(slot.end_time);
    setSlotNotes(slot.notes || '');
    setSlotActive(slot.is_active);
    setShowSessionModal(true);
  };

  const handleSaveSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!slotName.trim()) return;
    schoolAdminStore.saveSessionSlot({
      id: editingSession?.id,
      school_id: schoolId,
      name: slotName.trim(),
      start_time: slotStart,
      end_time: slotEnd,
      notes: slotNotes.trim() || undefined,
      is_active: slotActive,
    });
    setSessions(schoolAdminStore.getSessionSlots(schoolId));
    setShowSessionModal(false);
    showToast('Data sesi waktu ujian berhasil disimpan.');
  };

  const handleDeleteSession = (id: string) => {
    schoolAdminStore.deleteSessionSlot(id);
    setSessions(schoolAdminStore.getSessionSlots(schoolId));
    showToast('Sesi ujian dihapus.');
  };

  // Room Handlers
  const openAddRoom = () => {
    setEditingRoom(null);
    setRoomCode(`R-${String(rooms.length + 1).padStart(2, '0')}`);
    setRoomName(`Ruang Ujian ${rooms.length + 1}`);
    setRoomCapacity(30);
    setRoomComputers(30);
    setRoomLocation('');
    setRoomActive(true);
    setShowRoomModal(true);
  };

  const openEditRoom = (r: SchoolExamRoom) => {
    setEditingRoom(r);
    setRoomCode(r.code);
    setRoomName(r.name);
    setRoomCapacity(r.capacity);
    setRoomComputers(r.computer_count);
    setRoomLocation(r.location || '');
    setRoomActive(r.is_active);
    setShowRoomModal(true);
  };

  const handleSaveRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomName.trim() || !roomCode.trim()) return;
    schoolAdminStore.saveExamRoom({
      id: editingRoom?.id,
      school_id: schoolId,
      code: roomCode.trim(),
      name: roomName.trim(),
      capacity: Math.max(1, Number(roomCapacity) || 20),
      computer_count: Math.max(0, Number(roomComputers) || 0),
      location: roomLocation.trim() || undefined,
      is_active: roomActive,
    });
    setRooms(schoolAdminStore.getExamRooms(schoolId));
    setShowRoomModal(false);
    showToast('Data ruang ujian berhasil disimpan.');
  };

  const handleDeleteRoom = (id: string) => {
    schoolAdminStore.deleteExamRoom(id);
    setRooms(schoolAdminStore.getExamRooms(schoolId));
    showToast('Ruang ujian dihapus.');
  };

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
            {activeSubTab === 'jadwal_ujian' ? (
              <>
                <Calendar className="w-5 h-5 text-blue-400" />
                <span>Jadwal Ujian Sekolah • {school?.name || 'Satuan Pendidikan'}</span>
              </>
            ) : (
              <>
                <DoorOpen className="w-5 h-5 text-blue-400" />
                <span>Sesi dan Ruang Ujian • {school?.name || 'Satuan Pendidikan'}</span>
              </>
            )}
          </h1>
          <p className="text-xs text-blue-200 mt-1 max-w-2xl leading-relaxed">
            {activeSubTab === 'jadwal_ujian'
              ? `Atur tanggal, jam pelaksanaan, dan rombel kelas peserta untuk setiap paket ujian di ${school?.name || 'sekolah Anda'}.`
              : `Kelola pembagian gelombang sesi waktu ujian, kapasitas ruang/lab komputer, dan kesiapan perangkat tes.`}
          </p>
        </div>
      </div>

      {/* ==================== 1. JADWAL UJIAN ==================== */}
      {activeSubTab === 'jadwal_ujian' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Total Jadwal Ujian</div>
              <div className="text-xl font-black text-slate-900 mt-0.5">{schedules.length} Jadwal</div>
              <div className="text-[10px] text-slate-500 mt-0.5">Terdaftar di {school?.name}</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-emerald-600 uppercase">Jadwal Aktif</div>
              <div className="text-xl font-black text-emerald-700 mt-0.5">
                {schedules.filter((s) => s.is_active).length} Jadwal
              </div>
              <div className="text-[10px] text-emerald-600 mt-0.5">Siap diikuti peserta</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold text-blue-600 uppercase">Paket Ujian Tersedia</div>
              <div className="text-xl font-black text-blue-700 mt-0.5">{exams.length} Paket</div>
              <div className="text-[10px] text-blue-600 mt-0.5">Dapat dijadwalkan</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-blue-600" />
                  Agenda Jadwal Ujian Sekolah
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Penjadwalan pelaksanaan ujian per paket soal dan rombongan belajar
                </p>
              </div>
              <button
                type="button"
                onClick={openAddSchedule}
                disabled={exams.length === 0}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Jadwal Ujian</span>
              </button>
            </div>

            {exams.length === 0 && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                Belum ada paket ujian di menu <strong>Manajemen Ujian → Data Ujian</strong>. Buat paket ujian terlebih dahulu agar dapat dijadwalkan.
              </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Tanggal</th>
                    <th className="py-2.5 px-3">Waktu</th>
                    <th className="py-2.5 px-3">Paket Ujian</th>
                    <th className="py-2.5 px-3">Rombel / Kelas</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {schedules.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400">
                        Belum ada jadwal ujian yang dibuat untuk {school?.name}.
                      </td>
                    </tr>
                  ) : (
                    schedules.map((item) => {
                      const matchedExam = exams.find((ex) => ex.id === item.exam_id);
                      const centralRule = tkaStore.getExamRuleByExamId(item.exam_id);
                      const classNames =
                        item.class_ids.length === 0
                          ? `Semua Kelas ${item.grade_level}`
                          : item.class_ids
                              .map((cid) => classes.find((c) => c.id === cid)?.name || cid)
                              .join(', ');
                      return (
                        <tr key={item.id} className="hover:bg-slate-50/80">
                          <td className="py-2.5 px-3 font-mono font-semibold text-slate-800">
                            {new Date(item.exam_date + 'T00:00:00').toLocaleDateString('id-ID', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-700">
                            <div>{item.start_time} - {item.end_time} WIB</div>
                            <div className="text-[10px] text-blue-600 font-semibold">
                              Durasi: {matchedExam?.duration_minutes || 60} Menit
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-slate-900">{item.exam_title}</span>
                              {centralRule && (
                                <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                                  Paket Pusat
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {item.subject_name || 'Umum'} • Kelas {item.grade_level}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 max-w-xs">{classNames}</td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                item.is_active
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-slate-100 text-slate-600 border border-slate-200'
                              }`}
                            >
                              {item.is_active ? 'Aktif' : 'Draft'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditSchedule(item)}
                                className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition"
                                title="Edit Jadwal"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setScheduleToDelete(item)}
                                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition"
                                title="Hapus Jadwal"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Referensi Kalender Pusat */}
          {(centerPeriods.length > 0 || centerCalendar.length > 0) && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-3">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-indigo-600" />
                Referensi Periode & Kalender Ujian Pusat
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {centerPeriods.map((p) => (
                  <div key={p.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                    <div className="font-bold text-slate-900">{p.name}</div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      {p.academic_year} ({p.semester}) • {p.start_date} s/d {p.end_date}
                    </div>
                  </div>
                ))}
                {centerCalendar.map((ev) => (
                  <div key={ev.id} className="p-3 bg-blue-50/50 border border-blue-200 rounded-xl">
                    <div className="font-bold text-blue-900">{ev.title}</div>
                    <div className="text-[11px] text-blue-700 mt-0.5">
                      {ev.category} • {ev.start_date} s/d {ev.end_date}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== 2. SESI DAN RUANG UJIAN ==================== */}
      {activeSubTab === 'sesi_ruang' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Panel Sesi Waktu */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-blue-600" />
                    Pengaturan Sesi Ujian ({sessions.length} Sesi)
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Slot waktu gelombang pelaksanaan ujian
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openAddSession}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Sesi</span>
                </button>
              </div>

              <div className="space-y-2.5 text-xs">
                {sessions.length === 0 ? (
                  <div className="py-8 text-center text-slate-400 border border-dashed border-slate-200 rounded-xl">
                    Belum ada sesi ujian.
                  </div>
                ) : (
                  sessions.map((s) => (
                    <div
                      key={s.id}
                      className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-bold text-slate-900 flex items-center gap-2">
                          <span>{s.name}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              s.is_active
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {s.is_active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </div>
                        <div className="text-[11px] text-blue-700 font-mono font-semibold mt-0.5">
                          {s.start_time} - {s.end_time} WIB
                        </div>
                        {s.notes && <div className="text-[11px] text-slate-500 mt-0.5">{s.notes}</div>}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditSession(s)}
                          className="p-1.5 text-blue-600 hover:bg-blue-100 rounded-lg transition"
                          title="Edit Sesi"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSession(s.id)}
                          className="p-1.5 text-rose-600 hover:bg-rose-100 rounded-lg transition"
                          title="Hapus Sesi"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Panel Ruang Ujian */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <DoorOpen className="w-4 h-4 text-indigo-600" />
                    Daftar Ruang Ujian ({rooms.length} Ruang)
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Ruangan fisik / lab komputer dan kapasitas peserta
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openAddRoom}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Ruang</span>
                </button>
              </div>

              <div className="space-y-2.5 text-xs">
                {rooms.length === 0 ? (
                  <div className="py-8 text-center text-slate-400 border border-dashed border-slate-200 rounded-xl">
                    Belum ada ruang ujian terdaftar.
                  </div>
                ) : (
                  rooms.map((r) => (
                    <div
                      key={r.id}
                      className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-bold text-slate-900 flex items-center gap-2">
                          <span className="font-mono text-[11px] px-1.5 py-0.5 bg-indigo-100 text-indigo-800 rounded">
                            {r.code}
                          </span>
                          <span>{r.name}</span>
                        </div>
                        <div className="text-[11px] text-slate-600 mt-1">
                          Kapasitas: <strong>{r.capacity} Kursi</strong> • Perangkat PC:{' '}
                          <strong>{r.computer_count} Unit</strong>
                          {r.location ? ` • ${r.location}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditRoom(r)}
                          className="p-1.5 text-blue-600 hover:bg-blue-100 rounded-lg transition"
                          title="Edit Ruang"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRoom(r.id)}
                          className="p-1.5 text-rose-600 hover:bg-rose-100 rounded-lg transition"
                          title="Hapus Ruang"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Kesiapan Sarpras Lab */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
            <div className="pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Monitor className="w-4 h-4 text-blue-600" />
                Ringkasan Kesiapan Sarpras Laboratorium ({school?.name})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Total kapasitas gabungan seluruh ruang aktif:{' '}
                <strong>{rooms.filter((r) => r.is_active).reduce((acc, r) => acc + r.capacity, 0)} kursi</strong>{' '}
                dengan{' '}
                <strong>{rooms.filter((r) => r.is_active).reduce((acc, r) => acc + r.computer_count, 0)} unit perangkat</strong>.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                  <Server className="w-4 h-4" />
                </div>
                <div className="font-bold text-slate-900 text-xs">Server Proktor & Sinkronisasi</div>
                <p className="text-[11px] text-slate-600">
                  Siap terhubung secara cloud maupun jaringan LAN lokal ruang ujian.
                </p>
              </div>
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
                  <Cpu className="w-4 h-4" />
                </div>
                <div className="font-bold text-slate-900 text-xs">Ketersediaan Klien Siswa</div>
                <p className="text-[11px] text-slate-600">
                  {rooms.reduce((acc, r) => acc + r.computer_count, 0)} perangkat siap digunakan di{' '}
                  {rooms.length} ruang ujian.
                </p>
              </div>
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <Wifi className="w-4 h-4" />
                </div>
                <div className="font-bold text-slate-900 text-xs">Konektivitas Jaringan</div>
                <p className="text-[11px] text-slate-600">
                  Status jaringan browser: {navigator.onLine ? 'Online / Terhubung' : 'Offline'}.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH/EDIT JADWAL */}
      {showScheduleModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingSchedule ? 'Edit Jadwal Ujian' : 'Tambah Jadwal Ujian Baru'}
              </h3>
              <button type="button" onClick={() => setShowScheduleModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveSchedule} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-slate-700 font-semibold mb-1">Paket Ujian *</label>
                  <select
                    value={schedExamId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSchedExamId(nextId);
                      const nextEx = exams.find((x) => x.id === nextId);
                      if (nextEx) setSchedDuration(nextEx.duration_minutes || 60);
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                    required
                  >
                    {exams.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.title} ({ex.subject_name || 'Umum'} • Kelas {ex.grade_level})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Durasi Sekolah (Menit) *</label>
                  <input
                    type="number"
                    min={5}
                    max={300}
                    required
                    value={schedDuration}
                    onChange={(e) => setSchedDuration(Math.max(5, Number(e.target.value) || 60))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Tanggal *</label>
                  <input
                    type="date"
                    value={schedDate}
                    onChange={(e) => setSchedDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Jam Mulai *</label>
                  <input
                    type="time"
                    value={schedStartTime}
                    onChange={(e) => setSchedStartTime(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Jam Selesai *</label>
                  <input
                    type="time"
                    value={schedEndTime}
                    onChange={(e) => setSchedEndTime(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Target Rombel / Kelas (kosongkan jika untuk semua kelas di tingkat terkait)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-xl max-h-36 overflow-y-auto">
                  {classes.length === 0 ? (
                    <span className="text-slate-400 col-span-3">Belum ada rombel kelas.</span>
                  ) : (
                    classes.map((c) => (
                      <label key={c.id} className="flex items-center gap-1.5 cursor-pointer text-slate-700">
                        <input
                          type="checkbox"
                          checked={schedClassIds.includes(c.id)}
                          onChange={() => handleToggleSchedClass(c.id)}
                          className="rounded border-slate-300 text-blue-600"
                        />
                        <span>{c.name}</span>
                      </label>
                    ))
                  )}
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Catatan (Opsional)</label>
                <input
                  type="text"
                  placeholder="Contoh: Peserta harap hadir 15 menit sebelum sesi"
                  value={schedNotes}
                  onChange={(e) => setSchedNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={schedActive}
                  onChange={(e) => setSchedActive(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600"
                />
                <span>Publikasikan / Aktifkan Jadwal</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowScheduleModal(false)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold shadow-xs"
                >
                  Simpan Jadwal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL HAPUS JADWAL */}
      {scheduleToDelete && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-3 text-rose-600">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="font-bold text-slate-900 text-sm">Hapus Jadwal Ujian?</h3>
            </div>
            <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
              Jadwal untuk <strong>{scheduleToDelete.exam_title}</strong> tanggal{' '}
              <strong>{scheduleToDelete.exam_date}</strong> akan dihapus.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setScheduleToDelete(null)}
                className="px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteSchedule}
                className="px-4 py-1.5 bg-rose-600 text-white rounded-lg text-xs font-bold"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL SESI */}
      {showSessionModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingSession ? 'Edit Sesi Ujian' : 'Tambah Sesi Ujian Baru'}
              </h3>
              <button type="button" onClick={() => setShowSessionModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveSession} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Nama Sesi *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Sesi 1 (Pagi)"
                  value={slotName}
                  onChange={(e) => setSlotName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Jam Mulai *</label>
                  <input
                    type="time"
                    required
                    value={slotStart}
                    onChange={(e) => setSlotStart(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Jam Selesai *</label>
                  <input
                    type="time"
                    required
                    value={slotEnd}
                    onChange={(e) => setSlotEnd(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Keterangan</label>
                <input
                  type="text"
                  value={slotNotes}
                  onChange={(e) => setSlotNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={slotActive}
                  onChange={(e) => setSlotActive(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600"
                />
                <span>Sesi Aktif</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSessionModal(false)}
                  className="px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg font-semibold"
                >
                  Batal
                </button>
                <button type="submit" className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                  Simpan Sesi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL RUANG */}
      {showRoomModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingRoom ? 'Edit Ruang Ujian' : 'Tambah Ruang Ujian Baru'}
              </h3>
              <button type="button" onClick={() => setShowRoomModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveRoom} className="space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Kode *</label>
                  <input
                    type="text"
                    required
                    placeholder="R-01"
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-slate-900"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-slate-700 font-semibold mb-1">Nama Ruang *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ruang Lab Komputer 1"
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Kapasitas Kursi *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={roomCapacity}
                    onChange={(e) => setRoomCapacity(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Jumlah PC / Klien</label>
                  <input
                    type="number"
                    min={0}
                    value={roomComputers}
                    onChange={(e) => setRoomComputers(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Lokasi / Gedung</label>
                <input
                  type="text"
                  placeholder="Contoh: Gedung A Lantai 1"
                  value={roomLocation}
                  onChange={(e) => setRoomLocation(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={roomActive}
                  onChange={(e) => setRoomActive(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600"
                />
                <span>Ruang Siap Digunakan</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRoomModal(false)}
                  className="px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg font-semibold"
                >
                  Batal
                </button>
                <button type="submit" className="px-4 py-1.5 bg-indigo-600 text-white rounded-lg font-bold">
                  Simpan Ruang
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { useAuth } from '../../../contexts/AuthContext';
import { tenantStore } from '../../../lib/supabase';
import { schoolAdminStore } from '../../../lib/schoolAdminStore';
import { Users, Search, FileSpreadsheet, Printer, X } from 'lucide-react';

interface ProctorDaftarPesertaViewProps {
  schoolId: string;
  onToast: (msg: string) => void;
}

export const ProctorDaftarPesertaView: React.FC<ProctorDaftarPesertaViewProps> = ({
  schoolId,
  onToast,
}) => {
  const { currentSchool } = useAuth();

  const students = tenantStore.getStudents(schoolId);
  const classes = tenantStore.getClasses(schoolId);
  const exams = tenantStore.getExams(schoolId);
  const rooms = schoolAdminStore.getExamRooms(schoolId);
  const sessionSlots = schoolAdminStore.getSessionSlots(schoolId);
  const allocations = schoolAdminStore.getParticipantAllocations(schoolId);

  const defaultExam =
    exams.find((e) => e.status === 'ongoing') ||
    exams.find((e) => e.status === 'scheduled') ||
    exams[0] ||
    null;

  const [selectedExamId, setSelectedExamId] = useState<string>(defaultExam?.id || 'all');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [roomFilter, setRoomFilter] = useState<string>('all');
  const [slotFilter, setSlotFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [showAttendanceModal, setShowAttendanceModal] = useState<boolean>(false);

  const enrichedRows = students.map((st) => {
    const alloc =
      allocations.find(
        (a) =>
          a.student_id === st.id &&
          (selectedExamId === 'all' || a.exam_id === selectedExamId)
      ) || allocations.find((a) => a.student_id === st.id);

    return {
      student: st,
      roomId: alloc?.room_id || '',
      roomName: alloc?.room_name || 'Belum Dialokasikan',
      sessionId: alloc?.session_id || '',
      sessionName: alloc?.session_name || 'Belum Dialokasikan',
      seatNumber: alloc?.seat_number || '-',
    };
  });

  const filteredRows = enrichedRows.filter((row) => {
    const q = searchTerm.toLowerCase().trim();
    const matchSearch =
      !q ||
      row.student.full_name.toLowerCase().includes(q) ||
      row.student.nisn.toLowerCase().includes(q) ||
      (row.student.nis || '').toLowerCase().includes(q);
    const matchClass = classFilter === 'all' || row.student.class_id === classFilter;
    const matchRoom = roomFilter === 'all' || row.roomId === roomFilter;
    const matchSlot = slotFilter === 'all' || row.sessionId === slotFilter;
    return matchSearch && matchClass && matchRoom && matchSlot;
  });

  const maleCount = filteredRows.filter((r) => r.student.gender === 'L').length;
  const femaleCount = filteredRows.filter((r) => r.student.gender === 'P').length;
  const allocatedCount = filteredRows.filter((r) => r.roomId !== '').length;

  const handleExportExcel = () => {
    if (filteredRows.length === 0) {
      onToast('Tidak ada data peserta untuk diekspor.');
      return;
    }

    const sheetData = filteredRows.map((row, idx) => ({
      No: idx + 1,
      'Username / NISN': row.student.nisn,
      NIS: row.student.nis || '-',
      'Nama Lengkap': row.student.full_name,
      'L/P': row.student.gender,
      Kelas: row.student.class_name || '-',
      Ruang: row.roomName,
      'Nomor Kursi': row.seatNumber,
      'Kelompok / Sesi': row.sessionName,
      Status: row.student.is_active !== false ? 'Aktif' : 'Non-Aktif',
    }));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(sheetData);
    XLSX.utils.book_append_sheet(wb, ws, 'Daftar Peserta');
    const safeName = (currentSchool?.npsn || 'sekolah').replace(/[^a-zA-Z0-9_-]/g, '');
    XLSX.writeFile(wb, `Daftar_Peserta_${safeName}.xlsx`);
    onToast(`Berhasil mengunduh Daftar Peserta (${filteredRows.length} siswa).`);
  };

  const handlePrintAttendance = () => {
    window.print();
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {/* ANBK Header Strip */}
        <div className="bg-[#1b365d] text-white px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-300" />
              <span>Daftar Peserta Tes (DNT & Daftar Hadir)</span>
            </h1>
            <p className="text-xs text-slate-200 mt-0.5">
              Daftar lengkap peserta terdaftar di {currentSchool?.name || 'sekolah'} beserta nomor peserta, ruang, dan kelompok sesi.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAttendanceModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/15 hover:bg-white/25 text-white rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Daftar Hadir</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Ekspor Excel</span>
            </button>
          </div>
        </div>

        {/* Summary & Filters */}
        <div className="p-4 border-b border-slate-200 bg-slate-50 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-white p-3 rounded-lg border border-slate-200 flex items-center justify-between">
              <span className="text-slate-600 font-medium">Jumlah Tampil</span>
              <span className="font-black text-slate-900 text-base tabular-nums">
                {filteredRows.length}
              </span>
            </div>
            <div className="bg-white p-3 rounded-lg border border-slate-200 flex items-center justify-between">
              <span className="text-slate-600 font-medium">Laki-laki (L)</span>
              <span className="font-black text-blue-700 text-base tabular-nums">{maleCount}</span>
            </div>
            <div className="bg-white p-3 rounded-lg border border-slate-200 flex items-center justify-between">
              <span className="text-slate-600 font-medium">Perempuan (P)</span>
              <span className="font-black text-rose-700 text-base tabular-nums">
                {femaleCount}
              </span>
            </div>
            <div className="bg-white p-3 rounded-lg border border-slate-200 flex items-center justify-between">
              <span className="text-slate-600 font-medium">Sudah Dapat Ruang</span>
              <span className="font-black text-emerald-700 text-base tabular-nums">
                {allocatedCount}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg font-semibold text-slate-800"
            >
              <option value="all">Semua Paket Ujian</option>
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title}
                </option>
              ))}
            </select>

            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-700"
            >
              <option value="all">Semua Kelas</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={roomFilter}
              onChange={(e) => setRoomFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-700"
            >
              <option value="all">Semua Ruang</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} - {r.name}
                </option>
              ))}
            </select>

            <select
              value={slotFilter}
              onChange={(e) => setSlotFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-700"
            >
              <option value="all">Semua Sesi</option>
              {sessionSlots.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Cari Nama / NISN / NIS..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
              />
            </div>
          </div>
        </div>

        {/* Participant Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-bold border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3 w-12">No</th>
                <th className="py-2.5 px-3">Username / NISN</th>
                <th className="py-2.5 px-3">NIS</th>
                <th className="py-2.5 px-3">Nama Peserta</th>
                <th className="py-2.5 px-3">L/P</th>
                <th className="py-2.5 px-3">Kelas</th>
                <th className="py-2.5 px-3">Ruang & Kursi</th>
                <th className="py-2.5 px-3">Kelompok / Sesi</th>
                <th className="py-2.5 px-3">Status Akun</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500">
                    Belum ada data peserta yang ditemukan.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, idx) => (
                  <tr key={row.student.id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-slate-900">
                      {row.student.nisn}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600">
                      {row.student.nis || '-'}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">
                      {row.student.full_name}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{row.student.gender}</td>
                    <td className="py-2.5 px-3 text-slate-700">{row.student.class_name || '-'}</td>
                    <td className="py-2.5 px-3 text-slate-700">
                      <div>{row.roomName}</div>
                      {row.seatNumber !== '-' && (
                        <div className="text-[11px] font-mono text-slate-500">
                          Kursi {row.seatNumber}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{row.sessionName}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`text-[11px] font-bold ${
                          row.student.is_active !== false ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {row.student.is_active !== false ? 'Aktif' : 'Non-Aktif'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Printable Daftar Hadir Modal */}
      {showAttendanceModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto print:bg-white print:p-0">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl max-w-4xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto print:shadow-none print:border-none print:max-h-none">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 print:hidden">
              <h2 className="text-sm font-bold text-slate-900">
                Pratinjau Cetak Daftar Hadir Peserta ANBK
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrintAttendance}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak Sekarang</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAttendanceModal(false)}
                  className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-4 text-xs text-slate-900">
              <div className="text-center border-b-2 border-slate-800 pb-3">
                <div className="text-sm font-black uppercase">
                  DAFTAR HADIR PESERTA ASESMEN / UJIAN DIGITAL
                </div>
                <div className="font-bold text-slate-800 mt-0.5">
                  {currentSchool?.name} (NPSN: {currentSchool?.npsn})
                </div>
                <div className="text-[11px] text-slate-600 mt-0.5">
                  {currentSchool?.address} · {currentSchool?.city_regency}
                </div>
              </div>

              <table className="w-full border-collapse border border-slate-400 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-400 py-2 px-2 text-center w-10">No</th>
                    <th className="border border-slate-400 py-2 px-2 text-left">NISN / Username</th>
                    <th className="border border-slate-400 py-2 px-2 text-left">Nama Peserta</th>
                    <th className="border border-slate-400 py-2 px-2 text-left">Kelas</th>
                    <th className="border border-slate-400 py-2 px-2 text-left">Ruang & Sesi</th>
                    <th className="border border-slate-400 py-2 px-2 text-center w-36">
                      Tanda Tangan
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((row, idx) => (
                    <tr key={row.student.id}>
                      <td className="border border-slate-400 py-2 px-2 text-center font-mono tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-400 py-2 px-2 font-mono tabular-nums">
                        {row.student.nisn}
                      </td>
                      <td className="border border-slate-400 py-2 px-2 font-semibold">
                        {row.student.full_name}
                      </td>
                      <td className="border border-slate-400 py-2 px-2">
                        {row.student.class_name || '-'}
                      </td>
                      <td className="border border-slate-400 py-2 px-2">
                        {row.roomName} · {row.sessionName}
                      </td>
                      <td className="border border-slate-400 py-2 px-2 font-mono text-[11px] text-slate-500">
                        {idx % 2 === 0 ? `${idx + 1}. ............` : `         ${idx + 1}. ............`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="grid grid-cols-2 gap-6 pt-4 text-xs">
                <div className="space-y-10">
                  <div>Proktor / Operator Ruang,</div>
                  <div className="font-bold underline">( ........................................ )</div>
                </div>
                <div className="space-y-10 text-right">
                  <div>Pengawas Ruang,</div>
                  <div className="font-bold underline">( ........................................ )</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

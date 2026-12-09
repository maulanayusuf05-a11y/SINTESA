import React, { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import { useAuth } from '../../../contexts/AuthContext';
import { tenantStore } from '../../../lib/supabase';
import { schoolAdminStore } from '../../../lib/schoolAdminStore';
import { proctorStore } from '../../../lib/proctorStore';
import {
  FileSpreadsheet,
  ClipboardCheck,
  Printer,
  CheckCircle2,
  Save,
} from 'lucide-react';

interface ProctorLaporanPengolahanViewProps {
  schoolId: string;
  onToast: (msg: string) => void;
  onSuccessModal?: (message: string, title?: string) => void;
}

export const ProctorLaporanPengolahanView: React.FC<ProctorLaporanPengolahanViewProps> = ({
  schoolId,
  onToast,
  onSuccessModal,
}) => {
  const { user, currentSchool } = useAuth();

  const exams = tenantStore.getExams(schoolId);
  const students = tenantStore.getStudents(schoolId);
  const sessions = tenantStore.getSessions(schoolId);
  const rooms = schoolAdminStore.getExamRooms(schoolId);
  const sessionSlots = schoolAdminStore.getSessionSlots(schoolId);
  const proctors = tenantStore.getProctors(schoolId);

  const defaultExam =
    exams.find((e) => e.status === 'ongoing') ||
    exams.find((e) => e.status === 'completed') ||
    exams[0] ||
    null;

  const [activeTab, setActiveTab] = useState<'rekap' | 'berita_acara'>('rekap');
  const [selectedExamId, setSelectedExamId] = useState<string>(defaultExam?.id || '');

  const selectedExam = exams.find((e) => e.id === selectedExamId) || exams[0] || null;
  const effectiveExamId = selectedExam?.id || '';

  const matchedProctor = proctors.find(
    (p) =>
      p.user_id === user?.id ||
      p.full_name.toLowerCase() === (user?.full_name || '').toLowerCase()
  );

  // Merge participant processing statuses
  const processingRows = students
    .filter((st) => st.is_active !== false)
    .map((student) => {
      const session =
        sessions.find(
          (s) =>
            s.student_id === student.id &&
            (!effectiveExamId || s.exam_id === effectiveExamId)
        ) || null;
      return { student, session };
    });

  const registeredCount = processingRows.length;
  const finishedCount = processingRows.filter(
    (r) => r.session?.status === 'submitted' || r.session?.status === 'graded'
  ).length;
  const inProgressCount = processingRows.filter(
    (r) => r.session?.status === 'in_progress'
  ).length;
  const presentCount = finishedCount + inProgressCount;
  const absentCount = Math.max(0, registeredCount - presentCount);

  // Berita Acara state
  const [examDate, setExamDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState<string>('07:30');
  const [endTime, setEndTime] = useState<string>('09:30');
  const [roomName, setRoomName] = useState<string>(rooms[0]?.name || 'Ruang Ujian 1');
  const [sessionName, setSessionName] = useState<string>(sessionSlots[0]?.name || 'Sesi 1');
  const [proctorName, setProctorName] = useState<string>(
    matchedProctor?.full_name || user?.full_name || ''
  );
  const [proctorNip, setProctorNip] = useState<string>(matchedProctor?.nip || '-');
  const [supervisorName, setSupervisorName] = useState<string>(
    currentSchool?.principal_name || ''
  );
  const [formRegistered, setFormRegistered] = useState<number>(registeredCount);
  const [formPresent, setFormPresent] = useState<number>(presentCount);
  const [formAbsent, setFormAbsent] = useState<number>(absentCount);
  const [absentNotes, setAbsentNotes] = useState<string>('-');
  const [incidentNotes, setIncidentNotes] = useState<string>(
    'Pelaksanaan asesmen berjalan tertib, lancar, dan seluruh data jawaban peserta telah terunggah.'
  );
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  useEffect(() => {
    if (!effectiveExamId) return;
    const saved = proctorStore.getBeritaAcara(schoolId, effectiveExamId);
    if (saved) {
      setExamDate(saved.exam_date);
      setStartTime(saved.start_time);
      setEndTime(saved.end_time);
      setRoomName(saved.room_name);
      setSessionName(saved.session_name);
      setProctorName(saved.proctor_name);
      setProctorNip(saved.proctor_nip);
      setSupervisorName(saved.supervisor_name);
      setFormRegistered(saved.registered_count);
      setFormPresent(saved.present_count);
      setFormAbsent(saved.absent_count);
      setAbsentNotes(saved.absent_notes);
      setIncidentNotes(saved.incident_notes);
      setLastSavedAt(saved.updated_at);
    } else {
      setFormRegistered(registeredCount);
      setFormPresent(presentCount);
      setFormAbsent(absentCount);
      setLastSavedAt(null);
    }
  }, [effectiveExamId, schoolId]);

  const handleSaveBeritaAcara = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExam) {
      onToast('Pilih paket ujian terlebih dahulu.');
      return;
    }

    const saved = proctorStore.saveBeritaAcara({
      school_id: schoolId,
      exam_id: selectedExam.id,
      exam_title: selectedExam.title,
      subject_name: selectedExam.subject_name || '-',
      exam_date: examDate,
      start_time: startTime,
      end_time: endTime,
      room_name: roomName,
      session_name: sessionName,
      proctor_name: proctorName.trim() || user?.full_name || 'Proktor',
      proctor_nip: proctorNip.trim() || '-',
      supervisor_name: supervisorName.trim() || currentSchool?.principal_name || '-',
      registered_count: Number(formRegistered) || 0,
      present_count: Number(formPresent) || 0,
      absent_count: Number(formAbsent) || 0,
      absent_notes: absentNotes.trim() || '-',
      incident_notes: incidentNotes.trim() || '-',
      submitted_by: user?.full_name || 'Proktor',
    });

    tenantStore.addAuditLog({
      school_id: schoolId,
      user_id: user?.id || 'proctor',
      user_role: 'proctor',
      user_email: user?.email || '',
      action: 'SAVE_BERITA_ACARA',
      entity_type: 'EXAM',
      entity_id: selectedExam.id,
      details: {
        exam_title: selectedExam.title,
        present_count: saved.present_count,
        absent_count: saved.absent_count,
      },
    });

    setLastSavedAt(saved.updated_at);
    if (onSuccessModal) {
      onSuccessModal('Berita Acara Pelaksanaan Ujian berhasil disimpan.');
    } else {
      onToast('Berita Acara Pelaksanaan Ujian berhasil disimpan.');
    }
  };

  const handleExportExcel = () => {
    if (processingRows.length === 0) {
      onToast('Belum ada data peserta untuk diekspor.');
      return;
    }

    const sheetRows = processingRows.map(({ student, session }, idx) => ({
      No: idx + 1,
      NISN: student.nisn,
      'Nama Peserta': student.full_name,
      Kelas: student.class_name || '-',
      'Paket Ujian': selectedExam?.title || '-',
      'Status Pengolahan':
        session?.status === 'graded'
          ? 'Terunggah & Dinilai'
          : session?.status === 'submitted'
          ? 'Jawaban Terkirim'
          : session?.status === 'in_progress'
          ? 'Sedang Mengerjakan'
          : 'Tidak Hadir / Belum Mulai',
      'Soal Terjawab': session?.answered_count ?? 0,
      'Total Soal': session?.total_questions ?? 0,
      'Nilai Akhir': typeof session?.score === 'number' ? session.score : '-',
      'Waktu Selesai': session?.finished_at
        ? new Date(session.finished_at).toLocaleString('id-ID')
        : '-',
    }));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(sheetRows);
    XLSX.utils.book_append_sheet(wb, ws, 'Laporan Pengolahan');
    const safeCode = (currentSchool?.npsn || 'sekolah').replace(/[^a-zA-Z0-9_-]/g, '');
    XLSX.writeFile(wb, `Laporan_Pengolahan_${safeCode}.xlsx`);
    onToast('Laporan Pengolahan (.xlsx) berhasil diunduh.');
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-md border border-slate-200/90 shadow-xs overflow-hidden print:border-none print:shadow-none">
        {/* Header Strip */}
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
          <div>
            <h1 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-[#0095ff]" />
              <span>Laporan Pengolahan &amp; Berita Acara</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau kelengkapan unggah jawaban peserta, unduh rekap pelaksanaan, dan isi Berita Acara Ujian sekolah.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={effectiveExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="px-3 py-1.5 bg-white border border-slate-300 text-slate-800 rounded-md text-xs font-semibold max-w-[240px]"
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
        </div>

        {/* Sub-Tabs */}
        <div className="px-5 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 print:hidden">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('rekap')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                activeTab === 'rekap'
                  ? 'bg-[#0095ff] text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Rekap Status Pengolahan</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('berita_acara')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                activeTab === 'berita_acara'
                  ? 'bg-[#0095ff] text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>Berita Acara Pelaksanaan</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {activeTab === 'rekap' ? (
              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Unduh Excel (.xlsx)</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-bold whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak Berita Acara</span>
              </button>
            )}
          </div>
        </div>

        {/* TAB 1: REKAP PENGOLAHAN */}
        {activeTab === 'rekap' && (
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between">
                <span className="text-slate-600 font-medium">Terdaftar</span>
                <span className="font-black text-slate-900 text-base tabular-nums">
                  {registeredCount}
                </span>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between">
                <span className="text-slate-600 font-medium">Hadir / Aktif</span>
                <span className="font-black text-emerald-700 text-base tabular-nums">
                  {presentCount}
                </span>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between">
                <span className="text-slate-600 font-medium">Terunggah / Selesai</span>
                <span className="font-black text-blue-700 text-base tabular-nums">
                  {finishedCount}
                </span>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between">
                <span className="text-slate-600 font-medium">Tidak Hadir</span>
                <span className="font-black text-amber-700 text-base tabular-nums">
                  {absentCount}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#e9ecef] text-slate-700 font-bold text-[12px]">
                    <th className="py-3 px-3 rounded-l-md w-12">No</th>
                    <th className="py-3 px-3">NISN / Username</th>
                    <th className="py-3 px-3">Nama Peserta</th>
                    <th className="py-3 px-3">Kelas</th>
                    <th className="py-3 px-3">Terjawab</th>
                    <th className="py-3 px-3">Status Pengolahan</th>
                    <th className="py-3 px-3">Skor Akhir</th>
                    <th className="py-3 px-3 rounded-r-md">Waktu Selesai</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {processingRows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-slate-500">
                        Belum ada data peserta terdaftar.
                      </td>
                    </tr>
                  ) : (
                    processingRows.map(({ student, session }, idx) => (
                      <tr key={student.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-slate-900">
                          {student.nisn}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900">
                          {student.full_name}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{student.class_name || '-'}</td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700">
                          {session?.answered_count ?? 0}/{session?.total_questions || '-'}
                        </td>
                        <td className="py-2.5 px-3">
                          {session?.status === 'graded' || session?.status === 'submitted' ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                {session.status === 'graded'
                                  ? 'Terunggah & Dinilai'
                                  : 'Jawaban Terkirim'}
                              </span>
                            </span>
                          ) : session?.status === 'in_progress' ? (
                            <span className="text-amber-700 font-bold">Sedang Dikerjakan</span>
                          ) : (
                            <span className="text-slate-500">Belum Mulai / Tidak Hadir</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-slate-900">
                          {typeof session?.score === 'number' ? session.score : '-'}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600">
                          {session?.finished_at
                            ? new Date(session.finished_at).toLocaleString('id-ID', {
                                day: '2-digit',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : '-'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: BERITA ACARA PELAKSANAAN */}
        {activeTab === 'berita_acara' && (
          <form onSubmit={handleSaveBeritaAcara} className="p-5 space-y-5 text-xs">
            {/* Print-Only Formal Letterhead */}
            <div className="hidden print:block text-center border-b-2 border-slate-900 pb-3 mb-4">
              <div className="text-sm font-black uppercase">
                BERITA ACARA PELAKSANAAN ASESMEN / UJIAN DIGITAL
              </div>
              <div className="font-bold text-slate-800 mt-0.5">
                {currentSchool?.name} (NPSN: {currentSchool?.npsn})
              </div>
              <div className="text-[11px] text-slate-600">
                Paket Ujian: {selectedExam?.title || '-'}
              </div>
            </div>

            {lastSavedAt && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 flex items-center justify-between print:hidden">
                <span className="font-semibold">
                  Berita Acara terakhir disimpan pada{' '}
                  {new Date(lastSavedAt).toLocaleString('id-ID')}
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Tanggal Pelaksanaan</label>
                <input
                  type="date"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Waktu Mulai (WIB)</label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Waktu Selesai (WIB)</label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Ruang Ujian</label>
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Sesi / Kelompok</label>
                <input
                  type="text"
                  value={sessionName}
                  onChange={(e) => setSessionName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Penanggung Jawab (Kepala Sekolah)
                </label>
                <input
                  type="text"
                  value={supervisorName}
                  onChange={(e) => setSupervisorName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Nama Proktor / Pengawas</label>
                <input
                  type="text"
                  value={proctorName}
                  onChange={(e) => setProctorName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">NIP Proktor / Pengawas</label>
                <input
                  type="text"
                  value={proctorNip}
                  onChange={(e) => setProctorNip(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            {/* Kehadiran */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-200">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Jumlah Peserta Seharusnya
                </label>
                <input
                  type="number"
                  min={0}
                  value={formRegistered}
                  onChange={(e) => setFormRegistered(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Jumlah Peserta Hadir</label>
                <input
                  type="number"
                  min={0}
                  value={formPresent}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setFormPresent(val);
                    setFormAbsent(Math.max(0, formRegistered - val));
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums font-bold text-emerald-700"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Jumlah Peserta Tidak Hadir
                </label>
                <input
                  type="number"
                  min={0}
                  value={formAbsent}
                  onChange={(e) => setFormAbsent(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums font-bold text-amber-700"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Daftar Peserta Tidak Hadir &amp; Keterangan
                </label>
                <textarea
                  rows={3}
                  value={absentNotes}
                  onChange={(e) => setAbsentNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  placeholder="Tuliskan NISN/nama peserta tidak hadir beserta alasannya..."
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Catatan Kejadian Selama Pelaksanaan Tes
                </label>
                <textarea
                  rows={3}
                  value={incidentNotes}
                  onChange={(e) => setIncidentNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  placeholder="Catat kendala teknis atau informasi penting selama ujian..."
                />
              </div>
            </div>

            {/* Print-Only Signature Footer */}
            <div className="hidden print:grid grid-cols-2 gap-8 pt-8 text-xs">
              <div className="space-y-12">
                <div>Proktor / Pengawas Ruang,</div>
                <div>
                  <div className="font-bold underline">{proctorName || '.........................'}</div>
                  <div>NIP. {proctorNip || '-'}</div>
                </div>
              </div>
              <div className="space-y-12 text-right">
                <div>Penanggung Jawab Satuan Pendidikan,</div>
                <div>
                  <div className="font-bold underline">
                    {supervisorName || '.........................'}
                  </div>
                  <div>Kepala {currentSchool?.name}</div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 print:hidden">
              <button
                type="submit"
                disabled={!selectedExam}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0095ff] hover:bg-[#0080e0] text-white rounded-md text-xs font-semibold shadow-xs transition disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Simpan Berita Acara</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { tenantStore } from '../../../lib/supabase';
import { tkaStore } from '../../../lib/tkaStore';
import { School, Student, Proctor, Profile, UserRole } from '../../../types/database';
import {
  Building2,
  CheckCircle,
  XCircle,
  AlertCircle,
  AlertTriangle,
  KeyRound,
  Trash2,
} from 'lucide-react';

interface TkaDataMasterViewProps {
  onDataChanged?: () => void;
}

export const TkaDataMasterView: React.FC<TkaDataMasterViewProps> = ({ onDataChanged }) => {
  const [schools, setSchools] = useState<School[]>(() => tenantStore.getSchools());
  const [profiles, setProfiles] = useState<(Profile & { role: UserRole; password?: string })[]>(() =>
    tenantStore.getProfiles()
  );
  const [proctors, setProctors] = useState<Proctor[]>(() => tenantStore.getProctors());
  const [students, setStudents] = useState<Student[]>(() => tenantStore.getStudents());

  const [selectedSchoolDetail, setSelectedSchoolDetail] = useState<School | null>(null);
  const [schoolToDelete, setSchoolToDelete] = useState<School | null>(null);
  const [resetSchoolPassModal, setResetSchoolPassModal] = useState<{ school: School; tempPass: string } | null>(null);
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setFeedbackToast(msg);
    setTimeout(() => setFeedbackToast(null), 3500);
  };

  useEffect(() => {
    const syncData = () => {
      setSchools(tenantStore.getSchools());
      setProfiles(tenantStore.getProfiles());
      setProctors(tenantStore.getProctors());
      setStudents(tenantStore.getStudents());
    };
    window.addEventListener('sintesa-realtime-sync', syncData);
    window.addEventListener('storage', syncData);
    return () => {
      window.removeEventListener('sintesa-realtime-sync', syncData);
      window.removeEventListener('storage', syncData);
    };
  }, []);

  const getSchoolUserCount = (schoolId: string): number => {
    const schoolProfiles = profiles.filter((p) => p.school_id === schoolId);
    const adminIds = new Set(
      schoolProfiles.filter((p) => p.role === 'school_admin').map((p) => p.id)
    );
    const proctorProfileIds = new Set(
      schoolProfiles.filter((p) => p.role === 'proctor').map((p) => p.id)
    );
    const unlinkedProctorCount = proctors.filter(
      (pr) => pr.school_id === schoolId && (!pr.user_id || !proctorProfileIds.has(pr.user_id))
    ).length;

    const studentProfiles = schoolProfiles.filter((p) => p.role === 'student');
    const schoolStudents = students.filter((st) => st.school_id === schoolId);
    const linkedStudentProfileIds = new Set<string>();
    schoolStudents.forEach((st) => {
      const matched = studentProfiles.find(
        (p) =>
          (st.user_id && p.id === st.user_id) ||
          p.id === st.id ||
          p.email.toLowerCase().startsWith(st.nisn.toLowerCase() + '@') ||
          p.email.toLowerCase() === st.nisn.toLowerCase()
      );
      if (matched) linkedStudentProfileIds.add(matched.id);
    });
    const extraStudentProfileCount = studentProfiles.filter(
      (p) => !linkedStudentProfileIds.has(p.id)
    ).length;

    return (
      adminIds.size +
      proctorProfileIds.size +
      unlinkedProctorCount +
      schoolStudents.length +
      extraStudentProfileCount
    );
  };

  const getSchoolParticipantCount = (schoolId: string): number => {
    return students.filter((st) => st.school_id === schoolId).length;
  };

  const handleToggleSchoolStatus = (school: School) => {
    const nextStatus = school.status === 'active' ? 'suspended' : 'active';
    tenantStore.updateSchoolStatus(
      school.id,
      nextStatus as 'active' | 'pending' | 'suspended',
      `Status diubah menjadi ${nextStatus} oleh Superadmin Pusat`
    );
    setSchools(tenantStore.getSchools());
    onDataChanged?.();
    showToast(`Status ${school.name} berhasil diubah menjadi ${nextStatus === 'active' ? 'Terverifikasi' : 'Ditangguhkan'}.`);
  };

  const handleResetSchoolAdminPassword = (school: School) => {
    const tempPass = 'SINTESA#' + Math.random().toString(36).substring(2, 7).toUpperCase();
    const currentProfiles = tenantStore.getProfiles();
    const admin =
      currentProfiles.find((p) => p.school_id === school.id && p.role === 'school_admin') ||
      currentProfiles.find((p) => p.school_id === school.id);
    if (admin) {
      tenantStore.saveProfile({ ...admin, password: tempPass });
      setProfiles(tenantStore.getProfiles());
    }
    setResetSchoolPassModal({ school, tempPass });
  };

  const handleConfirmDeleteSchool = () => {
    if (!schoolToDelete) return;
    const target = schoolToDelete;
    const summary = tenantStore.deleteSchool(target.id);
    tkaStore.cleanupSchoolData(target.id);

    setSchools(tenantStore.getSchools());
    setProfiles(tenantStore.getProfiles());
    setProctors(tenantStore.getProctors());
    setStudents(tenantStore.getStudents());
    if (selectedSchoolDetail?.id === target.id) {
      setSelectedSchoolDetail(null);
    }
    setSchoolToDelete(null);
    onDataChanged?.();
    showToast(
      `Sekolah ${target.name} (${summary.deletedStudents} siswa, ${summary.deletedProfiles} akun) berhasil dihapus permanen.`
    );
  };

  return (
    <div>
      {feedbackToast && (
        <div className="fixed top-16 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl border border-slate-700 text-xs sm:text-sm font-semibold flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{feedbackToast}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200">
              <tr>
                <th className="py-3 px-3 whitespace-nowrap">No.</th>
                <th className="py-3 px-3 whitespace-nowrap">NPSN</th>
                <th className="py-3 px-3 whitespace-nowrap">Nama Satuan Pendidikan</th>
                <th className="py-3 px-3 whitespace-nowrap">Jenjang</th>
                <th className="py-3 px-3 whitespace-nowrap">Status Sekolah</th>
                <th className="py-3 px-3 whitespace-nowrap">Kabupaten/Kota</th>
                <th className="py-3 px-3 text-center whitespace-nowrap">Jumlah Pengguna</th>
                <th className="py-3 px-3 text-center whitespace-nowrap">Jumlah Peserta</th>
                <th className="py-3 px-3 whitespace-nowrap">Status Verifikasi</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {schools.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-400">
                    Belum ada satuan pendidikan terdaftar.
                  </td>
                </tr>
              ) : (
                schools.map((sch, idx) => {
                  const userCount = getSchoolUserCount(sch.id);
                  const participantCount = getSchoolParticipantCount(sch.id);

                  return (
                    <tr key={sch.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3 px-3 text-slate-500 font-mono">{idx + 1}</td>
                      <td className="py-3 px-3 font-mono font-bold text-blue-700 whitespace-nowrap">
                        {sch.npsn}
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-900">{sch.name}</td>
                      <td className="py-3 px-3 font-semibold text-slate-700 uppercase whitespace-nowrap">
                        {sch.education_level}
                      </td>
                      <td className="py-3 px-3 text-slate-700 capitalize whitespace-nowrap">
                        {sch.school_type === 'negeri' ? 'Negeri' : 'Swasta'}
                      </td>
                      <td className="py-3 px-3 text-slate-700">{sch.city_regency}</td>
                      <td className="py-3 px-3 text-center font-mono font-bold text-slate-800">
                        {userCount}
                      </td>
                      <td className="py-3 px-3 text-center font-mono font-bold text-slate-800">
                        {participantCount}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {sch.status === 'active' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            <CheckCircle className="w-3 h-3 text-emerald-600" />
                            Terverifikasi
                          </span>
                        ) : sch.status === 'pending' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                            <AlertCircle className="w-3 h-3 text-amber-600" />
                            Menunggu Verifikasi
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-red-100 text-red-800">
                            <XCircle className="w-3 h-3 text-red-600" />
                            Ditangguhkan
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right space-x-1 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedSchoolDetail(sch)}
                          className="px-2.5 py-1 text-slate-700 hover:bg-slate-100 border border-slate-300 rounded text-[11px] font-medium"
                        >
                          Detail
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResetSchoolAdminPassword(sch)}
                          className="px-2 py-1 text-amber-700 border border-amber-200 hover:bg-amber-50 rounded text-[11px] font-medium inline-flex items-center gap-1"
                          title="Reset Password Admin Sekolah"
                        >
                          <KeyRound className="w-3 h-3" />
                          <span>Reset PW</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleSchoolStatus(sch)}
                          className={`px-2.5 py-1 rounded text-[11px] font-medium border ${
                            sch.status === 'active'
                              ? 'text-red-700 border-red-200 hover:bg-red-50'
                              : 'text-emerald-700 border-emerald-200 hover:bg-emerald-50'
                          }`}
                        >
                          {sch.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSchoolToDelete(sch)}
                          className="px-2 py-1 text-rose-700 border border-rose-200 hover:bg-rose-50 rounded text-[11px] font-medium inline-flex items-center gap-1"
                          title="Hapus Data Sekolah Permanen"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Hapus</span>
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

      {/* MODAL DETAIL SEKOLAH */}
      {selectedSchoolDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 text-slate-800 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{selectedSchoolDetail.name}</h3>
                  <div className="text-[11px] font-mono text-blue-700">NPSN: {selectedSchoolDetail.npsn}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSchoolDetail(null)}
                className="w-7 h-7 rounded-full bg-slate-100 text-slate-400 hover:text-slate-600 flex items-center justify-center"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Jenjang & Status Sekolah:</span>
                  <span className="font-bold text-slate-800 uppercase">
                    {selectedSchoolDetail.education_level} ({selectedSchoolDetail.school_type === 'negeri' ? 'Negeri' : 'Swasta'})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Kepala Sekolah:</span>
                  <span className="font-bold text-slate-800">{selectedSchoolDetail.principal_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">NIP Kepala Sekolah:</span>
                  <span className="font-mono font-semibold text-slate-800">{selectedSchoolDetail.principal_nip || '-'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Kabupaten/Kota:</span>
                  <span className="font-medium text-slate-700">{selectedSchoolDetail.city_regency}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Username / Email Login:</span>
                  <span className="font-mono text-blue-700">{selectedSchoolDetail.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Jumlah Pengguna:</span>
                  <span className="font-bold text-slate-800">{getSchoolUserCount(selectedSchoolDetail.id)} Akun</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Jumlah Peserta:</span>
                  <span className="font-bold text-slate-800">{getSchoolParticipantCount(selectedSchoolDetail.id)} Siswa</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleResetSchoolAdminPassword(selectedSchoolDetail)}
                  className="px-3 py-1.5 bg-amber-50 text-amber-800 hover:bg-amber-100 rounded-lg text-xs font-semibold border border-amber-200 inline-flex items-center gap-1"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Reset Sandi Admin</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSchoolToDelete(selectedSchoolDetail)}
                  className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Sekolah</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSchoolDetail(null)}
                className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS DATA SEKOLAH */}
      {schoolToDelete && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 text-slate-800 space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center border border-rose-100 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Hapus Data Sekolah Permanen?</h3>
                <p className="text-xs text-slate-500">Tindakan ini tidak dapat dibatalkan.</p>
              </div>
            </div>
            <div className="text-xs text-slate-700 bg-rose-50/70 p-3.5 rounded-xl border border-rose-200 space-y-2">
              <div>
                Anda akan menghapus satuan pendidikan <strong>{schoolToDelete.name}</strong> (NPSN:{' '}
                <span className="font-mono font-bold text-rose-700">{schoolToDelete.npsn}</span>).
              </div>
              <p className="text-[11px] text-rose-700 font-medium">
                Seluruh data pengguna, peserta, rombel, bank soal, ujian, dan sesi terkait sekolah ini akan ikut dihapus.
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSchoolToDelete(null)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteSchool}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5 shadow-xs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Ya, Hapus Sekolah</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL HASIL RESET PASSWORD ADMIN SEKOLAH */}
      {resetSchoolPassModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
              <KeyRound className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">Sandi Admin Sekolah Direset</h3>
              <p className="text-xs text-slate-500 mt-1">
                Kata sandi sementara untuk Admin <strong>{resetSchoolPassModal.school.name}</strong>:
              </p>
            </div>
            <div className="p-3 bg-slate-100 border border-slate-200 rounded-xl font-mono text-base font-black text-blue-700 tracking-wider select-all">
              {resetSchoolPassModal.tempPass}
            </div>
            <button
              type="button"
              onClick={() => setResetSchoolPassModal(null)}
              className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

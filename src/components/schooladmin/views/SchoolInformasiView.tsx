import React, { useEffect, useState } from 'react';
import { useAuth } from '../../../contexts/AuthContext';
import { tenantStore } from '../../../lib/supabase';
import { tkaStore, DOWNLOAD_FILES } from '../../../lib/tkaStore';
import { schoolAdminStore, SchoolAnnouncementItem } from '../../../lib/schoolAdminStore';
import { HelpdeskTicket, DownloadableFile } from '../../../types/tka';
import {
  Bell,
  BookOpen,
  Calendar,
  CheckCircle,
  Clock,
  Download,
  Folder,
  Headphones,
  Mail,
  Megaphone,
  Pin,
  Plus,
  ShieldCheck,
  Ticket,
  Trash2,
  X,
} from 'lucide-react';

interface SchoolInformasiViewProps {
  schoolId: string;
  subTab?: string;
}

const normalizeTab = (t?: string): 'pengumuman' | 'panduan_ujian' => {
  if (t === 'panduan_ujian') return 'panduan_ujian';
  return 'pengumuman';
};

export const SchoolInformasiView: React.FC<SchoolInformasiViewProps> = ({
  schoolId,
  subTab = 'pengumuman',
}) => {
  const { user } = useAuth();
  const [activeSubTab, setActiveSubTab] = useState<'pengumuman' | 'panduan_ujian'>(() =>
    normalizeTab(subTab)
  );

  useEffect(() => {
    setActiveSubTab(normalizeTab(subTab));
  }, [subTab]);

  const school = tenantStore.getSchoolById(schoolId) || tenantStore.getSchools()[0];
  const centerAnnouncements = tkaStore.getAnnouncements();
  const guideDocs = tkaStore.getGuideDocuments();

  const [schoolAnnouncements, setSchoolAnnouncements] = useState<SchoolAnnouncementItem[]>(() =>
    schoolAdminStore.getSchoolAnnouncements(schoolId)
  );
  const [tickets, setTickets] = useState<HelpdeskTicket[]>(() => tkaStore.getTickets(schoolId));

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  // Announcement modal
  const [showAnnModal, setShowAnnModal] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annCategory, setAnnCategory] = useState<SchoolAnnouncementItem['category']>('UMUM');
  const [annTarget, setAnnTarget] = useState<SchoolAnnouncementItem['target']>('Semua');
  const [annContent, setAnnContent] = useState('');
  const [annPinned, setAnnPinned] = useState(false);

  // Helpdesk ticket modal
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [ticketCategory, setTicketCategory] = useState<HelpdeskTicket['category']>('RESET_LOGIN');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketDescription, setTicketDescription] = useState('');

  // File download preview
  const [selectedFile, setSelectedFile] = useState<DownloadableFile | null>(null);

  // Panduan filter
  const [guideFilter, setGuideFilter] = useState<string>('Semua');

  const handleSaveSchoolAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annContent.trim()) return;
    schoolAdminStore.saveSchoolAnnouncement({
      school_id: schoolId,
      title: annTitle.trim(),
      category: annCategory,
      target: annTarget,
      content: annContent.trim(),
      author_name: user?.full_name || 'Admin Sekolah',
      is_pinned: annPinned,
    });
    setSchoolAnnouncements(schoolAdminStore.getSchoolAnnouncements(schoolId));
    setShowAnnModal(false);
    setAnnTitle('');
    setAnnContent('');
    setAnnPinned(false);
    showToast('Pengumuman internal sekolah berhasil diterbitkan.');
  };

  const handleDeleteSchoolAnnouncement = (id: string) => {
    schoolAdminStore.deleteSchoolAnnouncement(id);
    setSchoolAnnouncements(schoolAdminStore.getSchoolAnnouncements(schoolId));
    showToast('Pengumuman sekolah dihapus.');
  };

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketSubject.trim() || !ticketDescription.trim()) return;
    const newT = tkaStore.addTicket({
      school_id: schoolId,
      school_name: school?.name || 'Sekolah Terdaftar',
      proctor_name: user?.full_name || 'Admin Sekolah',
      subject: ticketSubject.trim(),
      category: ticketCategory,
      priority: 'high',
      status: 'open',
      description: ticketDescription.trim(),
    });
    setTickets(tkaStore.getTickets(schoolId));
    setShowTicketModal(false);
    setTicketSubject('');
    setTicketDescription('');
    showToast(`Tiket bantuan "${newT.id}" berhasil dikirim ke Posko Pusat.`);
  };

  const filteredGuides = guideDocs.filter(
    (g) => guideFilter === 'Semua' || g.audience === guideFilter || g.audience === 'Semua'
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
            {activeSubTab === 'panduan_ujian' ? (
              <>
                <BookOpen className="w-5 h-5 text-blue-400" />
                <span>Panduan Pelaksanaan Ujian • {school?.name}</span>
              </>
            ) : (
              <>
                <Megaphone className="w-5 h-5 text-blue-400" />
                <span>Pengumuman & Layanan Bantuan • {school?.name}</span>
              </>
            )}
          </h1>
          <p className="text-xs text-blue-200 mt-1 max-w-2xl leading-relaxed">
            {activeSubTab === 'panduan_ujian'
              ? `SOP teknis, panduan pengawas, peserta ujian, serta unduhan dokumen pedoman resmi SINTESA.`
              : `Kelola pengumuman internal sekolah, pantau instruksi resmi Super Admin Pusat, serta kirim tiket bantuan teknis.`}
          </p>
        </div>
      </div>

      {/* ==================== 1. PENGUMUMAN & BANTUAN ==================== */}
      {activeSubTab === 'pengumuman' && (
        <div className="space-y-5">
          {/* Pengumuman Internal Sekolah */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <Bell className="w-4 h-4 text-blue-600" />
                  Pengumuman Internal Sekolah ({schoolAnnouncements.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Informasi jadwal, pembagian ruang, dan tata tertib untuk pengawas dan peserta didik {school?.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAnnModal(true)}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Buat Pengumuman Sekolah</span>
              </button>
            </div>

            {schoolAnnouncements.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                Belum ada pengumuman internal yang diterbitkan oleh Admin Sekolah.
              </div>
            ) : (
              <div className="space-y-3">
                {schoolAnnouncements.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {item.is_pinned && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                            <Pin className="w-3 h-3" />
                            Disematkan
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">
                          {item.category}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-semibold">
                          Sasaran: {item.target}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteSchoolAnnouncement(item.id)}
                        className="p-1 text-rose-600 hover:bg-rose-100 rounded"
                        title="Hapus Pengumuman"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <h4 className="font-bold text-slate-900 text-sm">{item.title}</h4>
                    <p className="text-slate-700 whitespace-pre-line leading-relaxed">{item.content}</p>
                    <div className="text-[11px] text-slate-400">
                      Oleh {item.author_name} • {new Date(item.created_at).toLocaleDateString('id-ID')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Pengumuman Resmi Super Admin Pusat */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
            <div className="pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Mail className="w-4 h-4 text-indigo-600" />
                Instruksi Resmi Super Admin Pusat ({centerAnnouncements.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Edaran resmi, jadwal sinkronisasi, dan pemberitahuan teknis dari Posko Pusat SINTESA
              </p>
            </div>

            {centerAnnouncements.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                Belum ada pengumuman resmi dari Super Admin Pusat.
              </div>
            ) : (
              <div className="space-y-3">
                {centerAnnouncements.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 overflow-hidden text-xs"
                  >
                    <div className="bg-[#1f73b7] text-white px-4 py-2.5 flex items-center justify-between gap-2">
                      <span className="font-bold uppercase tracking-tight">{item.title}</span>
                      <span className="text-[11px] text-blue-100 flex items-center gap-2 shrink-0">
                        <Calendar className="w-3 h-3" /> {item.date}
                        <Clock className="w-3 h-3 ml-1" /> {item.time} WIB
                      </span>
                    </div>
                    <div className="p-4 text-slate-700 whitespace-pre-line leading-relaxed bg-white">
                      {item.content}
                    </div>
                    <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-500 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                      <span>{item.author}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tiket Bantuan ke Posko Pusat */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <Ticket className="w-4 h-4 text-blue-600" />
                  Tiket Bantuan ke Posko Pusat ({tickets.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Laporkan kendala teknis (reset massal, token, jaringan) kepada tim Posko Pusat
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTicketModal(true)}
                className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Buat Tiket Bantuan</span>
              </button>
            </div>

            {tickets.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                Belum ada tiket bantuan yang dikirim oleh sekolah ini.
              </div>
            ) : (
              <div className="space-y-3">
                {tickets.map((t) => (
                  <div key={t.id} className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                          {t.id}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                            t.status === 'open'
                              ? 'bg-amber-100 text-amber-800'
                              : t.status === 'in_progress'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {t.status === 'open'
                            ? 'Menunggu Respon'
                            : t.status === 'in_progress'
                            ? 'Diproses'
                            : 'Selesai'}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500">{t.category}</span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {new Date(t.created_at).toLocaleDateString('id-ID')}
                      </span>
                    </div>
                    <div className="font-bold text-slate-900">{t.subject}</div>
                    <div className="text-slate-600">{t.description}</div>
                    {t.response && (
                      <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900">
                        <strong>Tanggapan Pusat:</strong> {t.response}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== 2. PANDUAN UJIAN ==================== */}
      {activeSubTab === 'panduan_ujian' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-blue-600" />
                  Panduan & SOP Pelaksanaan Ujian ({filteredGuides.length} Dokumen)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Prosedur standar bagi Admin Sekolah, Pengawas/Proktor, dan Peserta Ujian
                </p>
              </div>
              <select
                value={guideFilter}
                onChange={(e) => setGuideFilter(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900"
              >
                <option value="Semua">Semua Sasaran</option>
                <option value="Admin Sekolah">Admin Sekolah</option>
                <option value="Proktor">Proktor / Pengawas</option>
                <option value="Peserta">Peserta Didik</option>
              </select>
            </div>

            {filteredGuides.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                Belum ada panduan ujian yang dipublikasikan.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                {filteredGuides.map((doc) => (
                  <div key={doc.id} className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">
                        {doc.category}
                      </span>
                      <span className="text-[10px] text-slate-500 font-semibold">
                        Sasaran: {doc.audience}
                      </span>
                    </div>
                    <h4 className="font-bold text-slate-900 text-sm">{doc.title}</h4>
                    <p className="text-slate-600 leading-relaxed">{doc.summary}</p>
                    {doc.steps && doc.steps.length > 0 && (
                      <ol className="list-decimal list-inside space-y-1 text-slate-700 bg-white p-3 rounded-lg border border-slate-200">
                        {doc.steps.map((st, idx) => (
                          <li key={idx}>{st}</li>
                        ))}
                      </ol>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Juknis & Kontak Posko */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Download className="w-4 h-4 text-blue-600" />
                Unduh Juknis & Pedoman Resmi
              </h3>
              {DOWNLOAD_FILES.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                  Belum ada berkas juknis tersedia untuk diunduh saat ini.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 text-xs">
                  {DOWNLOAD_FILES.map((file) => (
                    <div
                      key={file.id}
                      onClick={() => setSelectedFile(file)}
                      className="py-2.5 px-2 flex items-center gap-3 hover:bg-slate-50 rounded-lg cursor-pointer transition"
                    >
                      <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                        <Folder className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-slate-800 truncate">{file.name}</div>
                        <div className="text-[10px] text-slate-400">
                          {file.size} • {file.date}
                        </div>
                      </div>
                      <Download className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Headphones className="w-4 h-4 text-indigo-600" />
                Layanan Bantuan Teknis Posko Pusat
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Jika sekolah mengalami kendala teknis selama persiapan maupun pelaksanaan ujian, gunakan formulir Tiket Bantuan pada menu <strong>Informasi → Pengumuman</strong> agar tercatat dan tertangani oleh tim Posko Pusat.
              </p>
              <button
                type="button"
                onClick={() => setShowTicketModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5"
              >
                <Ticket className="w-3.5 h-3.5" />
                <span>Kirim Tiket Bantuan Teknis</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL BUAT PENGUMUMAN SEKOLAH */}
      {showAnnModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">Buat Pengumuman Sekolah</h3>
              <button type="button" onClick={() => setShowAnnModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveSchoolAnnouncement} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Judul Pengumuman *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Pembagian Ruang & Tata Tertib Ujian"
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Kategori</label>
                  <select
                    value={annCategory}
                    onChange={(e) => setAnnCategory(e.target.value as SchoolAnnouncementItem['category'])}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  >
                    <option value="UMUM">UMUM</option>
                    <option value="JADWAL">JADWAL</option>
                    <option value="TEKNIS">TEKNIS</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Sasaran</label>
                  <select
                    value={annTarget}
                    onChange={(e) => setAnnTarget(e.target.value as SchoolAnnouncementItem['target'])}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  >
                    <option value="Semua">Semua</option>
                    <option value="Pengawas">Pengawas</option>
                    <option value="Peserta Didik">Peserta Didik</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Isi Pengumuman *</label>
                <textarea
                  rows={4}
                  required
                  placeholder="Tulis rincian informasi atau instruksi..."
                  value={annContent}
                  onChange={(e) => setAnnContent(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={annPinned}
                  onChange={(e) => setAnnPinned(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600"
                />
                <span>Sematkan Pengumuman Penting</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAnnModal(false)}
                  className="px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg font-semibold"
                >
                  Batal
                </button>
                <button type="submit" className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                  Terbitkan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL TIKET BANTUAN */}
      {showTicketModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateTicket} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 text-xs shadow-xl">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Ticket className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-sm text-slate-900">Buat Tiket Bantuan ke Pusat</h3>
              </div>
              <button type="button" onClick={() => setShowTicketModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block font-semibold mb-1 text-slate-700">Kategori Kendala *</label>
                <select
                  value={ticketCategory}
                  onChange={(e) => setTicketCategory(e.target.value as HelpdeskTicket['category'])}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800"
                >
                  <option value="RESET_LOGIN">Reset Login Siswa Terputus</option>
                  <option value="TOKEN">Kendala Token / Alokasi Sesi</option>
                  <option value="JARINGAN">Kendala Jaringan / Permohonan Semi Daring</option>
                  <option value="SERVER_OFFLINE">Sinkronisasi Server Gagal</option>
                  <option value="LAINNYA">Lainnya</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1 text-slate-700">Subjek Kendala *</label>
                <input
                  type="text"
                  required
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  placeholder="Contoh: Siswa terputus saat mengerjakan ujian"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1 text-slate-700">Deskripsi Masalah *</label>
                <textarea
                  rows={4}
                  required
                  value={ticketDescription}
                  onChange={(e) => setTicketDescription(e.target.value)}
                  placeholder="Jelaskan detail kendala..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowTicketModal(false)}
                className="px-3.5 py-1.5 border border-slate-300 rounded-lg text-slate-700 font-semibold"
              >
                Batal
              </button>
              <button type="submit" className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                Kirim Tiket
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL FILE DOWNLOAD */}
      {selectedFile && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 text-center space-y-4 shadow-xl">
            <div className="w-12 h-12 bg-blue-100 text-blue-700 rounded-full flex items-center justify-center mx-auto">
              <Download className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-sm text-slate-900">{selectedFile.name}</h3>
            <p className="text-xs text-slate-500">{selectedFile.description}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSelectedFile(null)}
                className="flex-1 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => {
                  const name = selectedFile.name;
                  setSelectedFile(null);
                  showToast(`Berkas "${name}" belum tersedia untuk unduhan langsung.`);
                }}
                className="flex-1 py-2 bg-blue-600 text-white rounded-lg text-xs font-bold"
              >
                Unduh
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

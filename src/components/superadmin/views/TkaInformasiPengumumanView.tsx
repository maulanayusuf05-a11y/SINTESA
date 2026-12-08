import React, { useState, useEffect } from 'react';
import { tkaStore } from '../../../lib/tkaStore';
import { generateUuid } from '../../../lib/supabase';
import { Announcement, GuideDocumentItem } from '../../../types/tka';
import { TkaTiketBantuanView } from './TkaTiketBantuanView';
import {
  Megaphone,
  BookOpen,
  Ticket,
  Plus,
  Pencil,
  Trash2,
  CheckCircle,
  AlertTriangle,
  X,
  Search,
} from 'lucide-react';

interface TkaInformasiPengumumanViewProps {
  subTab?: string;
  onNavigate?: (sub: string) => void;
}

export const TkaInformasiPengumumanView: React.FC<TkaInformasiPengumumanViewProps> = ({
  subTab = 'pengumuman',
  onNavigate,
}) => {
  const normalizeSubTab = (tab?: string) => {
    if (tab === 'panduan_bantuan') return 'panduan_bantuan';
    if (tab === 'tiket_bantuan') return 'tiket_bantuan';
    return 'pengumuman';
  };

  const [activeSubTab, setActiveSubTab] = useState<string>(normalizeSubTab(subTab));

  useEffect(() => {
    setActiveSubTab(normalizeSubTab(subTab));
  }, [subTab]);

  const handleTabChange = (tab: string) => {
    setActiveSubTab(tab);
    if (onNavigate) onNavigate(tab);
  };

  const [announcements, setAnnouncements] = useState<Announcement[]>(() =>
    tkaStore.getAnnouncements()
  );
  const [guides, setGuides] = useState<GuideDocumentItem[]>(() => tkaStore.getGuideDocuments());
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  // =========================================================================
  // TAB 1: PENGUMUMAN
  // =========================================================================
  const [annSearch, setAnnSearch] = useState('');
  const [annCatFilter, setAnnCatFilter] = useState<'all' | 'POSKO' | 'TEKNIS' | 'INFO'>('all');
  const [showAnnModal, setShowAnnModal] = useState(false);
  const [editingAnn, setEditingAnn] = useState<Announcement | null>(null);
  const [annForm, setAnnForm] = useState({
    title: '',
    author: 'Posko Pusat',
    category: 'POSKO' as Announcement['category'],
    isImportant: true,
    content: '',
  });
  const [annToDelete, setAnnToDelete] = useState<Announcement | null>(null);

  const openAddAnn = () => {
    setEditingAnn(null);
    setAnnForm({
      title: '',
      author: 'Posko Pusat',
      category: 'POSKO',
      isImportant: true,
      content: '',
    });
    setShowAnnModal(true);
  };

  const openEditAnn = (ann: Announcement) => {
    setEditingAnn(ann);
    setAnnForm({
      title: ann.title,
      author: ann.author,
      category: ann.category,
      isImportant: Boolean(ann.isImportant),
      content: ann.content,
    });
    setShowAnnModal(true);
  };

  const handleSaveAnn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annForm.title.trim() || !annForm.content.trim()) return;
    if (editingAnn) {
      tkaStore.updateAnnouncement(editingAnn.id, {
        title: annForm.title.trim(),
        author: annForm.author.trim() || 'Posko Pusat',
        category: annForm.category,
        isImportant: annForm.isImportant,
        content: annForm.content.trim(),
      });
      showToast('Pengumuman diperbarui.');
    } else {
      tkaStore.addAnnouncement({
        title: annForm.title.trim(),
        author: annForm.author.trim() || 'Posko Pusat',
        category: annForm.category,
        isImportant: annForm.isImportant,
        content: annForm.content.trim(),
        date: new Date()
          .toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' })
          .replace(/\//g, '-'),
        time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      });
      showToast('Pengumuman baru diterbitkan.');
    }
    setAnnouncements(tkaStore.getAnnouncements());
    setShowAnnModal(false);
  };

  const filteredAnnouncements = announcements.filter((a) => {
    const matchCat = annCatFilter === 'all' || a.category === annCatFilter;
    const matchSearch =
      a.title.toLowerCase().includes(annSearch.toLowerCase()) ||
      a.content.toLowerCase().includes(annSearch.toLowerCase());
    return matchCat && matchSearch;
  });

  // =========================================================================
  // TAB 2: PANDUAN DAN BANTUAN
  // =========================================================================
  const [guideAudience, setGuideAudience] = useState<string>('all');
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [editingGuide, setEditingGuide] = useState<GuideDocumentItem | null>(null);
  const [guideForm, setGuideForm] = useState({
    title: '',
    audience: 'Semua' as GuideDocumentItem['audience'],
    category: 'SOP Ujian' as GuideDocumentItem['category'],
    summary: '',
    stepsText: '',
  });

  const openAddGuide = () => {
    setEditingGuide(null);
    setGuideForm({
      title: '',
      audience: 'Semua',
      category: 'SOP Ujian',
      summary: '',
      stepsText: '',
    });
    setShowGuideModal(true);
  };

  const openEditGuide = (doc: GuideDocumentItem) => {
    setEditingGuide(doc);
    setGuideForm({
      title: doc.title,
      audience: doc.audience,
      category: doc.category,
      summary: doc.summary,
      stepsText: doc.steps.join('\n'),
    });
    setShowGuideModal(true);
  };

  const handleSaveGuide = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guideForm.title.trim() || !guideForm.summary.trim()) return;
    const doc: GuideDocumentItem = {
      id: editingGuide ? editingGuide.id : `guide-${generateUuid().slice(0, 8)}`,
      title: guideForm.title.trim(),
      audience: guideForm.audience,
      category: guideForm.category,
      summary: guideForm.summary.trim(),
      steps: guideForm.stepsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      updated_at: new Date().toISOString(),
    };
    setGuides(tkaStore.saveGuideDocument(doc));
    setShowGuideModal(false);
    showToast(`Panduan "${doc.title}" disimpan.`);
  };

  const filteredGuides = guides.filter(
    (g) => guideAudience === 'all' || g.audience === guideAudience
  );

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed top-16 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl border border-slate-700 text-xs font-semibold flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header & Subtabs */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 tracking-tight">
            Informasi dan Pengumuman
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Publikasi pengumuman resmi, dokumentasi panduan operasional, dan posko tiket bantuan sekolah.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          <button
            onClick={() => handleTabChange('pengumuman')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              activeSubTab === 'pengumuman'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>Pengumuman</span>
          </button>
          <button
            onClick={() => handleTabChange('panduan_bantuan')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              activeSubTab === 'panduan_bantuan'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Panduan dan Bantuan</span>
          </button>
          <button
            onClick={() => handleTabChange('tiket_bantuan')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              activeSubTab === 'tiket_bantuan'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Ticket className="w-3.5 h-3.5" />
            <span>Tiket Bantuan Sekolah</span>
          </button>
        </div>
      </div>

      {/* TAB 1: PENGUMUMAN */}
      {activeSubTab === 'pengumuman' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={annSearch}
                  onChange={(e) => setAnnSearch(e.target.value)}
                  placeholder="Cari judul atau isi pengumuman..."
                  className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <select
                value={annCatFilter}
                onChange={(e) => setAnnCatFilter(e.target.value as any)}
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="all">Semua Kategori</option>
                <option value="POSKO">Posko Pusat</option>
                <option value="TEKNIS">Teknis</option>
                <option value="INFO">Informasi Umum</option>
              </select>
            </div>

            <button
              onClick={openAddAnn}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Terbitkan Pengumuman</span>
            </button>
          </div>

          {filteredAnnouncements.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl text-xs text-slate-500">
              Belum ada pengumuman yang diterbitkan. Klik "Terbitkan Pengumuman" untuk membuat pengumuman baru.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredAnnouncements.map((ann) => (
                <div
                  key={ann.id}
                  className="p-4 rounded-xl border border-slate-200 space-y-2 text-xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{ann.title}</h3>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {ann.author} · {ann.category} · {ann.date} {ann.time}
                        {ann.isImportant ? ' · Prioritas Tinggi' : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => openEditAnn(ann)}
                        className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded"
                        title="Edit Pengumuman"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setAnnToDelete(ann)}
                        className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded"
                        title="Hapus Pengumuman"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-slate-700 leading-relaxed whitespace-pre-line">{ann.content}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PANDUAN DAN BANTUAN */}
      {activeSubTab === 'panduan_bantuan' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Panduan Teknis & SOP Operasional</h2>
              <p className="text-xs text-slate-500">
                Referensi prosedur resmi untuk Admin Sekolah, Proktor, dan Peserta Ujian.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={guideAudience}
                onChange={(e) => setGuideAudience(e.target.value)}
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="all">Semua Sasaran</option>
                <option value="Admin Sekolah">Admin Sekolah</option>
                <option value="Proktor">Proktor</option>
                <option value="Peserta">Peserta</option>
              </select>
              <button
                onClick={openAddGuide}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Panduan</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredGuides.map((doc) => (
              <div
                key={doc.id}
                className="p-4 rounded-xl border border-slate-200 space-y-2.5 text-xs flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{doc.title}</h3>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {doc.category} · Sasaran: {doc.audience}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => openEditGuide(doc)}
                        className="p-1 text-slate-400 hover:text-blue-600"
                        title="Edit Panduan"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          setGuides(tkaStore.deleteGuideDocument(doc.id));
                          showToast('Panduan dihapus.');
                        }}
                        className="p-1 text-slate-400 hover:text-rose-600"
                        title="Hapus Panduan"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-slate-600">{doc.summary}</p>
                  {doc.steps.length > 0 && (
                    <ol className="list-decimal pl-4 space-y-1 text-slate-700 pt-1">
                      {doc.steps.map((st, idx) => (
                        <li key={idx}>{st}</li>
                      ))}
                    </ol>
                  )}
                </div>
                <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-400 font-mono">
                  Diperbarui {new Date(doc.updated_at).toLocaleDateString('id-ID')}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: TIKET BANTUAN SEKOLAH */}
      {activeSubTab === 'tiket_bantuan' && <TkaTiketBantuanView />}

      {/* MODAL FORM PENGUMUMAN */}
      {showAnnModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveAnn}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                {editingAnn ? 'Edit Pengumuman' : 'Terbitkan Pengumuman Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAnnModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block font-semibold mb-1">Judul Pengumuman *</label>
                <input
                  type="text"
                  required
                  value={annForm.title}
                  onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Penerbit</label>
                  <input
                    type="text"
                    value={annForm.author}
                    onChange={(e) => setAnnForm({ ...annForm, author: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Kategori</label>
                  <select
                    value={annForm.category}
                    onChange={(e) =>
                      setAnnForm({
                        ...annForm,
                        category: e.target.value as Announcement['category'],
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="POSKO">Posko Pusat</option>
                    <option value="TEKNIS">Teknis</option>
                    <option value="INFO">Informasi Umum</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Isi Pengumuman *</label>
                <textarea
                  rows={5}
                  required
                  value={annForm.content}
                  onChange={(e) => setAnnForm({ ...annForm, content: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <label className="flex items-center gap-2 font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={annForm.isImportant}
                  onChange={(e) => setAnnForm({ ...annForm, isImportant: e.target.checked })}
                />
                <span>Tandai sebagai Pengumuman Prioritas</span>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAnnModal(false)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold"
              >
                Simpan Pengumuman
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL HAPUS PENGUMUMAN */}
      {annToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full p-6 space-y-4 text-xs">
            <div className="flex items-center gap-2 text-rose-600">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="text-sm font-bold text-slate-900">Hapus Pengumuman?</h3>
            </div>
            <p className="text-slate-600">{annToDelete.title}</p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setAnnToDelete(null)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg font-semibold"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  tkaStore.deleteAnnouncement(annToDelete.id);
                  setAnnouncements(tkaStore.getAnnouncements());
                  setAnnToDelete(null);
                  showToast('Pengumuman dihapus.');
                }}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL FORM PANDUAN */}
      {showGuideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveGuide}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                {editingGuide ? 'Edit Panduan' : 'Tambah Panduan Teknis'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block font-semibold mb-1">Judul Panduan *</label>
                <input
                  type="text"
                  required
                  value={guideForm.title}
                  onChange={(e) => setGuideForm({ ...guideForm, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Sasaran</label>
                  <select
                    value={guideForm.audience}
                    onChange={(e) =>
                      setGuideForm({
                        ...guideForm,
                        audience: e.target.value as GuideDocumentItem['audience'],
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Semua">Semua</option>
                    <option value="Admin Sekolah">Admin Sekolah</option>
                    <option value="Proktor">Proktor</option>
                    <option value="Peserta">Peserta</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Kategori</label>
                  <select
                    value={guideForm.category}
                    onChange={(e) =>
                      setGuideForm({
                        ...guideForm,
                        category: e.target.value as GuideDocumentItem['category'],
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="SOP Ujian">SOP Ujian</option>
                    <option value="Teknis Proktor">Teknis Proktor</option>
                    <option value="Panduan Soal & AI">Panduan Soal & AI</option>
                    <option value="Keamanan">Keamanan</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Ringkasan *</label>
                <input
                  type="text"
                  required
                  value={guideForm.summary}
                  onChange={(e) => setGuideForm({ ...guideForm, summary: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">
                  Langkah-langkah (satu langkah per baris)
                </label>
                <textarea
                  rows={4}
                  value={guideForm.stepsText}
                  onChange={(e) => setGuideForm({ ...guideForm, stepsText: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold"
              >
                Simpan Panduan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

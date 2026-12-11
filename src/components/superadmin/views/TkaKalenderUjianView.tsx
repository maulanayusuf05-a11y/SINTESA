import React, { useState, useEffect } from 'react';
import { tkaStore } from '../../../lib/tkaStore';
import { tenantStore, generateUuid } from '../../../lib/supabase';
import { ExamPeriod, AcademicCalendarEvent } from '../../../types/tka';
import { TkaManajemenUjianView } from './TkaManajemenUjianView';
import {
  CalendarRange,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  X,
  CheckCircle,
  Clock,
} from 'lucide-react';

interface TkaKalenderUjianViewProps {
  subTab?: string;
  onNavigate?: (sub: string) => void;
  hideTopBar?: boolean;
}

export const TkaKalenderUjianView: React.FC<TkaKalenderUjianViewProps> = ({
  subTab = 'periode_ujian',
  onNavigate,
  hideTopBar = false,
}) => {
  const normalizeSubTab = (tab?: string) => {
    if (tab === 'kalender_akademik') return 'kalender_akademik';
    return 'periode_ujian';
  };

  const [activeSubTab, setActiveSubTab] = useState<string>(normalizeSubTab(subTab));

  useEffect(() => {
    setActiveSubTab(normalizeSubTab(subTab));
  }, [subTab]);

  const handleTabChange = (tab: string) => {
    setActiveSubTab(tab);
    if (onNavigate) onNavigate(tab);
  };

  const [periods] = useState<ExamPeriod[]>(() => tkaStore.getExamPeriods());
  const [events, setEvents] = useState<AcademicCalendarEvent[]>(() =>
    tkaStore.getAcademicCalendarEvents()
  );
  const [exams] = useState(() => tenantStore.getExams());

  // Calendar Month State
  const [currentMonth, setCurrentMonth] = useState<Date>(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  // Add Agenda Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [evtTitle, setEvtTitle] = useState('');
  const [evtCategory, setEvtCategory] =
    useState<AcademicCalendarEvent['category']>('UJIAN');
  const [evtStart, setEvtStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [evtEnd, setEvtEnd] = useState(() => new Date().toISOString().slice(0, 10));
  const [evtDesc, setEvtDesc] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evtTitle.trim()) return;
    const newEvt: AcademicCalendarEvent = {
      id: `cal-${generateUuid().slice(0, 8)}`,
      title: evtTitle.trim(),
      category: evtCategory,
      start_date: evtStart,
      end_date: evtEnd >= evtStart ? evtEnd : evtStart,
      description: evtDesc.trim() || undefined,
      created_at: new Date().toISOString(),
    };
    setEvents(tkaStore.saveAcademicCalendarEvent(newEvt));
    setShowAddModal(false);
    setEvtTitle('');
    setEvtDesc('');
    showToast(`Agenda "${newEvt.title}" berhasil ditambahkan ke Kalender Akademik Ujian.`);
  };

  const handleDeleteEvent = (id: string) => {
    setEvents(tkaStore.deleteAcademicCalendarEvent(id));
    showToast('Agenda kalender dihapus.');
  };

  // Calendar Grid Helpers
  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOffset = new Date(year, month, 1).getDay(); // 0=Sun..6=Sat

  const combinedRanges = [
    ...tkaStore.getExamPeriods().map((p) => ({
      id: p.id,
      title: p.name,
      category: 'PERIODE' as const,
      start_date: p.start_date,
      end_date: p.end_date,
      meta: `${p.academic_year} · ${p.semester}`,
    })),
    ...events.map((e) => ({
      id: e.id,
      title: e.title,
      category: e.category,
      start_date: e.start_date,
      end_date: e.end_date,
      meta: e.description || e.category,
    })),
  ];

  const getEventsForDate = (isoDate: string) => {
    return combinedRanges.filter((r) => isoDate >= r.start_date && isoDate <= r.end_date);
  };

  const monthTitle = currentMonth.toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed top-16 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl border border-slate-700 text-xs font-semibold flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header & Subtab Navigation */}
      {!hideTopBar && (
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">Kalender Ujian</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Penjadwalan periode pelaksanaan ujian dan kalender akademik asesmen nasional.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              onClick={() => handleTabChange('periode_ujian')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                activeSubTab === 'periode_ujian'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarRange className="w-3.5 h-3.5" />
              <span>Periode Ujian</span>
            </button>
            <button
              onClick={() => handleTabChange('kalender_akademik')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                activeSubTab === 'kalender_akademik'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>Kalender Akademik Ujian</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: PERIODE UJIAN */}
      {activeSubTab === 'periode_ujian' && (
        <TkaManajemenUjianView subTab="periode_ujian" hideTopBar />
      )}

      {/* TAB 2: KALENDER AKADEMIK UJIAN */}
      {activeSubTab === 'kalender_akademik' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Calendar Grid (8 cols) */}
          <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentMonth(new Date(year, month - 1, 1))}
                  className="p-1.5 border border-slate-300 rounded-lg hover:bg-slate-50"
                  title="Bulan Sebelumnya"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <h2 className="text-sm font-bold text-slate-900 capitalize min-w-[150px] text-center">
                  {monthTitle}
                </h2>
                <button
                  onClick={() => setCurrentMonth(new Date(year, month + 1, 1))}
                  className="p-1.5 border border-slate-300 rounded-lg hover:bg-slate-50"
                  title="Bulan Berikutnya"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    const now = new Date();
                    setCurrentMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                  }}
                  className="px-2.5 py-1 text-xs font-semibold border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Hari Ini
                </button>
              </div>

              <button
                onClick={() => setShowAddModal(true)}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Agenda</span>
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-slate-500 pb-1">
              {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 text-xs">
              {Array.from({ length: firstDayOffset }).map((_, idx) => (
                <div key={`empty-${idx}`} className="min-h-[76px] bg-slate-50/50 rounded-lg" />
              ))}

              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const day = idx + 1;
                const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(
                  2,
                  '0'
                )}`;
                const dayEvents = getEventsForDate(iso);
                const isToday = iso === todayIso;

                return (
                  <div
                    key={iso}
                    className={`min-h-[76px] p-1.5 rounded-lg border text-left transition ${
                      isToday
                        ? 'border-blue-500 bg-blue-50/40'
                        : 'border-slate-200/80 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div
                      className={`text-[11px] font-mono tabular-nums font-bold mb-1 ${
                        isToday ? 'text-blue-700' : 'text-slate-700'
                      }`}
                    >
                      {day}
                    </div>
                    <div className="space-y-0.5">
                      {dayEvents.slice(0, 2).map((ev) => (
                        <div
                          key={ev.id}
                          className={`px-1 py-0.5 rounded text-[10px] font-medium truncate ${
                            ev.category === 'PERIODE'
                              ? 'bg-blue-100 text-blue-800'
                              : ev.category === 'SIMULASI'
                              ? 'bg-amber-100 text-amber-800'
                              : ev.category === 'LIBUR'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                          title={ev.title}
                        >
                          {ev.title}
                        </div>
                      ))}
                      {dayEvents.length > 2 && (
                        <div className="text-[10px] text-slate-400 font-mono">
                          +{dayEvents.length - 2} lagi
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Panel: Agenda List & Summary (4 cols) */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">Agenda & Periode Terdaftar</h3>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {combinedRanges.length} item
                </span>
              </div>

              {combinedRanges.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Belum ada agenda kalender atau periode ujian.
                </div>
              ) : (
                <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                  {combinedRanges.map((item) => {
                    const isCustomEvent = item.category !== 'PERIODE';
                    return (
                      <div
                        key={item.id}
                        className="p-3 rounded-lg border border-slate-200 text-xs space-y-1"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-bold text-slate-900">{item.title}</div>
                          {isCustomEvent && (
                            <button
                              onClick={() => handleDeleteEvent(item.id)}
                              className="text-slate-400 hover:text-rose-600 p-0.5"
                              title="Hapus Agenda"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-blue-700 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>
                            {item.start_date} s/d {item.end_date}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500">{item.meta}</div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                Total paket ujian sekolah terdaftar di platform:{' '}
                <strong className="font-mono tabular-nums text-slate-800">{exams.length}</strong>{' '}
                ujian ({periods.length} periode pusat).
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH AGENDA */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleAddEvent}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">Tambah Agenda Kalender Akademik</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block font-semibold mb-1">Judul Agenda *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Gladi Bersih Asesmen Nasional"
                  value={evtTitle}
                  onChange={(e) => setEvtTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Kategori</label>
                <select
                  value={evtCategory}
                  onChange={(e) =>
                    setEvtCategory(e.target.value as AcademicCalendarEvent['category'])
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="UJIAN">Pelaksanaan Ujian</option>
                  <option value="SIMULASI">Simulasi / Gladi</option>
                  <option value="SINKRONISASI">Sinkronisasi Data & Token</option>
                  <option value="LIBUR">Hari Libur Akademik</option>
                  <option value="LAINNYA">Agenda Lainnya</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Tanggal Mulai</label>
                  <input
                    type="date"
                    required
                    value={evtStart}
                    onChange={(e) => setEvtStart(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tanggal Selesai</label>
                  <input
                    type="date"
                    required
                    value={evtEnd}
                    onChange={(e) => setEvtEnd(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Keterangan (Opsional)</label>
                <textarea
                  rows={2}
                  value={evtDesc}
                  onChange={(e) => setEvtDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold"
              >
                Simpan Agenda
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

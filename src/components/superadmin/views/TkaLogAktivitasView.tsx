import React, { useState, useEffect } from 'react';
import { tenantStore } from '../../../lib/supabase';
import { AuditLog, School } from '../../../types/database';
import {
  LogIn,
  Activity,
  Database,
  Search,
  Download,
  RefreshCw,
} from 'lucide-react';

interface TkaLogAktivitasViewProps {
  subTab?: string;
  onNavigate?: (sub: string) => void;
  hideTopBar?: boolean;
}

const LOGIN_ACTIONS = [
  'LOGIN',
  'LOGOUT',
  'REGISTER',
  'REGISTER_SCHOOL',
  'CHANGE_PASSWORD',
  'RESET_PASSWORD',
  'RESET_LOGIN',
];

const DATA_MUTATION_PREFIXES = ['CREATE_', 'UPDATE_', 'DELETE_', 'SAVE_', 'IMPORT_', 'APPROVE_', 'REJECT_'];

export const TkaLogAktivitasView: React.FC<TkaLogAktivitasViewProps> = ({
  subTab = 'log_login',
  onNavigate,
  hideTopBar = false,
}) => {
  const normalizeSubTab = (tab?: string) => {
    if (tab === 'log_pengguna') return 'log_pengguna';
    if (tab === 'log_perubahan_data') return 'log_perubahan_data';
    return 'log_login';
  };

  const [activeSubTab, setActiveSubTab] = useState<string>(normalizeSubTab(subTab));

  useEffect(() => {
    setActiveSubTab(normalizeSubTab(subTab));
  }, [subTab]);

  const handleTabChange = (tab: string) => {
    setActiveSubTab(tab);
    if (onNavigate) onNavigate(tab);
  };

  const [logs, setLogs] = useState<AuditLog[]>(() => tenantStore.getAuditLogs());
  const [schools] = useState<School[]>(() => tenantStore.getSchools());
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [schoolFilter, setSchoolFilter] = useState<string>('all');

  const classifyLogs = (all: AuditLog[]) => {
    if (activeSubTab === 'log_login') {
      return all.filter((l) => LOGIN_ACTIONS.some((a) => l.action.toUpperCase().includes(a)));
    }
    if (activeSubTab === 'log_perubahan_data') {
      return all.filter((l) =>
        DATA_MUTATION_PREFIXES.some((p) => l.action.toUpperCase().startsWith(p))
      );
    }
    return all;
  };

  const tabLogs = classifyLogs(logs).filter((l) => {
    const matchRole = roleFilter === 'all' || l.user_role === roleFilter;
    const matchSchool =
      schoolFilter === 'all' ||
      (schoolFilter === 'pusat' ? !l.school_id : l.school_id === schoolFilter);
    const detailsText = l.details ? JSON.stringify(l.details).toLowerCase() : '';
    const matchSearch =
      l.user_email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.entity_type.toLowerCase().includes(searchTerm.toLowerCase()) ||
      detailsText.includes(searchTerm.toLowerCase());
    return matchRole && matchSchool && matchSearch;
  });

  const handleExportCsv = () => {
    const header = 'Waktu,Pengguna,Peran,Sekolah,Aksi,Entitas,Rincian';
    const rows = tabLogs.map((l) => {
      const schName = l.school_id
        ? schools.find((s) => s.id === l.school_id)?.name || l.school_id
        : 'Pusat';
      const detailStr = l.details ? JSON.stringify(l.details).replace(/"/g, '""') : '-';
      return `"${l.created_at}","${l.user_email}","${l.user_role}","${schName}","${l.action}","${l.entity_type}","${detailStr}"`;
    });
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeSubTab}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Header & Subtabs */}
      {!hideTopBar && (
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">Log Aktivitas</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Rekaman jejak autentikasi, aktivitas operasional pengguna, dan audit perubahan data.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            <button
              onClick={() => handleTabChange('log_login')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                activeSubTab === 'log_login'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Log Login</span>
            </button>
            <button
              onClick={() => handleTabChange('log_pengguna')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                activeSubTab === 'log_pengguna'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Log Aktivitas Pengguna</span>
            </button>
            <button
              onClick={() => handleTabChange('log_perubahan_data')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                activeSubTab === 'log_perubahan_data'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>Log Perubahan Data</span>
            </button>
          </div>
        </div>
      )}

      {/* Filter & Table */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari email, aksi, entitas, atau detail..."
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg w-full"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Semua Peran</option>
              <option value="super_admin">Super Admin</option>
              <option value="school_admin">Admin Sekolah</option>
              <option value="proctor">Proktor</option>
              <option value="student">Peserta</option>
            </select>

            <select
              value={schoolFilter}
              onChange={(e) => setSchoolFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Semua Sumber</option>
              <option value="pusat">Pusat (Global)</option>
              {schools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setLogs(tenantStore.getAuditLogs())}
              className="p-1.5 border border-slate-300 rounded-lg hover:bg-slate-50 text-slate-600"
              title="Muat Ulang Log"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              onClick={handleExportCsv}
              className="px-3 py-1.5 border border-slate-300 hover:bg-slate-50 rounded-lg text-xs font-semibold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor CSV</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-y border-slate-200">
              <tr>
                <th className="py-2.5 px-3">Waktu</th>
                <th className="py-2.5 px-3">Pengguna & Peran</th>
                <th className="py-2.5 px-3">Sekolah</th>
                <th className="py-2.5 px-3">Aksi</th>
                <th className="py-2.5 px-3">Entitas</th>
                <th className="py-2.5 px-3">Rincian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tabLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    Belum ada catatan log pada kategori dan filter ini.
                  </td>
                </tr>
              ) : (
                tabLogs.slice(0, 150).map((log) => {
                  const schName = log.school_id
                    ? schools.find((s) => s.id === log.school_id)?.name || log.school_id
                    : 'Pusat (Global)';
                  return (
                    <tr key={log.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {new Date(log.created_at).toLocaleString('id-ID')}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-mono font-semibold text-slate-900">
                          {log.user_email}
                        </div>
                        <div className="text-[11px] text-slate-500">{log.user_role}</div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{schName}</td>
                      <td className="py-2.5 px-3 font-mono font-bold text-blue-700 whitespace-nowrap">
                        {log.action}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                        {log.entity_type}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 max-w-xs truncate">
                        {log.details ? JSON.stringify(log.details) : '-'}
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

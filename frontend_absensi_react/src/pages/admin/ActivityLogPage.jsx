import { useState, useEffect, useCallback } from 'react';
import AppLayout from '../../components/AppLayout';
import activityLogService from '../../api/activityLogService';

const ROLE_LABELS = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  atasan: 'Atasan',
};

const MODULES = [
  'Karyawan',
  'Divisi',
  'Kantor',
  'Shift',
  'Hari Libur',
  'Dashboard User',
  'Pengajuan',
  'Kehadiran',
  'Pengaturan',
];

function formatDate(isoStr) {
  if (!isoStr) return '-';
  return new Date(isoStr).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  });
}

function formatTime(isoStr) {
  if (!isoStr) return '-';
  const time = new Date(isoStr).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  });
  return `${time.replace('.', ':')} WIB`;
}

export default function ActivityLogPage() {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedModule, setSelectedModule] = useState('');

  const fetchLogs = useCallback(
    async (page = 1) => {
      setLoading(true);
      setError(null);
      try {
        const params = { page, per_page: 15 };
        if (search) params.search = search;
        if (selectedDate) params.date = selectedDate;
        if (selectedModule) params.module = selectedModule;

        const res = await activityLogService.getActivityLogs(params);
        setLogs(res.data?.data || []);
        if (res.data?.pagination) setPagination(res.data.pagination);
      } catch (err) {
        setError(err.response?.data?.message || 'Gagal memuat riwayat aktivitas.');
      } finally {
        setLoading(false);
      }
    },
    [search, selectedDate, selectedModule]
  );

  useEffect(() => {
    const timer = setTimeout(() => fetchLogs(1), 200);
    return () => clearTimeout(timer);
  }, [fetchLogs]);

  return (
    <AppLayout title="Riwayat Aktivitas">
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Riwayat Aktivitas</h1>
          <p className="text-xs text-slate-500 mt-1">
            Catatan perubahan data, persetujuan, impor, dan ekspor oleh pengguna dashboard (Super Admin, Admin, dan Atasan).
          </p>
        </div>

        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center justify-between">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)} className="font-bold ml-2">
              ✕
            </button>
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
          {/* Toolbar Filter */}
          <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
              <div className="relative w-full sm:w-72">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <circle cx="11" cy="11" r="8" strokeWidth="2" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </span>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama user atau konten..."
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                {selectedDate && (
                  <button
                    type="button"
                    onClick={() => setSelectedDate('')}
                    className="px-2.5 py-2 text-xs text-slate-500 hover:text-slate-800 bg-slate-100 rounded-xl cursor-pointer"
                    title="Reset Tanggal"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            <div className="w-full sm:w-48">
              <select
                value={selectedModule}
                onChange={(e) => setSelectedModule(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="">Semua modul</option>
                {MODULES.map((mod) => (
                  <option key={mod} value={mod}>
                    {mod}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Tabel 6 Kolom: Tanggal, Waktu, User (Nama + Role kecil), Aktivitas, Modul, Konten */}
          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-left min-w-[780px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4 w-[13%]">Tanggal</th>
                  <th className="py-3 px-3 w-[12%]">Waktu</th>
                  <th className="py-3 px-3 w-[20%]">User</th>
                  <th className="py-3 px-3 w-[13%]">Aktivitas</th>
                  <th className="py-3 px-3 w-[14%]">Modul</th>
                  <th className="py-3 px-4 w-[28%]">Konten</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan="6" className="py-14 text-center text-slate-400">
                      Memuat riwayat aktivitas...
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-14 text-center text-slate-400">
                      Belum ada catatan aktivitas untuk filter yang dipilih.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3 px-4 font-medium text-slate-700 whitespace-nowrap">
                        {formatDate(log.created_at)}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-600 whitespace-nowrap">
                        {formatTime(log.created_at)}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900">{log.user_name}</div>
                        <div className="text-[11px] text-slate-400">
                          {ROLE_LABELS[log.user_role] || log.user_role}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-800 whitespace-nowrap">
                        {log.action}
                      </td>
                      <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                        {log.module}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{log.content}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <div>
              Menampilkan {logs.length} baris dari total {pagination.total} aktivitas
            </div>
            {pagination.last_page > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={pagination.current_page <= 1}
                  onClick={() => fetchLogs(pagination.current_page - 1)}
                  className="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  ‹
                </button>
                <span className="w-7 h-7 flex items-center justify-center rounded-lg bg-blue-600 text-white font-medium">
                  {pagination.current_page}
                </span>
                <button
                  type="button"
                  disabled={pagination.current_page >= pagination.last_page}
                  onClick={() => fetchLogs(pagination.current_page + 1)}
                  className="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  ›
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

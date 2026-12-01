import { useState, useEffect, useCallback, useMemo } from 'react';
import AppLayout from '../../components/AppLayout';
import adminApi from '../../api/admin';
import { useAuth } from '../../context/AuthContext';

const PER_PAGE = 15;

export default function DisciplineRankingPage() {
  const { user } = useAuth();
  const isAtasan = user?.role === 'atasan';

  const [selectedMonth, setSelectedMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [selectedDivision, setSelectedDivision] = useState('');
  const [search, setSearch] = useState('');
  const [sortMode, setSortMode] = useState('discipline'); // 'discipline' | 'late'

  const [divisions, setDivisions] = useState([]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (isAtasan) return;
    adminApi
      .getDivisions()
      .then((res) => setDivisions(res.data?.data || res.data || []))
      .catch(() => {});
  }, [isAtasan]);

  const fetchRankings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        month: selectedMonth,
        sort: sortMode,
      };
      if (!isAtasan && selectedDivision) params.division_id = selectedDivision;
      if (search.trim()) params.search = search.trim();

      const res = await adminApi.getMonthlyReport(params);
      setRows(res.data?.data || []);
      setPage(1);
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memuat peringkat disiplin bulanan.');
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedDivision, search, sortMode, isAtasan]);

  useEffect(() => {
    const timer = setTimeout(fetchRankings, 200);
    return () => clearTimeout(timer);
  }, [fetchRankings]);

  // Sorotan otomatis dari kumpulan data bulan terpilih
  const highlights = useMemo(() => {
    if (!rows.length) return { topDisciplined: null, topLate: null };

    const withPresence = rows.filter((r) => (r.hadir || 0) + (r.telat || 0) + (r.alpa || 0) > 0);
    const topDisciplined = [...withPresence].sort(
      (a, b) =>
        (b.discipline_rate ?? 0) - (a.discipline_rate ?? 0) ||
        (b.hadir ?? 0) - (a.hadir ?? 0) ||
        (a.total_late_minutes ?? 0) - (b.total_late_minutes ?? 0)
    )[0] || null;

    const withLate = rows.filter((r) => (r.total_late_minutes || 0) > 0 || (r.telat || 0) > 0);
    const topLate = [...withLate].sort(
      (a, b) =>
        (b.total_late_minutes ?? 0) - (a.total_late_minutes ?? 0) ||
        (b.telat ?? 0) - (a.telat ?? 0)
    )[0] || null;

    const withAlpha = rows.filter((r) => (r.alpa || 0) > 0);
    const topAlpha = [...withAlpha].sort(
      (a, b) =>
        (b.alpa ?? 0) - (a.alpa ?? 0) ||
        (b.total_late_minutes ?? 0) - (a.total_late_minutes ?? 0)
    )[0] || null;

    return { topDisciplined, topLate, topAlpha };
  }, [rows]);

  const totalPages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const paginatedRows = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const handleExport = async () => {
    setExporting(true);
    try {
      const params = { month: selectedMonth, sort: sortMode };
      if (!isAtasan && selectedDivision) params.division_id = selectedDivision;
      if (search.trim()) params.search = search.trim();

      const response = await adminApi.exportMonthlyReportCsv(params);
      const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `peringkat-disiplin-${selectedMonth}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal mengekspor laporan CSV.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <AppLayout title="Peringkat Kehadiran">
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Peringkat Kehadiran
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Evaluasi ketepatan waktu, akumulasi menit keterlambatan, dan catatan alpha pegawai per bulan.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting || loading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold shadow-2xs transition cursor-pointer disabled:opacity-50"
          >
            <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            <span>{exporting ? 'Mengekspor...' : 'Export CSV'}</span>
          </button>
        </div>

        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center justify-between">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)} className="font-bold ml-2">
              ✕
            </button>
          </div>
        )}

        {/* Highlight Ringkas Bulan Terpilih */}
        {!loading && rows.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs flex items-center justify-between gap-4">
              <div className="min-w-0">
                <span className="text-xs font-medium text-emerald-700">Disiplin Tertinggi</span>
                {highlights.topDisciplined ? (
                  <>
                    <div className="text-base font-bold text-slate-900 truncate mt-0.5">
                      {highlights.topDisciplined.name}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {highlights.topDisciplined.division_name} · {highlights.topDisciplined.hadir} hari tepat waktu
                    </div>
                  </>
                ) : (
                  <div className="text-xs text-slate-400 mt-1">Belum ada data kehadiran di bulan ini.</div>
                )}
              </div>
              {highlights.topDisciplined && (
                <div className="shrink-0 text-right tabular-nums">
                  <div className="text-2xl font-bold text-emerald-600">
                    {highlights.topDisciplined.discipline_rate}%
                  </div>
                  <div className="text-[11px] text-slate-400">Tepat waktu</div>
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs flex items-center justify-between gap-4">
              <div className="min-w-0">
                <span className="text-xs font-medium text-amber-700">Keterlambatan Tertinggi</span>
                {highlights.topLate ? (
                  <>
                    <div className="text-base font-bold text-slate-900 truncate mt-0.5">
                      {highlights.topLate.name}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {highlights.topLate.division_name} · {highlights.topLate.telat}x terlambat
                    </div>
                  </>
                ) : (
                  <div className="text-xs text-slate-500 mt-1">Tidak ada keterlambatan tercatat di bulan ini.</div>
                )}
              </div>
              {highlights.topLate && (
                <div className="shrink-0 text-right tabular-nums">
                  <div className="text-2xl font-bold text-amber-600">
                    {highlights.topLate.total_late_minutes} <span className="text-xs font-semibold">mnt</span>
                  </div>
                  <div className="text-[11px] text-slate-400">Total telat</div>
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs flex items-center justify-between gap-4">
              <div className="min-w-0">
                <span className="text-xs font-medium text-rose-700">Alpha Tertinggi</span>
                {highlights.topAlpha ? (
                  <>
                    <div className="text-base font-bold text-slate-900 truncate mt-0.5">
                      {highlights.topAlpha.name}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {highlights.topAlpha.division_name} · {highlights.topAlpha.alpa} hari alpha
                    </div>
                  </>
                ) : (
                  <div className="text-xs text-slate-500 mt-1">Tidak ada alpha tercatat di bulan ini.</div>
                )}
              </div>
              {highlights.topAlpha && (
                <div className="shrink-0 text-right tabular-nums">
                  <div className="text-2xl font-bold text-rose-600">
                    {highlights.topAlpha.alpa} <span className="text-xs font-semibold">hari</span>
                  </div>
                  <div className="text-[11px] text-slate-400">Total alpha</div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tabel Peringkat */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Mode Switcher */}
            <div className="inline-flex bg-slate-100 p-1 rounded-xl self-start">
              <button
                type="button"
                onClick={() => setSortMode('discipline')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  sortMode === 'discipline'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Paling Disiplin
              </button>
              <button
                type="button"
                onClick={() => setSortMode('late')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  sortMode === 'late'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Keterlambatan Tertinggi
              </button>
            </div>

            {/* Filters */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative w-full sm:w-60">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <circle cx="11" cy="11" r="8" strokeWidth="2" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </span>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama atau NIK..."
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />

              {!isAtasan && (
                <select
                  value={selectedDivision}
                  onChange={(e) => setSelectedDivision(e.target.value)}
                  className="px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  <option value="">Semua Divisi</option>
                  {divisions.map((div) => (
                    <option key={div.id} value={div.id}>
                      {div.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/70 border-b border-slate-100 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4 w-16">Rank</th>
                  <th className="py-3 px-4">Karyawan</th>
                  <th className="py-3 px-4">Divisi</th>
                  <th className="py-3 px-4 text-right">Disiplin</th>
                  <th className="py-3 px-4 text-right">Tepat Waktu</th>
                  <th className="py-3 px-4 text-right">Terlambat</th>
                  <th className="py-3 px-4 text-right">Alpha</th>
                  <th className="py-3 px-4 text-right">Sakit / Cuti / Dinas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {loading ? (
                  <tr>
                    <td colSpan="8" className="py-12 text-center text-slate-400 text-xs">
                      Memuat peringkat disiplin...
                    </td>
                  </tr>
                ) : paginatedRows.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="py-12 text-center text-slate-400 text-xs">
                      Belum ada data pegawai pada filter yang dipilih.
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((row, idx) => {
                    const rank = (page - 1) * PER_PAGE + idx + 1;
                    const rate = row.discipline_rate ?? 0;
                    const rateTone =
                      rate >= 90
                        ? 'text-emerald-700 bg-emerald-50'
                        : rate >= 70
                        ? 'text-amber-700 bg-amber-50'
                        : 'text-rose-700 bg-rose-50';

                    return (
                      <tr key={row.user_id} className="hover:bg-slate-50/60 transition">
                        <td className="py-3.5 px-4 tabular-nums font-bold text-slate-700">
                          {rank}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900">{row.name}</div>
                          <div className="text-[11px] text-slate-400">{row.employee_id}</div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 text-xs">
                          {row.division_name}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums">
                          <span className={`inline-block px-2 py-0.5 rounded-md text-xs font-semibold ${rateTone}`}>
                            {rate}%
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums font-medium text-slate-800">
                          {row.hadir} hari
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums">
                          {row.telat > 0 || row.total_late_minutes > 0 ? (
                            <span className="font-medium text-amber-700">
                              {row.telat}x ({row.total_late_minutes} mnt)
                            </span>
                          ) : (
                            <span className="text-slate-400">0</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums">
                          {row.alpa > 0 ? (
                            <span className="font-semibold text-rose-600">{row.alpa}</span>
                          ) : (
                            <span className="text-slate-400">0</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-xs text-slate-500">
                          {row.sakit} / {row.cuti} / {row.dinas}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Footer & Pagination */}
          {!loading && rows.length > 0 && (
            <div className="px-4 sm:px-5 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>
                Menampilkan {(page - 1) * PER_PAGE + 1}–{Math.min(page * PER_PAGE, rows.length)} dari {rows.length} pegawai
              </span>
              {totalPages > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="px-2.5 py-1 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    Sebelumnya
                  </button>
                  <span className="px-2 font-medium text-slate-700">
                    {page} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="px-2.5 py-1 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    Berikutnya
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}

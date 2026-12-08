import React from 'react';
import { useNavigate } from 'react-router-dom';
import AppLayout from '../../components/AppLayout';
import useDashboard from '../../hooks/useDashboard';
import { useAuth } from '../../context/AuthContext';

export const DashboardPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    summary,
    loading,
    error,
    date,
    setDate,
    divisionId,
    setDivisionId,
    divisions,
  } = useDashboard();

  const isAtasan = user?.role === 'atasan';

  // Format tanggal ke Bahasa Indonesia (Contoh: Rabu 11 November 2026)
  const formatIndonesianDate = (dateString) => {
    if (!dateString) return '';
    try {
      const d = new Date(dateString + 'T00:00:00');
      return d.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    } catch {
      return dateString;
    }
  };

  const actionCenter = summary?.action_center || {
    perizinan: { pending: 0, total: 0, processed: 0 },
    presensi_manual: { count: 0, hadir_count: 0 },
    belum_absen_pulang: { count: 0, hadir_count: 0 },
    usulan_koreksi: { pending: 0, total: 0, processed: 0 },
  };

  const kpi = summary?.kpi || {
    alpha: 0,
    hadir: 0,
    terlambat: 0,
    cuti: 0,
    sakit: 0,
    dinas: 0,
    total_aktif: 0,
  };

  const annualChart = summary?.annual_chart || [];
  const employeeStatus = summary?.employee_status || {
    total_aktif: 0,
    tetap: 0,
    kontrak: 0,
    persen_tetap: 0,
    persen_kontrak: 0,
  };

  const currentYear = date ? new Date(date).getFullYear() : new Date().getFullYear();

  // Y-axis grid scale (0 s/d 80)
  const yAxisTicks = [80, 70, 60, 50, 40, 30, 20, 10, 0];
  const maxY = 80;

  return (
    <AppLayout title="Beranda">
      <div className="space-y-4">
        {/* Header Judul Halaman */}
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          Beranda
        </h1>

        {/* Filter Toolbar (Date Picker & Dropdown Divisi) */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Filter Tanggal */}
          <div className="relative inline-flex items-center">
            <input
              type="date"
              id="dashboard-date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="sr-only"
            />
            <label
              htmlFor="dashboard-date"
              className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs sm:text-[13px] font-medium text-slate-700 shadow-2xs hover:border-slate-400 hover:bg-slate-50 cursor-pointer transition-all"
            >
              <span>{formatIndonesianDate(date)}</span>
              <svg className="w-3.5 h-3.5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <rect x="3" y="4" width="18" height="18" rx="2" strokeWidth="2" />
                <line x1="16" y1="2" x2="16" y2="6" strokeWidth="2" strokeLinecap="round" />
                <line x1="8" y1="2" x2="8" y2="6" strokeWidth="2" strokeLinecap="round" />
                <line x1="3" y1="10" x2="21" y2="10" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </label>
          </div>

          {/* Filter Divisi (hanya Super Admin / Admin; Atasan tampilkan badge divisi) */}
          {!isAtasan ? (
            <div className="relative">
              <select
                value={divisionId}
                onChange={(e) => setDivisionId(e.target.value)}
                className="appearance-none bg-white border border-slate-300 rounded-lg px-3 py-1.5 pr-8 text-xs sm:text-[13px] font-medium text-slate-700 shadow-2xs outline-none transition-all hover:border-slate-400 cursor-pointer"
              >
                <option value="">Semua divisi</option>
                {divisions.map((div) => (
                  <option key={div.id} value={div.id}>
                    {div.name}
                  </option>
                ))}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-slate-400">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>
          ) : (
            user?.division?.name && (
              <span className="inline-flex items-center px-3 py-1.5 bg-slate-100 border border-slate-200 rounded-lg text-xs sm:text-[13px] font-medium text-slate-600">
                Divisi {user.division.name}
              </span>
            )
          )}
        </div>

        {/* Error Alert */}
        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <svg className="w-4 h-4 text-rose-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>{error}</span>
          </div>
        )}

        {/* ======================================================== */}
        {/* SECTION 1: INFORMASI PERLU DITINJAU (2x2 Card Grid)       */}
        {/* Sesuai Gambar Halaman_Beranda.png                        */}
        {/* ======================================================== */}
        <section className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-2xs">
          <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight mb-3.5">
            Informasi perlu ditinjau
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {/* Card 1: Perizinan Karyawan */}
            <div className="p-4 rounded-xl border border-sky-100 bg-[#edf5fd]/70 flex items-start gap-3.5 transition-all hover:shadow-2xs">
              <div className="w-9 h-9 rounded-full bg-[#fef5e7] border-2 border-[#f7cb73] text-[#e59b20] flex items-center justify-center font-bold text-base shrink-0">
                !
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-slate-800 text-xs sm:text-[13px]">
                  Perizinan Karyawan
                </h3>
                <div className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight my-0.5">
                  {actionCenter.perizinan.pending}/{actionCenter.perizinan.total}
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed mb-2.5">
                  {actionCenter.perizinan.processed} dari {actionCenter.perizinan.total} perizinan sakit, cuti dan kegiatan dinas sudah dikonfirmasi
                </p>
                <button
                  onClick={() => navigate('/admin/pengajuan')}
                  className="px-3 py-1 bg-[#0070eb] hover:bg-blue-700 text-white font-medium rounded-md text-xs shadow-2xs transition-colors"
                >
                  Periksa Pengajuan
                </button>
              </div>
            </div>

            {/* Card 2: Presensi Manual */}
            <div className="p-4 rounded-xl border border-sky-100 bg-[#edf5fd]/70 flex items-start gap-3.5 transition-all hover:shadow-2xs">
              <div className="w-9 h-9 rounded-full bg-[#fef5e7] border-2 border-[#f7cb73] text-[#e59b20] flex items-center justify-center shrink-0">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-slate-800 text-xs sm:text-[13px]">
                  Presensi Manual
                </h3>
                <div className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight my-0.5">
                  {actionCenter.presensi_manual.count}/{actionCenter.presensi_manual.hadir_count}
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed mb-2.5">
                  {actionCenter.presensi_manual.count} dari {actionCenter.presensi_manual.hadir_count} pegawai yang hadir melakukan presensi manual
                </p>
                <button
                  onClick={() => navigate(`/admin/kehadiran?filter=manual&date=${selectedDate}`)}
                  className="px-3 py-1 bg-[#0070eb] hover:bg-blue-700 text-white font-medium rounded-md text-xs shadow-2xs transition-colors"
                >
                  Periksa Kehadiran
                </button>
              </div>
            </div>

            {/* Card 3: Belum Absen Pulang */}
            <div className="p-4 rounded-xl border border-sky-100 bg-[#edf5fd]/70 flex items-start gap-3.5 transition-all hover:shadow-2xs">
              <div className="w-9 h-9 rounded-full bg-[#fef5e7] border-2 border-[#f7cb73] text-[#e59b20] flex items-center justify-center font-bold text-base shrink-0">
                !
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-slate-800 text-xs sm:text-[13px]">
                  Belum Absen Pulang
                </h3>
                <div className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight my-0.5">
                  {actionCenter.belum_absen_pulang.count}/{actionCenter.belum_absen_pulang.hadir_count}
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed mb-2.5">
                  {actionCenter.belum_absen_pulang.count} dari {actionCenter.belum_absen_pulang.hadir_count} pegawai yang hadir tidak melakukan absen pulang
                </p>
                <button
                  onClick={() => navigate(`/admin/kehadiran?filter=belum_pulang&date=${selectedDate}`)}
                  className="px-3 py-1 bg-[#0070eb] hover:bg-blue-700 text-white font-medium rounded-md text-xs shadow-2xs transition-colors"
                >
                  Periksa Kehadiran
                </button>
              </div>
            </div>

            {/* Card 4: Usulan Koreksi Kehadiran */}
            <div className="p-4 rounded-xl border border-sky-100 bg-[#edf5fd]/70 flex items-start gap-3.5 transition-all hover:shadow-2xs">
              <div className="w-9 h-9 rounded-full bg-[#fef5e7] border-2 border-[#f7cb73] text-[#e59b20] flex items-center justify-center shrink-0">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-slate-800 text-xs sm:text-[13px]">
                  Usulan Koreksi Kehadiran
                </h3>
                <div className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight my-0.5">
                  {actionCenter.usulan_koreksi?.pending ?? 0}/{actionCenter.usulan_koreksi?.total ?? 0}
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed mb-2.5">
                  {actionCenter.usulan_koreksi?.processed ?? 0} dari {actionCenter.usulan_koreksi?.total ?? 0} usulan koreksi dari atasan sudah dikonfirmasi
                </p>
                <button
                  onClick={() => navigate('/admin/kehadiran?tab=koreksi')}
                  className="px-3 py-1 bg-[#0070eb] hover:bg-blue-700 text-white font-medium rounded-md text-xs shadow-2xs transition-colors cursor-pointer"
                >
                  Periksa Usulan
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ======================================================== */}
        {/* SECTION 2: 6 KPI CARDS (Warna Pastel Sesuai Gambar)       */}
        {/* ======================================================== */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
          {/* 1. Alpha */}
          <div className="bg-[#fef1f2] border border-[#fecdd3] rounded-xl p-3 flex flex-col justify-between shadow-2xs">
            <div className="flex items-center gap-1.5 text-[#e11d48] text-xs font-semibold">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="9" strokeWidth="2" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 14l4-4m0 4l-4-4" />
              </svg>
              <span>Alpha</span>
            </div>
            <div className="text-xl sm:text-2xl font-bold text-[#e11d48] my-1 flex items-baseline">
              <span>{kpi.alpha}</span>
              <button
                type="button"
                onClick={() => navigate('/admin/kehadiran?filter=alpha')}
                className="text-xs font-normal underline hover:text-[#be123c] ml-1.5 cursor-pointer text-[#e11d48]"
                title="Lihat daftar pegawai Alpha"
              >
                (Lihat)
              </button>
            </div>
            <div className="text-[10.5px] text-[#e11d48]/80 font-medium truncate">
              Dari {kpi.total_aktif} karyawan aktif
            </div>
          </div>

          {/* 2. Hadir */}
          <div className="bg-[#f0fdf4] border border-[#bbf7d0] rounded-xl p-3 flex flex-col justify-between shadow-2xs">
            <div className="flex items-center gap-1.5 text-[#16a34a] text-xs font-semibold">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="9" strokeWidth="2" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4" />
              </svg>
              <span>Hadir</span>
            </div>
            <div className="text-xl sm:text-2xl font-bold text-[#16a34a] my-1">
              {kpi.hadir}
            </div>
            <div className="text-[10.5px] text-[#16a34a]/80 font-medium truncate">
              Dari {kpi.total_aktif} karyawan aktif
            </div>
          </div>

          {/* 3. Terlambat */}
          <div className="bg-[#fffbeb] border border-[#fef3c7] rounded-xl p-3 flex flex-col justify-between shadow-2xs">
            <div className="flex items-center gap-1.5 text-[#d97706] text-xs font-semibold">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="9" strokeWidth="2" />
                <polyline points="12 7 12 12 15 14" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>Terlambat</span>
            </div>
            <div className="text-xl sm:text-2xl font-bold text-[#d97706] my-1">
              {kpi.terlambat}
            </div>
            <div className="text-[10.5px] text-[#d97706]/80 font-medium truncate">
              Dari karyawan hadir
            </div>
          </div>

          {/* 4. Cuti */}
          <div className="bg-[#eff6ff] border border-[#dbeafe] rounded-xl p-3 flex flex-col justify-between shadow-2xs">
            <div className="flex items-center gap-1.5 text-[#2563eb] text-xs font-semibold">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <rect x="3" y="4" width="18" height="18" rx="2" strokeWidth="2" />
                <line x1="16" y1="2" x2="16" y2="6" strokeWidth="2" strokeLinecap="round" />
                <line x1="8" y1="2" x2="8" y2="6" strokeWidth="2" strokeLinecap="round" />
                <line x1="3" y1="10" x2="21" y2="10" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <span>Cuti</span>
            </div>
            <div className="text-xl sm:text-2xl font-bold text-[#2563eb] my-1">
              {kpi.cuti}
            </div>
            <div className="text-[10.5px] text-[#2563eb]/80 font-medium truncate">
              Disetujui
            </div>
          </div>

          {/* 5. Sakit */}
          <div className="bg-[#faf5ff] border border-[#f3e8ff] rounded-xl p-3 flex flex-col justify-between shadow-2xs">
            <div className="flex items-center gap-1.5 text-[#9333ea] text-xs font-semibold">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
              </svg>
              <span>Sakit</span>
            </div>
            <div className="text-xl sm:text-2xl font-bold text-[#9333ea] my-1">
              {kpi.sakit}
            </div>
            <div className="text-[10.5px] text-[#9333ea]/80 font-medium truncate">
              Disetujui
            </div>
          </div>

          {/* 6. Kegiatan Dinas */}
          <div className="bg-[#f0f9ff] border border-[#e0f2fe] rounded-xl p-3 flex flex-col justify-between shadow-2xs">
            <div className="flex items-center gap-1.5 text-[#0284c7] text-xs font-semibold">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
              <span>Kegiatan Dinas</span>
            </div>
            <div className="text-xl sm:text-2xl font-bold text-[#0284c7] my-1">
              {kpi.dinas}
            </div>
            <div className="text-[10.5px] text-[#0284c7]/80 font-medium truncate">
              Disetujui
            </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* SECTION 3: GRAFIK BULANAN & STATUS KARYAWAN               */}
        {/* Sesuai Gambar Halaman_Beranda.png                        */}
        {/* ======================================================== */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
          {/* Grafik Batang Stacked Kehadiran (2 Kolom) */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-2xs flex flex-col justify-between">
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 tracking-tight">
              Analisis Kehadiran Tahun {currentYear}
            </h3>

            {/* Area Visual Chart dengan Y-Axis Ticks & Gridlines */}
            <div className="my-3">
              <div className="relative h-44 flex">
                {/* Y-Axis Label Ticks */}
                <div className="w-6 shrink-0 flex flex-col justify-between text-right pr-2 text-[10px] text-slate-400 select-none pb-5">
                  {yAxisTicks.map((tick) => (
                    <span key={tick} className="leading-none">{tick}</span>
                  ))}
                </div>

                {/* Plot Area with Grid Lines */}
                <div className="flex-1 relative flex flex-col justify-between pb-5">
                  {/* Grid Lines Horizontal */}
                  <div className="absolute inset-0 pb-5 flex flex-col justify-between pointer-events-none">
                    {yAxisTicks.map((tick) => (
                      <div key={tick} className="w-full border-b border-slate-100" />
                    ))}
                  </div>

                  {/* 12 Bars Container */}
                  <div className="relative z-10 h-full flex items-end justify-between gap-1 sm:gap-2 px-1">
                    {annualChart.map((m) => {
                      const hadir = m.tepat_waktu || 0;
                      const telat = m.terlambat || 0;
                      const alpha = m.alpha || 0;
                      const total = hadir + telat + alpha;

                      const totalHeightPct = maxY > 0 ? Math.min(100, (total / maxY) * 100) : 0;
                      const hadirHeightPct = total > 0 ? (hadir / total) * 100 : 0;
                      const telatHeightPct = total > 0 ? (telat / total) * 100 : 0;
                      const alphaHeightPct = total > 0 ? (alpha / total) * 100 : 0;

                      return (
                        <div key={m.month_num} className="flex-1 flex flex-col items-center h-full justify-end group relative">
                          {/* Stacked Bar */}
                          <div
                            className="w-2.5 sm:w-3.5 md:w-4 rounded-t-xs flex flex-col-reverse overflow-hidden transition-all duration-300 group-hover:brightness-95"
                            style={{ height: `${total > 0 ? Math.max(totalHeightPct, 5) : 2}%` }}
                          >
                            {/* Segment Tepat Waktu (Hijau) */}
                            <div className="bg-[#22c55e] w-full" style={{ height: `${hadirHeightPct}%` }} />
                            {/* Segment Terlambat (Kuning/Oranye) */}
                            <div className="bg-[#f59e0b] w-full" style={{ height: `${telatHeightPct}%` }} />
                            {/* Segment Alpha (Merah) */}
                            <div className="bg-[#ef4444] w-full" style={{ height: `${alphaHeightPct}%` }} />
                          </div>

                          {/* Hover Tooltip */}
                          <div className="absolute -top-10 z-20 hidden group-hover:flex flex-col items-center bg-slate-900 text-white text-[10px] rounded px-2 py-0.5 shadow-md pointer-events-none whitespace-nowrap">
                            <span>{m.month}: {total} Presensi</span>
                            <span className="text-emerald-300">Tepat: {hadir} | Telat: {telat} | Alpha: {alpha}</span>
                          </div>

                          {/* Month Label */}
                          <span className="text-[10px] font-medium text-slate-500 mt-1 absolute -bottom-5">
                            {m.month}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Legend Grafik */}
            <div className="flex items-center gap-4 text-[11px] font-medium text-slate-600 pt-3 border-t border-slate-100">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#22c55e]"></span>
                <span>Tepat Waktu</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#f59e0b]"></span>
                <span>Terlambat</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#ef4444]"></span>
                <span>Alpha</span>
              </div>
            </div>
          </div>

          {/* Card Status Karyawan (1 Kolom) */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-2xs flex flex-col justify-between">
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 tracking-tight">
                Status Karyawan
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Total analisis karyawan di perusahaan
              </p>
            </div>

            {/* Proportional Segmented Bar */}
            <div className="my-4 space-y-1.5">
              <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden flex">
                <div
                  className="bg-[#0284c7] h-full transition-all duration-500"
                  style={{ width: `${employeeStatus.persen_tetap}%` }}
                />
                <div
                  className="bg-[#0d9488] h-full transition-all duration-500"
                  style={{ width: `${employeeStatus.persen_kontrak}%` }}
                />
              </div>

              <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                <span>{employeeStatus.persen_tetap}%</span>
                <span>{employeeStatus.persen_kontrak}%</span>
              </div>
            </div>

            {/* Detail Angka & Legend */}
            <div className="space-y-2 border-t border-slate-100 pt-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700">Total Karyawan Aktif</span>
                <span className="font-bold text-slate-900">{employeeStatus.total_aktif}</span>
              </div>

              <div className="flex items-center justify-between text-slate-600 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#0284c7]"></span>
                  <span>Karyawan Tetap</span>
                </div>
                <span className="font-semibold text-slate-800">{employeeStatus.tetap}</span>
              </div>

              <div className="flex items-center justify-between text-slate-600 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#0d9488]"></span>
                  <span>Karyawan Kontrak</span>
                </div>
                <span className="font-semibold text-slate-800">{employeeStatus.kontrak}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
};

export default DashboardPage;
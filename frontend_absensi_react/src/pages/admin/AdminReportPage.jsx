import { useState, useEffect, useCallback, useMemo } from 'react';
import AppLayout from '../../components/AppLayout';
import adminApi from '../../api/admin';
import {
  IconCalendarPicker,
  IconChevronDown,
  IconUsers,
  IconMetricTepat,
  IconMetricTelat,
  IconMetricAlpa,
  IconDotBlue,
  IconDotRedDown,
  IconChevronDoubleLeft,
  IconChevronLeft,
  IconChevronRight,
  IconChevronDoubleRight,
} from '../../components/Icons';
import './AdminReportPage.css';

const ITEMS_PER_PAGE = 10;

export const AdminReportPage = () => {
  const currentMonthStr = new Date().toISOString().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);

  const [divisions, setDivisions] = useState([]);
  const [selectedDivision, setSelectedDivision] = useState('');

  const [reportRows, setReportRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [expandedRowId, setExpandedRowId] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);

  // Ambil daftar divisi untuk dropdown filter
  useEffect(() => {
    adminApi
      .getDivisions()
      .then((res) => setDivisions(res.data?.data || res.data || []))
      .catch((err) => console.error('Gagal memuat divisi:', err));
  }, []);

  // Format label bulan ke bahasa Indonesia (contoh: "Oktober 2026")
  const formatMonthDisplay = (monthStr) => {
    if (!monthStr) return '';
    const [year, month] = monthStr.split('-');
    const date = new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1);
    return date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  };

  // Label divisi aktif
  const selectedDivisionName = useMemo(() => {
    if (!selectedDivision) return 'Semua Divisi';
    const found = divisions.find((d) => String(d.id) === String(selectedDivision));
    return found ? found.name : 'Semua Divisi';
  }, [selectedDivision, divisions]);

  // Muat data laporan absensi bulanan secara reaktif
  const fetchReport = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await adminApi.getMonthlyReport({
        month: selectedMonth,
        division_id: selectedDivision || undefined,
      });
      setReportRows(res.data?.data || []);
    } catch (err) {
      console.error('Gagal mengambil laporan bulanan:', err);
      setErrorMsg('Gagal memuat rekap laporan absensi.');
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedDivision]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  // Reset pagination & accordion saat filter bulan atau divisi berubah
  useEffect(() => {
    setCurrentPage(1);
    setExpandedRowId(null);
  }, [selectedMonth, selectedDivision]);

  // Handler ekspor file CSV
  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const response = await adminApi.exportMonthlyReportCsv({
        month: selectedMonth,
        division_id: selectedDivision || undefined,
      });

      const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `laporan-absensi-${selectedMonth}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      setSuccessMsg(`File laporan CSV untuk periode ${selectedMonth} berhasil diunduh.`);
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      console.error('Gagal mengunduh CSV:', err);
      setErrorMsg('Gagal mengunduh file CSV laporan.');
    } finally {
      setExporting(false);
    }
  };

  // Hitung akumulasi statistik ringkasan 4 kartu
  const totals = useMemo(() => {
    return reportRows.reduce(
      (acc, row) => ({
        hadir: acc.hadir + (row.hadir || 0),
        telat: acc.telat + (row.telat || 0),
        alpa: acc.alpa + (row.alpa || 0),
        izin: acc.izin + (row.izin || 0),
        sakit: acc.sakit + (row.sakit || 0),
        cuti: acc.cuti + (row.cuti || 0),
        late_minutes: acc.late_minutes + (row.total_late_minutes || 0),
      }),
      { hadir: 0, telat: 0, alpa: 0, izin: 0, sakit: 0, cuti: 0, late_minutes: 0 }
    );
  }, [reportRows]);

  // Toggle accordion rincian baris
  const toggleRowAccordion = (userId) => {
    setExpandedRowId((prev) => (prev === userId ? null : userId));
  };

  // Paginasi 10 baris per halaman
  const totalPages = Math.ceil(reportRows.length / ITEMS_PER_PAGE) || 1;

  const displayedRows = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return reportRows.slice(start, start + ITEMS_PER_PAGE);
  }, [reportRows, currentPage]);

  const pageNumbers = useMemo(() => {
    const pages = [];
    for (let i = 1; i <= totalPages; i++) {
      pages.push(i);
    }
    return pages;
  }, [totalPages]);

  return (
    <AppLayout>
      <div className="report-page-container">
        {/* Header Halaman: Judul & Sub-judul */}
        <div className="report-header-section">
          <h1 className="report-header-title">Laporan Presensi</h1>
        </div>

        {successMsg && <div className="alert-box-success">{successMsg}</div>}
        {errorMsg && <div className="alert-box-error">{errorMsg}</div>}

        {/* Card Filter & Unduh CSV Sesuai Tampilan Baru */}
        <div className="report-filter-card">
          <div className="report-filter-inputs-grid">
            {/* Input 1: Periode Bulan */}
            <div className="report-filter-box-item">
              <div className="report-box-icon-wrap badge-purple">
                <IconCalendarPicker size={18} className="report-box-icon" />
              </div>
              <div className="report-box-text-group">
                <span className="report-box-label">Periode</span>
                <strong className="report-box-value">
                  {formatMonthDisplay(selectedMonth)}
                </strong>
              </div>
              <IconChevronDown size={16} className="report-box-chevron pointer-events-none" />
              <input
                type="month"
                className="report-hidden-month-input"
                aria-label="Pilih Periode Bulan"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
              />
            </div>

            {/* Input 2: Divisi */}
            <div className="report-filter-box-item">
              <div className="report-box-icon-wrap badge-slate">
                <IconUsers size={18} className="report-box-icon" />
              </div>
              <div className="report-box-text-group">
                <span className="report-box-label">Divisi</span>
                <strong className="report-box-value">
                  {selectedDivisionName}
                </strong>
              </div>
              <IconChevronDown size={16} className="report-box-chevron pointer-events-none" />
              <select
                className="report-hidden-select-input"
                aria-label="Pilih Divisi"
                value={selectedDivision}
                onChange={(e) => setSelectedDivision(e.target.value)}
              >
                <option value="">Semua Divisi</option>
                {divisions.map((div) => (
                  <option key={div.id} value={div.id}>
                    {div.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Baris Tombol Unduh CSV Rata Kanan */}
          <div className="report-filter-action-row">
            <button
              type="button"
              className="btn-unduh-csv-dark"
              onClick={handleExportCsv}
              disabled={exporting || reportRows.length === 0}
              aria-label="Unduh Laporan CSV"
            >
              {exporting ? 'Mengunduh...' : 'Unduh CSV'}
            </button>
          </div>
        </div>

        {/* 4 Kartu Metrik Ringkasan: Karyawan, Tepat, Telat, Alpa (1 Baris 4 Kolom) */}
        <div className="report-metrics-grid-four">
          {/* 1. Karyawan */}
          <div className="report-metric-card-modern">
            <div className="report-metric-icon-badge badge-metric-blue">
              <IconUsers size={18} />
            </div>
            <span className="report-metric-label">Karyawan</span>
            <div className="report-metric-num">{reportRows.length}</div>
          </div>

          {/* 2. Tepat */}
          <div className="report-metric-card-modern">
            <div className="report-metric-icon-badge badge-metric-green">
              <IconMetricTepat size={18} />
            </div>
            <span className="report-metric-label">Tepat</span>
            <div className="report-metric-num">{totals.hadir}</div>
          </div>

          {/* 3. Telat */}
          <div className="report-metric-card-modern">
            <div className="report-metric-icon-badge badge-metric-amber">
              <IconMetricTelat size={18} />
            </div>
            <span className="report-metric-label">Telat</span>
            <div className="report-metric-num">{totals.telat}</div>
          </div>

          {/* 4. Alpa */}
          <div className="report-metric-card-modern">
            <div className="report-metric-icon-badge badge-metric-red">
              <IconMetricAlpa size={18} />
            </div>
            <span className="report-metric-label">Alpa</span>
            <div className="report-metric-num">{totals.alpa}</div>
          </div>
        </div>

        {/* Card Tabel Rekapitulasi Presensi */}
        <div className="report-table-card">
          {/* Scrollable Wrapper untuk Tampilan Mobile */}
          <div className="report-table-scroll-wrapper">
            <div className="report-table-scroll-content">
              {/* Header Banner Kolom Tabel Lembut (Biru Pastel) */}
              <div className="report-table-header-banner">
                <div className="col-header-nik">NIK</div>
                <div className="col-header-nama">Nama</div>
                <div className="col-header-divisi">Divisi</div>
                <div className="col-header-terlambat">Terlambat</div>
              </div>

              {/* Daftar Baris Karyawan (Kartu Terpisah) */}
              <div className="report-table-rows-container">
                {loading ? (
                  <div className="table-empty-box">
                    Memuat data rekapitulasi laporan...
                  </div>
                ) : displayedRows.length === 0 ? (
                  <div className="table-empty-box">
                    Tidak ada data absensi pada periode bulan ini.
                  </div>
                ) : (
                  displayedRows.map((row) => {
                    const isExpanded = expandedRowId === row.user_id;
                    const isLate = (row.total_late_minutes || 0) > 0;

                    return (
                      <div
                        key={row.user_id}
                        className={`report-employee-row-card ${
                          isExpanded ? 'row-expanded' : ''
                        }`}
                      >
                        {/* Baris Utama Karyawan */}
                        <div
                          className="report-employee-main-line"
                          onClick={() => toggleRowAccordion(row.user_id)}
                        >
                          {/* Kolom 1: NIK dengan Titik Indikator Dropdown */}
                          <div className="cell-nik-group">
                            <button
                              type="button"
                              className="btn-report-dot-toggle"
                              aria-label="Toggle rincian kehadiran"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleRowAccordion(row.user_id);
                              }}
                            >
                              {isExpanded ? (
                                <IconDotRedDown size={18} />
                              ) : (
                                <IconDotBlue size={18} />
                              )}
                            </button>
                            <span className="report-nik-text">{row.employee_id}</span>
                          </div>

                          {/* Kolom 2: Nama Karyawan (~10 karakter, scrollable di mobile) */}
                          <div className="cell-nama-group">
                            <div className="report-employee-name-scroll">
                              {row.name}
                            </div>
                          </div>

                          {/* Kolom 3: Divisi */}
                          <div className="cell-divisi-group">
                            <span className="report-divisi-text">
                              {row.division_name || '-'}
                            </span>
                          </div>

                          {/* Kolom 4: Terlambat */}
                          <div className="cell-terlambat-group">
                            {isLate ? (
                              <span className="report-terlambat-badge-red">
                                {row.total_late_minutes} menit
                              </span>
                            ) : (
                              <span className="report-terlambat-badge-normal">-</span>
                            )}
                          </div>
                        </div>

                        {/* Accordion Rincian Kehadiran saat Baris di-klik */}
                        {isExpanded && (
                          <div className="report-detail-accordion-panel">
                            <div className="report-accordion-stats-list">
                              <div className="accordion-stat-row">
                                <span className="stat-label">Tepat Waktu</span>
                                <strong className="stat-val">{row.hadir ?? 0}</strong>
                              </div>

                              <div className="accordion-stat-row">
                                <span className="stat-label">Izin</span>
                                <strong className="stat-val">{row.izin ?? 0}</strong>
                              </div>

                              <div className="accordion-stat-row">
                                <span className="stat-label">Telat</span>
                                <strong
                                  className={`stat-val ${
                                    (row.telat || 0) > 0 ? 'text-stat-red' : ''
                                  }`}
                                >
                                  {row.telat ?? 0}
                                </strong>
                              </div>

                              <div className="accordion-stat-row">
                                <span className="stat-label">Sakit</span>
                                <strong className="stat-val">{row.sakit ?? 0}</strong>
                              </div>

                              <div className="accordion-stat-row">
                                <span className="stat-label">Alpa</span>
                                <strong
                                  className={`stat-val ${
                                    (row.alpa || 0) > 0 ? 'text-stat-red' : ''
                                  }`}
                                >
                                  {row.alpa ?? 0}
                                </strong>
                              </div>

                              <div className="accordion-stat-row">
                                <span className="stat-label">Cuti</span>
                                <strong className="stat-val">{row.cuti ?? 0}</strong>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Paginasi Bulat / Circular Sesuai Mockup Baru */}
          {totalPages > 1 && (
            <div className="circular-pagination-container">
              <button
                type="button"
                className="btn-circular-nav"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(1)}
                aria-label="Halaman pertama"
              >
                <IconChevronDoubleLeft size={13} />
              </button>

              <button
                type="button"
                className="btn-circular-nav"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                aria-label="Halaman sebelumnya"
              >
                <IconChevronLeft size={13} />
              </button>

              <div className="pagination-numbers-wrap">
                {pageNumbers.map((num) => (
                  <button
                    key={num}
                    type="button"
                    className={`btn-circular-page ${
                      currentPage === num ? 'active' : ''
                    }`}
                    onClick={() => setCurrentPage(num)}
                  >
                    {num}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="btn-circular-nav"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Halaman berikutnya"
              >
                <IconChevronRight size={13} />
              </button>

              <button
                type="button"
                className="btn-circular-nav"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(totalPages)}
                aria-label="Halaman terakhir"
              >
                <IconChevronDoubleRight size={13} />
              </button>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
};

export default AdminReportPage;

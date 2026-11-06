import { useState, useEffect, useCallback, useMemo } from 'react';
import AppLayout from '../../components/AppLayout';
import adminApi from '../../api/admin';
import {
  IconCalendarPicker,
  IconChevronDown,
  IconDownload,
  IconStatTerjadwal,
  IconStatTepat,
  IconStatTelat,
  IconStatAlpa,
  IconStatLainnya,
  IconStatBelumAbsen,
  IconCircleBlue,
  IconCircleRedDown,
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

  // Hitung akumulasi statistik ringkasan 6 kartu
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
    <AppLayout title="Laporan Presensi">
      <div className="report-page-container">
        <div className="report-main-card">
          <h1 className="report-header-title">Laporan Presensi</h1>

          {successMsg && <div className="alert-box-success">{successMsg}</div>}
          {errorMsg && <div className="alert-box-error">{errorMsg}</div>}

          {/* Kotak Filter Rounded dengan 3 Tombol Simetris Sesuai Laporan_presensi_remake_1.png */}
          <div className="report-filter-box">
            <div className="report-filter-grid">
              {/* Tombol 1: Bulan (Pill dengan tanggal & ikon kalender) */}
              <div className="report-pill-btn-wrap report-cell-month">
                <div className="report-pill-display">
                  <span className="report-pill-text">{formatMonthDisplay(selectedMonth)}</span>
                  <IconCalendarPicker size={15} className="report-pill-icon pointer-events-none" />
                </div>
                <input
                  type="month"
                  className="report-native-month-input"
                  aria-label="Pilih Bulan Presensi"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                />
              </div>

              {/* Tombol 2: Divisi (Dropdown pill dengan ikon chevron) */}
              <div className="report-pill-btn-wrap report-cell-division">
                <select
                  className="report-pill-select"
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
                <IconChevronDown size={14} className="report-pill-icon pointer-events-none" />
              </div>

              {/* Tombol 3: Unduh CSV (Pill hijau emerald simetris) */}
              <div className="report-pill-btn-wrap report-cell-unduh">
                <button
                  type="button"
                  className="report-btn-unduh-csv"
                  onClick={handleExportCsv}
                  disabled={exporting || reportRows.length === 0}
                  aria-label="Unduh Laporan CSV"
                >
                  <IconDownload size={14} className="report-unduh-icon" />
                  <span className="report-unduh-text">
                    {exporting ? 'Mengunduh...' : 'Unduh CSV'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* 6 Kartu Ringkasan Metrik (Karyawan, Tepat, Telat, Alpa, Lainnya, Total telat) */}
          <div className="report-metrics-grid">
            {/* 1. Karyawan */}
            <div className="report-metric-card">
              <div className="report-metric-header">
                <div className="report-icon-badge badge-blue">
                  <IconStatTerjadwal size={14} />
                </div>
                <span className="report-metric-title">Karyawan</span>
              </div>
              <div className="report-metric-value">{reportRows.length}</div>
            </div>

            {/* 2. Tepat */}
            <div className="report-metric-card">
              <div className="report-metric-header">
                <div className="report-icon-badge badge-green">
                  <IconStatTepat size={14} />
                </div>
                <span className="report-metric-title">Tepat</span>
              </div>
              <div className="report-metric-value">{totals.hadir}</div>
            </div>

            {/* 3. Telat */}
            <div className="report-metric-card">
              <div className="report-metric-header">
                <div className="report-icon-badge badge-amber">
                  <IconStatTelat size={14} />
                </div>
                <span className="report-metric-title">Telat</span>
              </div>
              <div className="report-metric-value">{totals.telat}</div>
            </div>

            {/* 4. Alpa */}
            <div className="report-metric-card">
              <div className="report-metric-header">
                <div className="report-icon-badge badge-red">
                  <IconStatAlpa size={14} />
                </div>
                <span className="report-metric-title">Alpa</span>
              </div>
              <div className="report-metric-value">{totals.alpa}</div>
            </div>

            {/* 5. Lainnya */}
            <div className="report-metric-card">
              <div className="report-metric-header">
                <div className="report-icon-badge badge-olive">
                  <IconStatLainnya size={14} />
                </div>
                <span className="report-metric-title">Lainnya</span>
              </div>
              <div className="report-metric-value">
                {totals.izin + totals.sakit + totals.cuti}
              </div>
            </div>

            {/* 6. Total Telat (Menit) */}
            <div className="report-metric-card">
              <div className="report-metric-header">
                <div className="report-icon-badge badge-amber">
                  <IconStatBelumAbsen size={14} />
                </div>
                <span className="report-metric-title">Total telat</span>
              </div>
              <div className="report-metric-value value-minutes">
                {totals.late_minutes} menit
              </div>
            </div>
          </div>

          {/* Tabel Rekapitulasi Presensi 4 Kolom: NIK, Nama, Divisi, Terlambat */}
          <div className="report-table-scroll-wrapper">
            <table className="remake-report-table">
              <thead>
                <tr>
                  <th className="th-report-nik">NIK</th>
                  <th className="th-report-nama">Nama</th>
                  <th className="th-report-divisi">Divisi</th>
                  <th className="th-report-terlambat">Terlambat</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={4} className="table-empty-cell">
                      Memuat data rekapitulasi laporan...
                    </td>
                  </tr>
                ) : displayedRows.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="table-empty-cell">
                      Tidak ada data absensi pada periode bulan ini.
                    </td>
                  </tr>
                ) : (
                  displayedRows.map((row) => {
                    const isExpanded = expandedRowId === row.user_id;
                    const isLate = (row.total_late_minutes || 0) > 0;

                    return (
                      <tr key={row.user_id} className="report-row-group">
                        <td colSpan={4} className="report-row-wrapper-td">
                          <div
                            className={`report-main-row ${isExpanded ? 'row-expanded' : ''}`}
                            onClick={() => toggleRowAccordion(row.user_id)}
                          >
                            {/* Kolom 1: NIK dengan Indikator Circle (Biru Putih / Merah Segitiga) */}
                            <div className="cell-report-nik">
                              <button
                                type="button"
                                className="btn-report-toggle"
                                aria-label="Toggle rincian kehadiran"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleRowAccordion(row.user_id);
                                }}
                              >
                                {isExpanded ? (
                                  <IconCircleRedDown size={16} />
                                ) : (
                                  <IconCircleBlue size={16} />
                                )}
                              </button>
                              <span className="report-nik-text">{row.employee_id}</span>
                            </div>

                            {/* Kolom 2: Nama Karyawan (~10 karakter, scrollable ke samping tanpa titik-titik) */}
                            <div className="cell-report-nama">
                              <div className="employee-name-scroll">{row.name}</div>
                            </div>

                            {/* Kolom 3: Divisi */}
                            <div className="cell-report-divisi">
                              <span className="report-divisi-text">
                                {row.division_name || '-'}
                              </span>
                            </div>

                            {/* Kolom 4: Terlambat (dalam menit) */}
                            <div className="cell-report-terlambat">
                              <span
                                className={`report-terlambat-text ${
                                  isLate ? 'text-late' : ''
                                }`}
                              >
                                {isLate ? `${row.total_late_minutes} menit` : '-'}
                              </span>
                            </div>
                          </div>

                          {/* Accordion Rincian Kehadiran saat Baris di-klik */}
                          {isExpanded && (
                            <div className="report-accordion-panel">
                              <div className="report-accordion-content">
                                <div className="report-accordion-row">
                                  <div className="report-accordion-item">
                                    <span className="accordion-label">Hadir</span>
                                    <span className="accordion-val">{row.hadir ?? 0}</span>
                                  </div>
                                  <div className="report-accordion-item">
                                    <span className="accordion-label">Izin</span>
                                    <span className="accordion-val">{row.izin ?? 0}</span>
                                  </div>
                                </div>

                                <div className="report-accordion-row">
                                  <div className="report-accordion-item">
                                    <span className="accordion-label">Telat</span>
                                    <span
                                      className={`accordion-val ${
                                        (row.telat || 0) > 0 ? 'text-val-red' : ''
                                      }`}
                                    >
                                      {row.telat ?? 0}
                                    </span>
                                  </div>
                                  <div className="report-accordion-item">
                                    <span className="accordion-label">Sakit</span>
                                    <span className="accordion-val">{row.sakit ?? 0}</span>
                                  </div>
                                </div>

                                <div className="report-accordion-row">
                                  <div className="report-accordion-item">
                                    <span className="accordion-label">Alpa</span>
                                    <span
                                      className={`accordion-val ${
                                        (row.alpa || 0) > 0 ? 'text-val-red' : ''
                                      }`}
                                    >
                                      {row.alpa ?? 0}
                                    </span>
                                  </div>
                                  <div className="report-accordion-item">
                                    <span className="accordion-label">Cuti</span>
                                    <span className="accordion-val">{row.cuti ?? 0}</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Paginasi 10 Baris per Halaman */}
          {reportRows.length > 0 && (
            <div className="pagination-pill-container">
              <button
                type="button"
                className="btn-pagination-nav"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(1)}
                aria-label="Halaman pertama"
              >
                <IconChevronDoubleLeft size={13} />
              </button>

              <button
                type="button"
                className="btn-pagination-nav"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                aria-label="Halaman sebelumnya"
              >
                <IconChevronLeft size={13} />
              </button>

              <div className="pagination-numbers-list">
                {pageNumbers.map((num) => (
                  <button
                    key={num}
                    type="button"
                    className={`btn-pagination-page ${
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
                className="btn-pagination-nav"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Halaman berikutnya"
              >
                <IconChevronRight size={13} />
              </button>

              <button
                type="button"
                className="btn-pagination-nav"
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

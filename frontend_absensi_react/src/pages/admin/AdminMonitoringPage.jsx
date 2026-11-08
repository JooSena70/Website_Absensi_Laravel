import { useState, useEffect, useCallback, useMemo } from 'react';
import AppLayout from '../../components/AppLayout';
import attendanceApi from '../../api/attendance';
import adminApi from '../../api/admin';
import AttendanceDetailModal from '../../components/AttendanceDetailModal';
import AttendanceCorrectionModal from '../../components/AttendanceCorrectionModal';
import {
  IconSearch,
  IconCalendarPicker,
  IconChevronDown,
  IconMetricTerjadwal,
  IconMetricTepat,
  IconMetricAlpa,
  IconMetricTelat,
  IconDotBlue,
  IconDotRedDown,
  IconChevronDoubleLeft,
  IconChevronLeft,
  IconChevronRight,
  IconChevronDoubleRight,
} from '../../components/Icons';
import './AdminMonitoringPage.css';

export const AdminMonitoringPage = () => {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState(todayStr);

  // Filter
  const [divisions, setDivisions] = useState([]);
  const [selectedDivision, setSelectedDivision] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // Data
  const [summaryData, setSummaryData] = useState(null);
  const [attendances, setAttendances] = useState([]);
  const [loading, setLoading] = useState(true);

  // Accordion Expand/Collapse baris tabel
  const [expandedRowId, setExpandedRowId] = useState(null);

  // Paginasi: 10 baris per halaman
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 10;

  // State Modal (Detail & Koreksi)
  const [detailItem, setDetailItem] = useState(null);
  const [correctItem, setCorrectItem] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');

  // Ambil daftar divisi
  useEffect(() => {
    adminApi
      .getDivisions()
      .then((res) => setDivisions(res.data?.data || res.data || []))
      .catch((err) => console.error('Gagal mengambil daftar divisi:', err));
  }, []);

  // Ambil ringkasan angka & daftar absensi
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [sumRes, listRes] = await Promise.all([
        attendanceApi.getDashboardSummary(selectedDate),
        attendanceApi.getAttendances({
          date: selectedDate,
          division_id: selectedDivision || undefined,
          status: selectedStatus || undefined,
          search: searchTerm || undefined,
          per_page: 100,
        }),
      ]);

      setSummaryData(sumRes.data);
      setAttendances(listRes.data?.data || []);
      setCurrentPage(1); // Reset ke halaman 1 saat filter diperbarui
      setExpandedRowId(null);
    } catch (err) {
      console.error('Gagal mengambil data monitoring admin:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedDate, selectedDivision, selectedStatus, searchTerm]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCorrectionSuccess = (msg) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(''), 4000);
    fetchData();
  };

  const toggleRowAccordion = (rowId) => {
    setExpandedRowId((prev) => (prev === rowId ? null : rowId));
  };

  const summary = summaryData?.summary || {};

  // Hitung data untuk halaman saat ini (10 per halaman)
  const totalPages = Math.max(1, Math.ceil(attendances.length / PAGE_SIZE));
  const displayedAttendances = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return attendances.slice(start, start + PAGE_SIZE);
  }, [attendances, currentPage]);

  const getStatusLabel = (item) => {
    if (item.status === 'hadir') {
      return item.late_minutes > 0 ? `Telat (${item.late_minutes} mnt)` : 'Tepat Waktu';
    }
    if (item.status === 'telat') return `Telat (${item.late_minutes || 0} mnt)`;
    if (item.status === 'alpa') return 'Alpa';
    if (item.status === 'izin') return 'Izin';
    if (item.status === 'sakit') return 'Sakit';
    if (item.status === 'cuti') return 'Cuti';
    return item.status || '-';
  };

  // Format tampilan tanggal input DD/MM/YYYY (contoh: 20/10/2026)
  const formatDateDisplay = (dateStr) => {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dateStr;
  };

  // Buat array nomor halaman untuk paginasi
  const pageNumbers = useMemo(() => {
    const pages = [];
    for (let i = 1; i <= totalPages; i++) {
      pages.push(i);
    }
    return pages;
  }, [totalPages]);

  return (
    <AppLayout>
      <div className="monitoring-page-container">
        <h1 className="monitoring-header-title">Monitoring</h1>

        {successMessage && <div className="alert-box-success">{successMessage}</div>}

        {/* 1. Kotak Filter Rounded 2x2 Sesuai Desain Baru */}
        <div className="monitoring-filter-card">
          <div className="filter-grid-row">
            {/* Filter Tanggal (Ikon Kalender di Kiri, Format 20/10/2026) */}
            <div className="filter-input-box filter-date-box">
              <IconCalendarPicker size={17} className="filter-icon-left" />
              <span className="filter-date-text">{formatDateDisplay(selectedDate)}</span>
              <input
                id="filter-date"
                type="date"
                className="filter-date-native-input"
                aria-label="Filter Tanggal"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
            </div>

            {/* Filter Status (Semua Status dengan Chevron di Kanan) */}
            <div className="filter-input-box">
              <select
                id="filter-status"
                className="filter-select-field"
                aria-label="Filter Status"
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
              >
                <option value="">Semua Status</option>
                <option value="hadir">Hadir</option>
                <option value="telat">Telat</option>
                <option value="alpa">Alpa</option>
                <option value="izin">Izin</option>
                <option value="sakit">Sakit</option>
                <option value="cuti">Cuti</option>
              </select>
              <IconChevronDown size={14} className="filter-icon-right pointer-events-none" />
            </div>
          </div>

          <div className="filter-grid-row">
            {/* Filter Divisi (Semua Divisi dengan Chevron di Kanan) */}
            <div className="filter-input-box">
              <select
                id="filter-division"
                className="filter-select-field"
                aria-label="Filter Divisi"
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
              <IconChevronDown size={14} className="filter-icon-right pointer-events-none" />
            </div>

            {/* Pencarian (Ikon Kaca Pembesar di Kiri) */}
            <div className="filter-input-box">
              <IconSearch size={16} className="filter-icon-left pointer-events-none" />
              <input
                id="filter-search"
                type="text"
                className="filter-text-field filter-field-with-left-icon"
                placeholder=""
                aria-label="Pencarian Nama atau NIK"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* 2. 4 Kartu Metrik Ringkasan: Terjadwal, Tepat Waktu, Alpa, Telat */}
        <div className="metrics-summary-grid">
          {/* Terjadwal */}
          <div className="metric-summary-card card-terjadwal">
            <div className="metric-badge-circle badge-blue-soft">
              <IconMetricTerjadwal size={18} color="#2563eb" />
            </div>
            <div className="metric-card-number text-blue-dark">{summary.total_scheduled ?? 0}</div>
            <div className="metric-card-label text-blue-muted">Terjadwal</div>
          </div>

          {/* Tepat Waktu */}
          <div className="metric-summary-card card-tepat">
            <div className="metric-badge-circle badge-green-soft">
              <IconMetricTepat size={18} color="#059669" />
            </div>
            <div className="metric-card-number text-green-dark">{summary.hadir ?? 0}</div>
            <div className="metric-card-label text-green-muted">Tepat Waktu</div>
          </div>

          {/* Alpa */}
          <div className="metric-summary-card card-alpa">
            <div className="metric-badge-circle badge-red-soft">
              <IconMetricAlpa size={18} color="#dc2626" />
            </div>
            <div className="metric-card-number text-red-dark">{summary.alpa ?? 0}</div>
            <div className="metric-card-label text-red-muted">Alpa</div>
          </div>

          {/* Telat */}
          <div className="metric-summary-card card-telat">
            <div className="metric-badge-circle badge-amber-soft">
              <IconMetricTelat size={18} color="#d97706" />
            </div>
            <div className="metric-card-number text-amber-dark">{summary.telat ?? 0}</div>
            <div className="metric-card-label text-amber-muted">Telat</div>
          </div>
        </div>

        {/* 3. Card Daftar Karyawan & Tabel Absensi */}
        <div className="employee-list-card">
          <div className="employee-list-header">
            <h2 className="employee-list-title">Daftar Karyawan</h2>
            <span className="employee-count-pill">{attendances.length} Karyawan</span>
          </div>

          <div className="employee-table-wrapper">
            {/* Header Kolom */}
            <div className="employee-table-head">
              <div className="col-waktu">Waktu</div>
              <div className="col-nama">Nama</div>
              <div className="col-divisi">Divisi</div>
              <div className="col-shift">Shift</div>
            </div>

            {/* Isi Baris Data */}
            <div className="employee-table-body">
              {loading ? (
                <div className="table-state-empty">Memuat data absensi...</div>
              ) : displayedAttendances.length === 0 ? (
                <div className="table-state-empty">Tidak ada catatan absensi yang sesuai filter.</div>
              ) : (
                displayedAttendances.map((item) => {
                  const checkInTime = item.checked_in_at
                    ? new Date(item.checked_in_at)
                        .toLocaleTimeString('id-ID', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                        .replace('.', ' : ')
                    : '-';

                  const isLate = item.late_minutes > 0 || item.status === 'telat';
                  const isOnTime = item.status === 'hadir' && (!item.late_minutes || item.late_minutes === 0);
                  const isExpanded = expandedRowId === item.id;
                  const officeLoc = item.office_location || item.officeLocation;
                  const distanceVal = item.distance_m ?? item.distance_meters;

                  return (
                    <div key={item.id} className="employee-row-container">
                      {/* Baris Utama */}
                      <div
                        className={`employee-main-row ${isExpanded ? 'row-expanded' : ''}`}
                        onClick={() => toggleRowAccordion(item.id)}
                      >
                        {/* Kolom Waktu: Dot Indikator + Jam */}
                        <div className="col-waktu cell-waktu-content">
                          <button
                            type="button"
                            className="btn-toggle-dot"
                            aria-label="Toggle detail"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleRowAccordion(item.id);
                            }}
                          >
                            {isExpanded ? (
                              <IconDotRedDown size={18} />
                            ) : (
                              <IconDotBlue size={18} />
                            )}
                          </button>
                          <span className={`time-badge ${isLate ? 'time-late' : 'time-normal'}`}>
                            {checkInTime}
                          </span>
                        </div>

                        {/* Kolom Nama (~10 karakter, scrollable horizontal tanpa elipsis) & NIK */}
                        <div className="col-nama cell-nama-content">
                          <div className="employee-name-scrollable">
                            {item.user?.name || '-'}
                          </div>
                          <span className="employee-nip-sub">
                            {item.user?.employee_id || '-'}
                          </span>
                        </div>

                        {/* Kolom Divisi */}
                        <div className="col-divisi cell-divisi-content">
                          <span className="text-secondary-cell">
                            {item.user?.division?.name || '-'}
                          </span>
                        </div>

                        {/* Kolom Shift */}
                        <div className="col-shift cell-shift-content">
                          <span className="text-secondary-cell">
                            {item.schedule?.shift?.name || '-'}
                          </span>
                        </div>
                      </div>

                      {/* Accordion Detail saat Baris Terbuka */}
                      {isExpanded && (
                        <div className="employee-detail-accordion">
                          {/* Baris Status */}
                          <div className="accordion-data-row">
                            <span className="accordion-field-label">Status</span>
                            <span
                              className={`accordion-field-value ${
                                isLate
                                  ? 'status-highlight-late'
                                  : isOnTime
                                  ? 'status-highlight-ontime'
                                  : 'status-highlight-default'
                              }`}
                            >
                              {getStatusLabel(item)}
                            </span>
                          </div>

                          {/* Baris Lokasi */}
                          <div className="accordion-data-row">
                            <span className="accordion-field-label">Lokasi</span>
                            <span className="accordion-field-value location-highlight">
                              {officeLoc?.name || '-'}
                              {distanceVal != null ? ` (${Math.round(distanceVal)} m)` : ''}
                            </span>
                          </div>

                          {/* Tombol Aksi: Detail & Koreksi */}
                          <div className="accordion-buttons-container">
                            <button
                              type="button"
                              className="btn-action-detail"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDetailItem(item);
                              }}
                            >
                              Detail
                            </button>
                            <button
                              type="button"
                              className="btn-action-koreksi"
                              onClick={(e) => {
                                e.stopPropagation();
                                setCorrectItem(item);
                              }}
                            >
                              Koreksi
                            </button>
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

        {/* 4. Paginasi Bulat / Circular Sesuai Mockup Baru */}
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
                  className={`btn-circular-page ${currentPage === num ? 'active' : ''}`}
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

      {/* Komponen Modal Terpisah */}
      <AttendanceDetailModal
        item={detailItem}
        onClose={() => setDetailItem(null)}
      />

      <AttendanceCorrectionModal
        item={correctItem}
        onClose={() => setCorrectItem(null)}
        onSuccess={handleCorrectionSuccess}
      />
    </AppLayout>
  );
};

export default AdminMonitoringPage;

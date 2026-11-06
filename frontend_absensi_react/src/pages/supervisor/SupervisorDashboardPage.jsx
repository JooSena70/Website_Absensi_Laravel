import { useState, useEffect, useCallback, useMemo } from 'react';
import AppLayout from '../../components/AppLayout';
import attendanceApi from '../../api/attendance';
import AttendanceDetailModal from '../../components/AttendanceDetailModal';
import {
  IconSearch,
  IconCalendarPicker,
  IconChevronDown,
  IconStatTerjadwal,
  IconStatTepat,
  IconStatTelat,
  IconStatAlpa,
  IconStatBelumAbsen,
  IconStatLainnya,
  IconCircleBlue,
  IconCircleRedDown,
  IconChevronDoubleLeft,
  IconChevronLeft,
  IconChevronRight,
  IconChevronDoubleRight,
} from '../../components/Icons';
import './SupervisorDashboardPage.css';

export const SupervisorDashboardPage = () => {
  // Tanggal monitoring yang dipilih (default: hari ini YYYY-MM-DD)
  const todayStr = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState(todayStr);

  // State data ringkasan angka & daftar absensi tim
  const [summaryData, setSummaryData] = useState(null);
  const [attendanceList, setAttendanceList] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filter & Search (Hanya Tanggal, Status, dan Cari - tanpa Divisi)
  const [statusFilter, setStatusFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // Accordion Expand/Collapse baris tabel
  const [expandedRowId, setExpandedRowId] = useState(null);

  // Paginasi: 10 baris per halaman
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 10;

  // State Modal Detail Absensi
  const [detailItem, setDetailItem] = useState(null);

  // Ambil data dashboard summary & tabel absensi
  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const [sumRes, listRes] = await Promise.all([
        attendanceApi.getDashboardSummary(selectedDate),
        attendanceApi.getAttendances({
          date: selectedDate,
          status: statusFilter || undefined,
          search: searchTerm || undefined,
          per_page: 100,
        }),
      ]);

      setSummaryData(sumRes.data);
      setAttendanceList(listRes.data?.data || []);
      setCurrentPage(1); // Reset ke halaman 1 saat filter berubah
      setExpandedRowId(null);
    } catch (err) {
      console.error('Gagal mengambil data monitoring dashboard atasan:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedDate, statusFilter, searchTerm]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const toggleRowAccordion = (rowId) => {
    setExpandedRowId((prev) => (prev === rowId ? null : rowId));
  };

  const summary = summaryData?.summary || {};

  // Hitung data untuk halaman saat ini (10 baris per halaman)
  const totalPages = Math.max(1, Math.ceil(attendanceList.length / PAGE_SIZE));
  const displayedAttendances = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return attendanceList.slice(start, start + PAGE_SIZE);
  }, [attendanceList, currentPage]);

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
      <div className="monitoring-main-card">
        {/* Judul Halaman: Monitoring Tim */}
        <h1 className="monitoring-header-title">Monitoring Tim</h1>

        {/* Kotak Filter Rounded: Tanggal (atas kiri), Status (atas kanan), Cari (bawah kiri) */}
        <div className="monitoring-filter-box">
          {/* Baris 1: Tanggal di kiri, Status di kanan */}
          <div className="filter-grid-row">
            {/* Tanggal (Atas Kiri) */}
            <div className="filter-pill-wrap">
              <input
                id="filter-date"
                type="date"
                className="filter-pill-input"
                aria-label="Filter Tanggal"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
              <IconCalendarPicker size={16} className="filter-input-icon" />
            </div>

            {/* Status (Atas Kanan) */}
            <div className="filter-pill-wrap">
              <select
                id="filter-status"
                className="filter-pill-select"
                aria-label="Filter Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">Semua Status</option>
                <option value="hadir">Hadir</option>
                <option value="telat">Telat</option>
                <option value="alpa">Alpa</option>
                <option value="izin">Izin</option>
                <option value="sakit">Sakit</option>
                <option value="cuti">Cuti</option>
              </select>
              <IconChevronDown size={14} className="filter-input-icon pointer-events-none" />
            </div>
          </div>

          {/* Baris 2: Cari di kiri, Sisi kanan kosong (simetris) */}
          <div className="filter-grid-row">
            {/* Cari (Bawah Kiri) */}
            <div className="filter-pill-wrap">
              <input
                id="filter-search"
                type="text"
                className="filter-pill-input pr-search"
                placeholder="Cari..."
                aria-label="Pencarian Nama atau NIK"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <IconSearch size={15} className="filter-input-icon pointer-events-none" />
            </div>

            {/* Placeholder kosong agar ukuran kolom tetap simetris */}
            <div className="filter-pill-empty" />
          </div>
        </div>

        {/* 6 Kartu Ringkasan (Terjadwal, Tepat, Telat, Alpa, Belum Absen, Lainnya) */}
        <div className="metrics-cards-grid">
          {/* 1. Terjadwal */}
          <div className="metric-box-card">
            <div className="metric-box-header">
              <div className="metric-icon-badge badge-blue">
                <IconStatTerjadwal size={14} />
              </div>
              <span className="metric-box-label">Terjadwal</span>
            </div>
            <div className="metric-box-value">{summary.total_scheduled ?? 0}</div>
          </div>

          {/* 2. Tepat */}
          <div className="metric-box-card">
            <div className="metric-box-header">
              <div className="metric-icon-badge badge-green">
                <IconStatTepat size={14} />
              </div>
              <span className="metric-box-label">Tepat</span>
            </div>
            <div className="metric-box-value">{summary.hadir ?? 0}</div>
          </div>

          {/* 3. Telat */}
          <div className="metric-box-card">
            <div className="metric-box-header">
              <div className="metric-icon-badge badge-amber">
                <IconStatTelat size={14} />
              </div>
              <span className="metric-box-label">Telat</span>
            </div>
            <div className="metric-box-value">{summary.telat ?? 0}</div>
          </div>

          {/* 4. Alpa */}
          <div className="metric-box-card">
            <div className="metric-box-header">
              <div className="metric-icon-badge badge-red">
                <IconStatAlpa size={14} />
              </div>
              <span className="metric-box-label">Alpa</span>
            </div>
            <div className="metric-box-value">{summary.alpa ?? 0}</div>
          </div>

          {/* 5. Belum Absen */}
          <div className="metric-box-card">
            <div className="metric-box-header">
              <div className="metric-icon-badge badge-red-dark">
                <IconStatBelumAbsen size={14} />
              </div>
              <span className="metric-box-label">Belum Absen</span>
            </div>
            <div className="metric-box-value">{summary.belum_absen ?? 0}</div>
          </div>

          {/* 6. Lainnya */}
          <div className="metric-box-card">
            <div className="metric-box-header">
              <div className="metric-icon-badge badge-olive">
                <IconStatLainnya size={14} />
              </div>
              <span className="metric-box-label">Lainnya</span>
            </div>
            <div className="metric-box-value">
              {(summary.izin || 0) + (summary.sakit || 0) + (summary.cuti || 0)}
            </div>
          </div>
        </div>

        {/* Tabel Data Absensi Tim */}
        <div className="table-scroll-wrapper">
          <table className="remake-monitoring-table">
            <thead>
              <tr>
                <th className="th-waktu">Waktu</th>
                <th className="th-nama">Nama</th>
                <th className="th-divisi">Divisi</th>
                <th className="th-shift">Shift</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="4" className="table-empty-cell">
                    Memuat data absensi...
                  </td>
                </tr>
              ) : displayedAttendances.length === 0 ? (
                <tr>
                  <td colSpan="4" className="table-empty-cell">
                    Tidak ada catatan absensi yang sesuai filter.
                  </td>
                </tr>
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
                  const isExpanded = expandedRowId === item.id;
                  const officeLoc = item.office_location || item.officeLocation;
                  const distanceVal = item.distance_m ?? item.distance_meters;

                  return (
                    <tr key={item.id} className="table-row-group">
                      <td colSpan="4" className="table-row-wrapper-td">
                        <div
                          className={`table-main-row ${isExpanded ? 'row-expanded' : ''}`}
                          onClick={() => toggleRowAccordion(item.id)}
                        >
                          {/* Kolom Waktu dengan Tombol Titik Indikator */}
                          <div className="cell-waktu">
                            <button
                              type="button"
                              className="btn-row-toggle"
                              aria-label="Toggle dropdown detail"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleRowAccordion(item.id);
                              }}
                            >
                              {isExpanded ? (
                                <IconCircleRedDown size={17} />
                              ) : (
                                <IconCircleBlue size={17} />
                              )}
                            </button>
                            <span
                              className={`time-text ${isLate ? 'time-late' : 'time-ontime'}`}
                            >
                              {checkInTime}
                            </span>
                          </div>

                          {/* Kolom Nama & NIK */}
                          <div className="cell-nama">
                            <div className="employee-name-scroll">
                              {item.user?.name || '-'}
                            </div>
                            <span className="employee-nik">
                              {item.user?.employee_id || '-'}
                            </span>
                          </div>

                          {/* Kolom Divisi */}
                          <div className="cell-divisi">
                            <span className="cell-text">
                              {item.user?.division?.name || '-'}
                            </span>
                          </div>

                          {/* Kolom Shift */}
                          <div className="cell-shift">
                            <span className="cell-text">
                              {item.schedule?.shift?.name || '-'}
                            </span>
                          </div>
                        </div>

                        {/* Accordion Dropdown saat Baris Diklik */}
                        {isExpanded && (
                          <div className="table-accordion-panel">
                            {/* Baris Status */}
                            <div className="accordion-info-row">
                              <span className="accordion-label">Status</span>
                              <span className="accordion-value-highlight">
                                {getStatusLabel(item)}
                              </span>
                            </div>

                            {/* Baris Lokasi */}
                            <div className="accordion-info-row">
                              <span className="accordion-label">Lokasi</span>
                              <span className="accordion-value">
                                {officeLoc?.name || '-'}
                                {distanceVal != null ? ` (${Math.round(distanceVal)} m)` : ''}
                              </span>
                            </div>

                            {/* Baris Aksi */}
                            <div className="accordion-info-row accordion-action-row">
                              <span className="accordion-label">Aksi</span>
                              <div className="accordion-buttons-wrap">
                                <button
                                  type="button"
                                  className="btn-pill-action"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDetailItem(item);
                                  }}
                                >
                                  Detail
                                </button>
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

        {/* Paginasi 10 Baris Sesuai Mockup */}
        {totalPages > 1 && (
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
                  className={`btn-pagination-page ${currentPage === num ? 'active' : ''}`}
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

        {/* Modal Detail Absensi Lengkap (GPS & Foto) */}
        {detailItem && (
          <AttendanceDetailModal
            item={detailItem}
            onClose={() => setDetailItem(null)}
          />
        )}
      </div>
    </AppLayout>
  );
};

export default SupervisorDashboardPage;

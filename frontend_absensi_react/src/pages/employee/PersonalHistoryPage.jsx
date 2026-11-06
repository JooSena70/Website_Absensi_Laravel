import { useState, useEffect, useCallback, useMemo } from 'react';
import AppLayout from '../../components/AppLayout';
import attendanceApi from '../../api/attendance';
import {
  IconCalendarPicker,
  IconCamera,
  IconDotBlue,
  IconDotRedDown,
  IconChevronDoubleLeft,
  IconChevronLeft,
  IconChevronRight,
  IconChevronDoubleRight,
  IconClose,
} from '../../components/Icons';
import './PersonalHistoryPage.css';

export const PersonalHistoryPage = () => {
  // Bulan aktif: YYYY-MM (default: bulan saat ini)
  const currentMonthStr = new Date().toISOString().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);

  // Tab Tampilan: 'table' (Riwayat) atau 'calendar' (Kalender)
  const [viewMode, setViewMode] = useState('table');

  // Data Kalender dan Data Riwayat
  const [calendarDays, setCalendarDays] = useState([]);
  const [historyList, setHistoryList] = useState([]);
  const [loading, setLoading] = useState(true);

  // Accordion Expand/Collapse baris tabel (id item absensi)
  const [expandedRowId, setExpandedRowId] = useState(null);

  // Paginasi tabel riwayat: 10 per halaman
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 10;

  // Modal Foto Selfie
  const [selectedAttendance, setSelectedAttendance] = useState(null);
  const [photoUrl, setPhotoUrl] = useState(null);
  const [loadingPhoto, setLoadingPhoto] = useState(false);

  // Ambil data kalender dan data tabel riwayat secara bersamaan
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [calRes, histRes] = await Promise.all([
        attendanceApi.getMyCalendar(selectedMonth),
        attendanceApi.getHistory(selectedMonth, { per_page: 50 }),
      ]);

      setCalendarDays(calRes.data?.days || []);
      setHistoryList(histRes.data?.data || []);
      setCurrentPage(1);
      setExpandedRowId(null);
    } catch (err) {
      console.error('Gagal mengambil data riwayat presensi:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedMonth]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Format label bulan: "Oktober 2026"
  const monthLabel = useMemo(() => {
    try {
      const [y, m] = selectedMonth.split('-');
      const d = new Date(Number(y), Number(m) - 1, 1);
      return d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    } catch {
      return selectedMonth;
    }
  }, [selectedMonth]);

  // Format tanggal ke DD-MM-YYYY (contoh: 21-10-2026)
  const formatDateDDMMYYYY = (dateStr) => {
    if (!dateStr) return '-';
    try {
      const raw = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr;
      const parts = raw.split('-');
      if (parts.length === 3) {
        const [year, month, day] = parts;
        return `${day}-${month}-${year}`;
      }
      return raw;
    } catch {
      return dateStr;
    }
  };

  // Format jam check-in: "08:59:33 WIB"
  const formatCheckIn = (checkedInAt) => {
    if (!checkedInAt) return '-';
    try {
      const timePart = checkedInAt.includes('T')
        ? checkedInAt.split('T')[1].slice(0, 8)
        : checkedInAt.includes(' ')
        ? checkedInAt.split(' ')[1].slice(0, 8)
        : checkedInAt;
      return `${timePart} WIB`;
    } catch {
      return checkedInAt;
    }
  };

  // Toggle accordion baris tabel
  const toggleRowAccordion = (rowId) => {
    setExpandedRowId((prev) => (prev === rowId ? null : rowId));
  };

  // Buka modal pop-up foto selfie
  const handleOpenPhotoModal = async (attendance) => {
    if (!attendance) return;
    setSelectedAttendance(attendance);
    setLoadingPhoto(true);
    try {
      const response = await attendanceApi.getPhotoBlob(attendance.id);
      const url = URL.createObjectURL(response.data);
      setPhotoUrl(url);
    } catch (err) {
      console.error('Gagal mengambil foto selfie:', err);
      setPhotoUrl(null);
    } finally {
      setLoadingPhoto(false);
    }
  };

  const handleCloseModal = () => {
    if (photoUrl) {
      URL.revokeObjectURL(photoUrl);
    }
    setPhotoUrl(null);
    setSelectedAttendance(null);
  };

  // Paginasi riwayat (10 baris per halaman)
  const totalPages = Math.max(1, Math.ceil(historyList.length / PAGE_SIZE));
  const displayedHistory = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return historyList.slice(start, start + PAGE_SIZE);
  }, [historyList, currentPage]);

  const pageNumbers = useMemo(() => {
    const pages = [];
    for (let i = 1; i <= totalPages; i++) {
      pages.push(i);
    }
    return pages;
  }, [totalPages]);

  // Perhitungan Kalender Grid
  const startDayIndex = calendarDays.length > 0 ? new Date(calendarDays[0].date).getDay() : 0;
  const emptyPrefixSlots = Array.from({ length: startDayIndex });
  const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

  return (
    <AppLayout>
      <div className="personal-history-main-card">
        {/* Judul Halaman: Riwayat Saya */}
        <h1 className="history-header-title">Riwayat Saya</h1>

        {/* Banner Pemilih Bulan */}
        <div className="history-month-banner">
          <div className="month-picker-pill">
            <span className="month-picker-text">{monthLabel}</span>
            <IconCalendarPicker size={16} className="month-picker-icon" />
            <input
              type="month"
              className="month-hidden-input"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Pilih Bulan"
            />
          </div>
        </div>

        {/* Kontainer Bagian Riwayat / Kalender */}
        <div className="history-content-card">
          {/* Header Toolbar Card: Label Sub-halaman di Kiri, Tombol Tab di Kanan */}
          <div className="history-card-header">
            <span className="history-card-subheading">
              {viewMode === 'table' ? 'Riwayat Kehadiran' : 'Kalender Kehadiran'}
            </span>
            <div className="history-tab-switcher">
              <button
                type="button"
                className={`btn-tab-switch ${viewMode === 'calendar' ? 'active' : ''}`}
                onClick={() => setViewMode('calendar')}
              >
                Kalender
              </button>
              <button
                type="button"
                className={`btn-tab-switch ${viewMode === 'table' ? 'active' : ''}`}
                onClick={() => setViewMode('table')}
              >
                Riwayat
              </button>
            </div>
          </div>

          {loading ? (
            <div className="history-empty-box">Memuat data presensi...</div>
          ) : viewMode === 'table' ? (
            /* ============================================================
               1. TAMPILAN TABEL RIWAYAT
               ============================================================ */
            <div className="history-table-section">
              <div className="history-table-scroll">
                <table className="remake-history-table">
                  <thead>
                    <tr>
                      <th className="th-tanggal">Tanggal</th>
                      <th className="th-shift">Shift</th>
                      <th className="th-checkin">Check In</th>
                      <th className="th-terlambat">Terlambat</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayedHistory.length === 0 ? (
                      <tr>
                        <td colSpan="4" className="history-empty-cell">
                          Belum ada catatan kehadiran untuk bulan ini.
                        </td>
                      </tr>
                    ) : (
                      displayedHistory.map((item) => {
                        const isExpanded = expandedRowId === item.id;
                        const isLate = (item.late_minutes ?? 0) > 0 || item.status === 'telat';
                        const shiftData = item.schedule?.shift;

                        return (
                          <tr key={item.id} className="history-row-group">
                            <td colSpan="4" className="history-row-wrapper-td">
                              {/* Baris Utama Tabel */}
                              <div
                                className={`history-main-row ${isExpanded ? 'row-expanded' : ''}`}
                                onClick={() => toggleRowAccordion(item.id)}
                              >
                                {/* Kolom Tanggal dengan Titik Dropdown */}
                                <div className="cell-tanggal">
                                  <button
                                    type="button"
                                    className="btn-dot-toggle"
                                    aria-label="Toggle detail baris"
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
                                  <span className="tanggal-text">
                                    {formatDateDDMMYYYY(item.date)}
                                  </span>
                                </div>

                                {/* Kolom Shift */}
                                <div className="cell-shift">
                                  <span className="shift-text">
                                    {shiftData?.name || '-'}
                                  </span>
                                </div>

                                {/* Kolom Check In */}
                                <div className="cell-checkin">
                                  <span className="checkin-text">
                                    {formatCheckIn(item.checked_in_at)}
                                  </span>
                                </div>

                                {/* Kolom Terlambat (Warna merah jika terdapat terlambat) */}
                                <div className="cell-terlambat">
                                  {isLate ? (
                                    <span className="terlambat-text-red">
                                      {item.late_minutes > 0 ? `${item.late_minutes} Menit` : 'Telat'}
                                    </span>
                                  ) : (
                                    <span className="terlambat-text-normal">-</span>
                                  )}
                                </div>
                              </div>

                              {/* Dropdown Accordion Panel saat Baris Diklik */}
                              {isExpanded && (
                                <div className="history-accordion-panel">
                                  {/* Jam Shift */}
                                  <div className="accordion-row">
                                    <span className="accordion-label">Jam Shift</span>
                                    <span className="accordion-val">
                                      {shiftData
                                        ? `${shiftData.start_time?.slice(0, 5)} - ${shiftData.end_time?.slice(0, 5)} WIB`
                                        : '-'}
                                    </span>
                                  </div>

                                  {/* Status */}
                                  <div className="accordion-row">
                                    <span className="accordion-label">Status</span>
                                    <span className="accordion-val">
                                      {item.status
                                        ? item.status.charAt(0).toUpperCase() + item.status.slice(1)
                                        : 'Hadir'}
                                    </span>
                                  </div>

                                  {/* Lokasi (Hanya nama kantor, tanpa jarak & akurasi) */}
                                  <div className="accordion-row">
                                    <span className="accordion-label">Lokasi</span>
                                    <span className="accordion-val">
                                      {item.office_location?.name || item.officeLocation?.name || 'Kantor Pusat'}
                                    </span>
                                  </div>

                                  {/* Aksi Foto */}
                                  <div className="accordion-row accordion-action-row">
                                    <span className="accordion-label">Aksi</span>
                                    <div className="accordion-val">
                                      <button
                                        type="button"
                                        className="btn-pill-foto"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleOpenPhotoModal(item);
                                        }}
                                      >
                                        <IconCamera size={14} color="#2563eb" />
                                        <span>Foto</span>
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

              {/* Paginasi Pill di Bawah Tabel */}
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
            </div>
          ) : (
            /* ============================================================
               2. TAMPILAN KALENDER PRESENSI (Sesuai admin/calendar)
               ============================================================ */
            <div className="history-calendar-section">
              <div className="cal-scroll-wrapper">
                <div className="cal-grid-table">
                  {/* Header Nama Hari Banner Biru */}
                  <div className="cal-days-header-banner">
                    {dayNames.map((name, i) => (
                      <div key={i} className="cal-head-day-cell">
                        {name}
                      </div>
                    ))}
                  </div>

                  {/* Grid Tanggal Kalender */}
                  <div className="cal-cells-grid">
                    {/* Placeholder Awal Bulan */}
                    {emptyPrefixSlots.map((_, i) => (
                      <div key={`empty-${i}`} className="cal-cell-placeholder" />
                    ))}

                    {/* Hari-Hari dalam Bulan */}
                    {calendarDays.map((day) => {
                      const dayNum = parseInt(day.date.split('-')[2], 10);
                      const hasAtt = !!day.attendance;
                      const statusStr = day.status ? day.status.toLowerCase() : '';
                      const isLate = statusStr === 'telat';
                      const isHadir = statusStr === 'hadir';
                      const isAlpa = statusStr === 'alpa';
                      const isLibur = day.is_holiday;

                      let badgeClass = 'badge-status-neutral';
                      let badgeText = day.schedule?.shift ? 'Belum absen' : 'Tidak ada';

                      if (isHadir) {
                        badgeClass = 'badge-status-hadir';
                        badgeText = 'Hadir';
                      } else if (isLate) {
                        badgeClass = 'badge-status-telat';
                        badgeText = 'Terlambat';
                      } else if (isAlpa) {
                        badgeClass = 'badge-status-alpa';
                        badgeText = 'Alpa';
                      } else if (isLibur) {
                        badgeClass = 'badge-status-libur';
                        badgeText = day.holiday_name || 'Libur';
                      }

                      const shiftName = day.schedule?.shift?.name;

                      return (
                        <div
                          key={day.date}
                          className={`cal-cell-employee ${hasAtt ? 'interactive' : ''}`}
                          onClick={() => hasAtt && handleOpenPhotoModal(day.attendance)}
                          role={hasAtt ? 'button' : undefined}
                          tabIndex={hasAtt ? 0 : undefined}
                        >
                          <div className="cal-cell-emp-top">
                            <div className="cal-day-num">{dayNum}</div>
                            <div className="cal-emp-shift-name">
                              {shiftName || (isLibur ? (day.holiday_name || 'Libur') : '')}
                            </div>
                          </div>

                          <div className={`cal-emp-badge ${badgeClass}`}>
                            {badgeText}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Legenda Warna Kalender */}
              <div className="cal-legend-bar">
                <div className="cal-legend-items-wrap">
                  <div className="cal-legend-item">
                    <span className="legend-indicator legend-hadir" />
                    <span>Hadir</span>
                  </div>
                  <div className="cal-legend-item">
                    <span className="legend-indicator legend-telat" />
                    <span>Terlambat</span>
                  </div>
                  <div className="cal-legend-item">
                    <span className="legend-indicator legend-alpa" />
                    <span>Alpa</span>
                  </div>
                  <div className="cal-legend-item">
                    <span className="legend-indicator legend-libur" />
                    <span>Libur</span>
                  </div>
                </div>

                <div className="cal-legend-note">
                  * Klik tanggal bertanda untuk melihat detail presensi
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal Pop-up Foto Kehadiran */}
      {selectedAttendance && (
        <div className="photo-modal-backdrop" onClick={handleCloseModal}>
          <div className="photo-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="photo-modal-header">
              <span className="photo-modal-title">
                Foto Kehadiran ({formatDateDDMMYYYY(selectedAttendance.date)})
              </span>
              <button
                type="button"
                onClick={handleCloseModal}
                className="photo-modal-close-btn"
                aria-label="Tutup popup"
              >
                <IconClose size={20} />
              </button>
            </div>

            <div className="photo-modal-body">
              <div className="photo-display-container">
                {loadingPhoto ? (
                  <div className="photo-loading-text">Memuat foto selfie...</div>
                ) : photoUrl ? (
                  <img src={photoUrl} alt="Foto Kehadiran" className="selfie-full-image" />
                ) : (
                  <div className="photo-empty-text">Foto tidak tersedia.</div>
                )}
              </div>

              <div className="photo-info-summary">
                <div className="photo-info-item">
                  <span className="photo-item-label">Status:</span>
                  <span className="photo-item-val">
                    {selectedAttendance.status?.toUpperCase() || 'HADIR'}
                    {selectedAttendance.late_minutes > 0 ? ` (Telat ${selectedAttendance.late_minutes} Menit)` : ''}
                  </span>
                </div>
                <div className="photo-info-item">
                  <span className="photo-item-label">Check In:</span>
                  <span className="photo-item-val">{formatCheckIn(selectedAttendance.checked_in_at)}</span>
                </div>
                <div className="photo-info-item">
                  <span className="photo-item-label">Lokasi:</span>
                  <span className="photo-item-val">
                    {selectedAttendance.office_location?.name || selectedAttendance.officeLocation?.name || 'Kantor Pusat'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
};

export default PersonalHistoryPage;

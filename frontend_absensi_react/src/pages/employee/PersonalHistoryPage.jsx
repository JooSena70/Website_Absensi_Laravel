import { useState, useEffect, useCallback, useMemo } from 'react';
import AppLayout from '../../components/AppLayout';
import attendanceApi from '../../api/attendance';
import { useAuth } from '../../context/AuthContext';
import AttendanceDetailModal from '../../components/AttendanceDetailModal';
import {
  IconCalendarPicker,
  IconCamera,
  IconDotBlue,
  IconDotRedDown,
  IconChevronDoubleLeft,
  IconChevronLeft,
  IconChevronRight,
  IconChevronDoubleRight,
} from '../../components/Icons';
import './PersonalHistoryPage.css';

export const PersonalHistoryPage = () => {
  const { user: authUser } = useAuth();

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

  // Modal Detail & Foto Presensi
  const [selectedAttendance, setSelectedAttendance] = useState(null);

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

  // Handler Navigasi Bulan Panah Kiri & Kanan
  const handlePrevMonth = () => {
    const [y, m] = selectedMonth.split('-');
    const d = new Date(Number(y), Number(m) - 2, 1);
    const newY = d.getFullYear();
    const newM = String(d.getMonth() + 1).padStart(2, '0');
    setSelectedMonth(`${newY}-${newM}`);
  };

  const handleNextMonth = () => {
    const [y, m] = selectedMonth.split('-');
    const d = new Date(Number(y), Number(m), 1);
    const newY = d.getFullYear();
    const newM = String(d.getMonth() + 1).padStart(2, '0');
    setSelectedMonth(`${newY}-${newM}`);
  };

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

  // Buka modal pop-up detail & foto selfie
  const handleOpenDetail = (attendance) => {
    if (!attendance) return;
    const itemWithUser = {
      ...attendance,
      user: attendance.user || authUser,
    };
    setSelectedAttendance(itemWithUser);
  };

  // Klik tanggal kalender
  const handleDayClick = (day) => {
    if (day.attendance) {
      const itemWithUser = {
        ...day.attendance,
        user: day.attendance.user || authUser,
        schedule: day.schedule || day.attendance.schedule,
        date: day.date || day.attendance.date,
      };
      setSelectedAttendance(itemWithUser);
    }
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

        {/* Navigasi Bulan: < Bulan Tahun > di Kiri, Ikon Kalender di Kanan (Sesuai Ringkasan Tim) */}
        <div className="history-nav-toolbar">
          <div className="history-month-navigator">
            <button
              type="button"
              className="btn-month-nav-arrow"
              onClick={handlePrevMonth}
              aria-label="Bulan sebelumnya"
            >
              <IconChevronLeft size={16} />
            </button>
            <span className="history-month-title">{monthLabel}</span>
            <button
              type="button"
              className="btn-month-nav-arrow"
              onClick={handleNextMonth}
              aria-label="Bulan berikutnya"
            >
              <IconChevronRight size={16} />
            </button>
          </div>

          <div className="history-calendar-picker-btn">
            <IconCalendarPicker size={17} className="calendar-picker-icon-inline" />
            <input
              type="month"
              className="calendar-native-month-overlay"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Pilih Bulan"
            />
          </div>
        </div>

        {/* Kontainer Bagian Riwayat / Kalender */}
        <div className="history-content-card">
          {/* Header Card: Judul Mode di Kiri, Tab Switcher di Kanan */}
          <div className="history-card-header">
            <h2 className="history-card-subheading">
              {viewMode === 'table' ? 'Riwayat Kehadiran' : 'Kalender Presensi'}
            </h2>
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
               1. TAMPILAN TABEL RIWAYAT (Desain Modern Bersih)
               ============================================================ */
            <div className="history-table-section">
              <div className="history-table-wrapper">
                {/* Header Kolom Tabel Modern */}
                <div className="history-table-head">
                  <div className="col-history-tanggal">Tanggal</div>
                  <div className="col-history-shift">Shift</div>
                  <div className="col-history-checkin">Check In</div>
                  <div className="col-history-terlambat">Terlambat</div>
                </div>

                {/* Body Baris Tabel */}
                <div className="history-table-body">
                  {displayedHistory.length === 0 ? (
                    <div className="history-empty-cell">
                      Belum ada catatan kehadiran untuk bulan ini.
                    </div>
                  ) : (
                    displayedHistory.map((item) => {
                      const isExpanded = expandedRowId === item.id;
                      const isLate = (item.late_minutes ?? 0) > 0 || item.status === 'telat';
                      const shiftData = item.schedule?.shift;

                      return (
                        <div key={item.id} className="history-row-container">
                          {/* Baris Utama Tabel */}
                          <div
                            className={`history-main-row ${isExpanded ? 'row-expanded' : ''}`}
                            onClick={() => toggleRowAccordion(item.id)}
                          >
                            {/* Kolom Tanggal dengan Titik Toggle */}
                            <div className="cell-history-tanggal">
                              <button
                                type="button"
                                className="btn-toggle-dot"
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
                            <div className="cell-history-shift">
                              <span className="shift-text">
                                {shiftData?.name || '-'}
                              </span>
                            </div>

                            {/* Kolom Check In */}
                            <div className="cell-history-checkin">
                              <span className="checkin-text">
                                {formatCheckIn(item.checked_in_at)}
                              </span>
                            </div>

                            {/* Kolom Terlambat */}
                            <div className="cell-history-terlambat">
                              {isLate ? (
                                <span className="terlambat-text-red">
                                  {item.late_minutes > 0 ? `${item.late_minutes} Menit` : 'Telat'}
                                </span>
                              ) : (
                                <span className="terlambat-text-normal">-</span>
                              )}
                            </div>
                          </div>

                          {/* Accordion Dropdown Detail saat Baris Diklik */}
                          {isExpanded && (
                            <div className="history-detail-accordion">
                              <div className="accordion-data-row">
                                <span className="accordion-field-label">Jam Shift</span>
                                <span className="accordion-field-value">
                                  {shiftData
                                    ? `${shiftData.start_time?.slice(0, 5)} - ${shiftData.end_time?.slice(0, 5)} WIB`
                                    : '-'}
                                </span>
                              </div>

                              <div className="accordion-data-row">
                                <span className="accordion-field-label">Status</span>
                                <span
                                  className={`accordion-field-value ${
                                    isLate ? 'status-highlight-late' : 'status-highlight-ontime'
                                  }`}
                                >
                                  {item.status
                                    ? item.status.charAt(0).toUpperCase() + item.status.slice(1)
                                    : 'Hadir'}
                                </span>
                              </div>

                              <div className="accordion-data-row">
                                <span className="accordion-field-label">Lokasi</span>
                                <span className="accordion-field-value location-highlight">
                                  {item.office_location?.name || item.officeLocation?.name || 'Kantor Pusat'}
                                </span>
                              </div>

                              <div className="accordion-buttons-container">
                                <button
                                  type="button"
                                  className="btn-action-foto"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenDetail(item);
                                  }}
                                >
                                  <IconCamera size={14} color="#2563eb" />
                                  <span>Detail Presensi</span>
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

              {/* Paginasi Bulat / Circular */}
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
          ) : (
            /* ============================================================
               2. TAMPILAN KALENDER PRESENSI (Sesuai admin/calendar)
               ============================================================ */
            <div className="history-calendar-section">
              {/* Wrapper Scroll Horizontal di Mobile */}
              <div className="calendar-scroll-wrapper">
                <div className="calendar-grid-content">
                  {/* Header Hari: Banner Biru Tua Membulat */}
                  <div className="calendar-days-banner-header">
                    {dayNames.map((name, i) => (
                      <div key={i} className="banner-day-title">
                        {name}
                      </div>
                    ))}
                  </div>

                  {/* Grid 7 Kolom Tanggal */}
                  <div className="calendar-grid-cells">
                    {/* Kotak Kosong Placeholder Awal Bulan */}
                    {emptyPrefixSlots.map((_, i) => (
                      <div key={`empty-${i}`} className="calendar-cell-empty-slot" />
                    ))}

                    {/* Kotak Hari-Hari dalam Bulan */}
                    {calendarDays.map((day) => {
                      const dayNum = parseInt(day.date.split('-')[2], 10);
                      const hasAtt = !!day.attendance;
                      const statusStr = day.status ? day.status.toLowerCase() : '';
                      const isLate = statusStr === 'telat';
                      const isHadir = statusStr === 'hadir';
                      const isAlpa = statusStr === 'alpa';
                      const isLibur = day.is_holiday;
                      const hasCorrection = Boolean(
                        day.attendance?.corrections && day.attendance.corrections.length > 0
                      );

                      let dotClass = 'dot-status-neutral';
                      if (isHadir) dotClass = 'dot-status-hadir';
                      else if (isLate) dotClass = 'dot-status-telat';
                      else if (isAlpa) dotClass = 'dot-status-alpa';
                      else if (isLibur) dotClass = 'dot-status-libur';

                      const shiftName = day.schedule?.shift?.name;

                      return (
                        <div
                          key={day.date}
                          className={`calendar-cell-employee-modern ${
                            hasCorrection ? 'cell-dashed-border' : ''
                          } ${hasAtt ? 'interactive-cell' : ''}`}
                          onClick={() => handleDayClick(day)}
                          role={hasAtt ? 'button' : undefined}
                          tabIndex={hasAtt ? 0 : undefined}
                        >
                          <div className="cell-employee-top-info">
                            <span className="employee-cell-date-num">{dayNum}</span>
                            {shiftName && (
                              <span className="employee-cell-shift-tag">{shiftName}</span>
                            )}
                            {!shiftName && isLibur && (
                              <span className="employee-cell-shift-tag">
                                {day.holiday_name || 'Libur'}
                              </span>
                            )}
                          </div>

                          <div className="cell-employee-bottom-status">
                            <span className={`employee-status-bullet ${dotClass}`} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Legenda Bawah (Hadir, Terlambat, Alpa, Libur) */}
              <div className="calendar-legend-row-employee">
                <div className="legend-entry">
                  <span className="legend-circle-bullet dot-status-hadir" />
                  <span>Hadir</span>
                </div>
                <div className="legend-entry">
                  <span className="legend-circle-bullet dot-status-telat" />
                  <span>Terlambat</span>
                </div>
                <div className="legend-entry">
                  <span className="legend-circle-bullet dot-status-alpa" />
                  <span>Alpa</span>
                </div>
                <div className="legend-entry">
                  <span className="legend-circle-bullet dot-status-libur" />
                  <span>Libur</span>
                </div>
              </div>

              <div className="calendar-note-bottom">
                * Klik tanggal bertanda untuk melihat detail presensi
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal Detail Presensi Modern (Sesuai Desain Baru Pop Up) */}
      {selectedAttendance && (
        <AttendanceDetailModal
          item={selectedAttendance}
          onClose={() => setSelectedAttendance(null)}
        />
      )}
    </AppLayout>
  );
};

export default PersonalHistoryPage;

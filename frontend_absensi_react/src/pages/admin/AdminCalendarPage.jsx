import { useState, useEffect, useCallback, useMemo } from 'react';
import AppLayout from '../../components/AppLayout';
import attendanceApi from '../../api/attendance';
import adminApi from '../../api/admin';
import AttendanceDetailModal from '../../components/AttendanceDetailModal';
import {
  IconCalendarPicker,
  IconSearch,
  IconChevronLeft,
  IconChevronRight,
} from '../../components/Icons';
import './AdminCalendarPage.css';

export const AdminCalendarPage = () => {
  // Bulan aktif (default bulan sekarang YYYY-MM)
  const currentMonthStr = new Date().toISOString().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);

  // Mode Tampilan: 'summary' (Ringkasan Tim) atau 'employee' (Per Karyawan)
  const [mode, setMode] = useState('summary');

  // Data User untuk Pencarian Karyawan
  const [users, setUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // Data Kalender
  const [summaryDays, setSummaryDays] = useState([]);
  const [employeeData, setEmployeeData] = useState(null);
  const [loading, setLoading] = useState(false);

  // Modal Detail Absensi
  const [selectedAttendance, setSelectedAttendance] = useState(null);

  // Muat daftar karyawan aktif saat komponen dimuat
  useEffect(() => {
    adminApi
      .getUsers({ is_active: 1, per_page: 100 })
      .then((res) => {
        const userList = res.data?.data || res.data || [];
        setUsers(userList);
        if (userList.length > 0 && !selectedUserId) {
          setSelectedUserId(userList[0].id);
        }
      })
      .catch((err) => console.error('Gagal mengambil daftar karyawan:', err));
  }, []);

  // Muat data kalender berdasarkan mode yang dipilih
  const loadCalendarData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'summary') {
        const res = await attendanceApi.getCalendarSummary(selectedMonth);
        setSummaryDays(res.data?.days || []);
      } else if (mode === 'employee' && selectedUserId) {
        const res = await attendanceApi.getUserCalendar(selectedUserId, selectedMonth);
        setEmployeeData(res.data || null);
      }
    } catch (err) {
      console.error('Gagal memuat data kalender:', err);
    } finally {
      setLoading(false);
    }
  }, [mode, selectedMonth, selectedUserId]);

  useEffect(() => {
    loadCalendarData();
  }, [loadCalendarData]);

  // Format Label Bulan e.g. "October 2026"
  const monthLabel = useMemo(() => {
    try {
      const [y, m] = selectedMonth.split('-');
      const d = new Date(Number(y), Number(m) - 1, 1);
      return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    } catch {
      return selectedMonth;
    }
  }, [selectedMonth]);

  // Handler Navigasi Bulan Panah Kiri & Kanan (Mode Ringkasan Tim)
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

  // Handler Ganti Mode
  const handleSwitchMode = (newMode) => {
    setMode(newMode);
  };

  // Handler Pencarian Karyawan Secara Ketik (Nama atau NIK)
  const handleSearchInput = (e) => {
    const value = e.target.value;
    setSearchTerm(value);

    const query = value.toLowerCase().trim();
    if (!query) return;

    const matchedUser = users.find((u) => {
      const nameMatch = u.name && u.name.toLowerCase().includes(query);
      const nikMatch = u.employee_id && u.employee_id.toLowerCase().includes(query);
      const combinedMatch = `${u.name} (${u.employee_id})`.toLowerCase().includes(query);
      return nameMatch || nikMatch || combinedMatch;
    });

    if (matchedUser) {
      setSelectedUserId(matchedUser.id);
    }
  };

  // Handler Buka Detail Absensi Karyawan
  const handleDayClick = (day) => {
    if (day.attendance) {
      const itemWithUser = {
        ...day.attendance,
        user: employeeData?.user,
        schedule: day.schedule || day.attendance.schedule,
        date: day.date || day.attendance.date,
      };
      setSelectedAttendance(itemWithUser);
    }
  };

  // Hitung padding kotak kosong di awal bulan (0 = Minggu, 1 = Senin, dst)
  const daysArray = mode === 'summary' ? summaryDays : (employeeData?.days || []);
  const startDayIndex = daysArray.length > 0 ? new Date(daysArray[0].date).getDay() : 0;
  const emptyPrefixSlots = Array.from({ length: startDayIndex });

  const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

  return (
    <AppLayout>
      <div className="calendar-page-container">
        <h1 className="calendar-header-title">Kalender Presensi</h1>

        {/* Tab Switcher: Ringkasan Tim vs Per Karyawan */}
        <div className="calendar-mode-tabs-grid">
          <button
            type="button"
            className={`btn-calendar-tab ${mode === 'summary' ? 'active' : ''}`}
            onClick={() => handleSwitchMode('summary')}
          >
            Ringkasan Tim
          </button>
          <button
            type="button"
            className={`btn-calendar-tab ${mode === 'employee' ? 'active' : ''}`}
            onClick={() => handleSwitchMode('employee')}
          >
            Per Karyawan
          </button>
        </div>

        {/* Toolbar Sub-Kontrol Berdasarkan Mode */}
        {mode === 'summary' ? (
          /* Mode Ringkasan Tim: Navigasi Bulan < October 2026 > + Ikon Kalender di Kanan */
          <div className="summary-nav-toolbar">
            <div className="summary-month-navigator">
              <button
                type="button"
                className="btn-month-nav-arrow"
                onClick={handlePrevMonth}
                aria-label="Bulan sebelumnya"
              >
                <IconChevronLeft size={16} />
              </button>
              <span className="summary-month-title">{monthLabel}</span>
              <button
                type="button"
                className="btn-month-nav-arrow"
                onClick={handleNextMonth}
                aria-label="Bulan berikutnya"
              >
                <IconChevronRight size={16} />
              </button>
            </div>

            <div className="summary-calendar-picker-btn">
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
        ) : (
          /* Mode Per Karyawan: Input Cari Karyawan di Kiri + Pemilih Bulan di Kanan */
          <div className="employee-filter-toolbar-grid">
            <div className="employee-search-box">
              <input
                type="text"
                className="employee-search-text-input"
                placeholder=""
                value={searchTerm}
                onChange={handleSearchInput}
                aria-label="Cari Karyawan Nama atau NIK"
              />
              <IconSearch size={16} className="employee-search-icon-right pointer-events-none" />
            </div>

            <div className="employee-month-picker-box">
              <span className="employee-month-text">{monthLabel}</span>
              <IconCalendarPicker size={16} className="employee-month-icon-right pointer-events-none" />
              <input
                type="month"
                className="calendar-native-month-overlay"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                aria-label="Pilih Bulan"
              />
            </div>
          </div>
        )}

        {/* Kontainer Grid Kalender (Scrollable Horizontal di Mobile, Penuh di Desktop) */}
        <div className="calendar-view-card">
          <div className="calendar-scroll-wrapper">
            <div className="calendar-grid-content">
              {/* Header Nama Hari */}
              <div className={`calendar-days-header ${mode === 'employee' ? 'header-blue-banner' : 'header-minimal-text'}`}>
                {dayNames.map((name, i) => (
                  <div key={i} className="calendar-head-col">
                    {name}
                  </div>
                ))}
              </div>

              {/* Grid 7 Kolom Tanggal */}
              <div className="calendar-grid-cells">
                {/* Slot Kosong di Awal Bulan */}
                {emptyPrefixSlots.map((_, i) => (
                  <div key={`empty-${i}`} className="calendar-cell-empty-slot" />
                ))}

                {/* Kotak Hari-Hari dalam Bulan */}
                {daysArray.map((day) => {
                  const dayNum = parseInt(day.date.split('-')[2], 10);

                  if (mode === 'summary') {
                    // Mode Ringkasan Tim: 3 Titik Ringkasan (Jadwal, Hadir, Alpa) Sesuai Desain Baru
                    return (
                      <div key={day.date} className="calendar-cell-summary-modern">
                        <span className="summary-cell-date-num">{dayNum}</span>
                        <div className="summary-cell-stats-list">
                          <div className="summary-stat-item">
                            <span className="stat-bullet bullet-gray" />
                            <span className="stat-count text-muted-gray">{day.total_scheduled ?? 0}</span>
                          </div>
                          <div className="summary-stat-item">
                            <span className="stat-bullet bullet-green" />
                            <span className="stat-count text-green-accent">{(day.hadir || 0) + (day.telat || 0)}</span>
                          </div>
                          <div className="summary-stat-item">
                            <span className="stat-bullet bullet-red" />
                            <span className="stat-count text-red-accent">{day.alpa ?? 0}</span>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  // Mode Per Karyawan: Shift di Atas + Titik Status Bulat di Bawah (Bisa Diklik)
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
                      className={`calendar-cell-employee-modern ${hasCorrection ? 'cell-dashed-border' : ''} ${hasAtt ? 'interactive-cell' : ''}`}
                      onClick={() => handleDayClick(day)}
                    >
                      <div className="cell-employee-top-info">
                        <span className="employee-cell-date-num">{dayNum}</span>
                        {shiftName && (
                          <span className="employee-cell-shift-tag">{shiftName}</span>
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
        </div>

        {/* Legenda Bawah Sesuai Desain Baru Masing-Masing Mode */}
        {mode === 'summary' ? (
          <div className="calendar-legend-box-summary">
            <div className="legend-entry">
              <span className="legend-circle-bullet bullet-gray" />
              <span>Jadwal</span>
            </div>
            <div className="legend-entry">
              <span className="legend-circle-bullet bullet-green" />
              <span>Hadir</span>
            </div>
            <div className="legend-entry">
              <span className="legend-circle-bullet bullet-red" />
              <span>Alpa</span>
            </div>
          </div>
        ) : (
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
        )}
      </div>

      {/* Modal Detail Presensi Pop Up Baru */}
      {selectedAttendance && (
        <AttendanceDetailModal
          item={selectedAttendance}
          onClose={() => setSelectedAttendance(null)}
        />
      )}
    </AppLayout>
  );
};

export default AdminCalendarPage;

import { useState, useEffect, useCallback, useMemo } from 'react';
import AppLayout from '../../components/AppLayout';
import attendanceApi from '../../api/attendance';
import adminApi from '../../api/admin';
import AttendanceDetailModal from '../../components/AttendanceDetailModal';
import {
  IconCalendarPicker,
  IconSearch,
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
      <div className="calendar-main-card">
        <h1 className="calendar-header-title">Kalender Presensi</h1>

        {/* Toolbar Kontrol Sesuai Format kalender_presensi_per_karyawan_revisi_2.png */}
        <div className="calendar-toolbar-box">
          {mode === 'summary' ? (
            <>
              {/* Baris 1: Mode Toggle Sesuai Gambar */}
              <div className="toolbar-mode-row">
                <button
                  type="button"
                  className="btn-mode-pill active"
                  onClick={() => handleSwitchMode('summary')}
                >
                  Ringkasan Tim
                </button>
                <button
                  type="button"
                  className="btn-mode-pill"
                  onClick={() => handleSwitchMode('employee')}
                >
                  Per Karyawan
                </button>
              </div>

              {/* Baris 2: Pemilih Bulan di Tengah Simetris (Ringkasan Tim) */}
              <div className="toolbar-month-center-row">
                <div className="cal-month-pill-wrap">
                  <span className="cal-month-text">{monthLabel}</span>
                  <IconCalendarPicker size={16} className="cal-picker-icon" />
                  <input
                    type="month"
                    className="cal-month-hidden-input"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    aria-label="Pilih Bulan"
                  />
                </div>
              </div>
            </>
          ) : (
            /* Mode Per Karyawan: Format Simetris Masing-Masing 2 (2x2) Sesuai kalender_presensi_per_karyawan_revisi_2.png */
            <div className="toolbar-grid-2x2">
              {/* Baris 1 Kolom 1: Ringkasan Tim */}
              <button
                type="button"
                className="btn-mode-pill"
                onClick={() => handleSwitchMode('summary')}
              >
                Ringkasan Tim
              </button>

              {/* Baris 1 Kolom 2: Per Karyawan (Aktif) */}
              <button
                type="button"
                className="btn-mode-pill active"
                onClick={() => handleSwitchMode('employee')}
              >
                Per Karyawan
              </button>

              {/* Baris 2 Kolom 1: Pencarian Karyawan Ketik (Hanya Ikon Kaca Pembesar, Tanpa Dropdown) */}
              <div className="cal-search-pill-wrap">
                <input
                  type="text"
                  className="cal-search-input"
                  placeholder="Cari..."
                  value={searchTerm}
                  onChange={handleSearchInput}
                  aria-label="Cari Karyawan Nama atau NIK"
                />
                <IconSearch size={16} className="cal-search-icon pointer-events-none" />
              </div>

              {/* Baris 2 Kolom 2: Pemilih Bulan */}
              <div className="cal-month-pill-wrap-cell">
                <span className="cal-month-text">{monthLabel}</span>
                <IconCalendarPicker size={16} className="cal-picker-icon" />
                <input
                  type="month"
                  className="cal-month-hidden-input"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  aria-label="Pilih Bulan"
                />
              </div>
            </div>
          )}
        </div>

        {/* Kontainer Kalender (Scrollable di Mobile) */}
        <div className="cal-scroll-container">
          <div className="cal-grid-table">
            {/* Header Nama Hari Banner Biru */}
            <div className="cal-days-header-banner">
              {dayNames.map((name, i) => (
                <div key={i} className="cal-head-day-cell">
                  {name}
                </div>
              ))}
            </div>

            {/* Grid Kotak Kalender */}
            <div className="cal-cells-grid">
              {/* Kotak Placeholder Awal Bulan */}
              {emptyPrefixSlots.map((_, i) => (
                <div key={`empty-${i}`} className="cal-cell-placeholder" />
              ))}

              {/* Kotak Hari-Hari dalam Bulan */}
              {daysArray.map((day) => {
                const dayNum = parseInt(day.date.split('-')[2], 10);

                if (mode === 'summary') {
                  // Mode Ringkasan Tim (Hanya Tampilan, Tidak Perlu Klik)
                  return (
                    <div key={day.date} className="cal-cell-summary">
                      <div className="cal-day-num">{dayNum}</div>
                      <div className="cal-stat-line">
                        <span>Jadwal:</span>
                        <span>{day.total_scheduled ?? 0}</span>
                      </div>
                      <div className="cal-stat-line stat-green">
                        <span>Hadir:</span>
                        <span>{(day.hadir || 0) + (day.telat || 0)}</span>
                      </div>
                      <div className="cal-stat-line stat-red">
                        <span>Alpa:</span>
                        <span>{day.alpa ?? 0}</span>
                      </div>
                      <div className="cal-stat-line">
                        <span>Belum:</span>
                        <span>{day.belum_absen ?? 0}</span>
                      </div>
                    </div>
                  );
                }

                // Mode Per Karyawan (Bisa Di-klik untuk Detail)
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
                  badgeText = 'Telat';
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
                    onClick={() => handleDayClick(day)}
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
            {mode === 'employee' ? '* Klik tanggal bertanda untuk melihat detail presensi' : ''}
          </div>
        </div>
      </div>

      {/* Modal Detail Presensi Remake */}
      <AttendanceDetailModal
        item={selectedAttendance}
        onClose={() => setSelectedAttendance(null)}
      />
    </AppLayout>
  );
};

export default AdminCalendarPage;

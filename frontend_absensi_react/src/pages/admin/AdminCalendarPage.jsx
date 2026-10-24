import { useState, useEffect, useCallback } from 'react';
import AppLayout from '../../components/AppLayout';
import attendanceApi from '../../api/attendance';
import adminApi from '../../api/admin';
import LocationMap from '../../components/LocationMap';
import './AdminCalendarPage.css';

export const AdminCalendarPage = () => {
  // Bulan aktif (default bulan sekarang YYYY-MM)
  const currentMonthStr = new Date().toISOString().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);

  // Mode Tampilan: 'summary' (Seluruh Tim) atau 'employee' (Per Karyawan)
  const [mode, setMode] = useState('summary');

  // Data User untuk Dropdown Karyawan
  const [users, setUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState('');

  // Data Kalender
  const [summaryDays, setSummaryDays] = useState([]);
  const [employeeData, setEmployeeData] = useState(null);
  const [loading, setLoading] = useState(false);

  // Modal Rincian Hari / Detail Absensi
  const [selectedDaySummary, setSelectedDaySummary] = useState(null);
  const [selectedAttendance, setSelectedAttendance] = useState(null);
  const [photoBlobUrl, setPhotoBlobUrl] = useState(null);
  const [loadingPhoto, setLoadingPhoto] = useState(false);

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

  // Handler Navigasi Bulan (Sebelumnya & Berikutnya)
  const handleMonthChange = (offset) => {
    const [year, month] = selectedMonth.split('-').map(Number);
    const date = new Date(year, month - 1 + offset, 1);
    const newMonthStr = date.toISOString().slice(0, 7);
    setSelectedMonth(newMonthStr);
  };

  // Handler Buka Detail Absensi Karyawan
  const handleOpenAttendanceDetail = async (attendance) => {
    setSelectedAttendance(attendance);
    if (!attendance || !attendance.id || ['alpa', 'izin', 'sakit', 'cuti'].includes(attendance.status)) {
      return;
    }

    setLoadingPhoto(true);
    try {
      const res = await attendanceApi.getPhotoBlob(attendance.id);
      const url = URL.createObjectURL(res.data);
      setPhotoBlobUrl(url);
    } catch (err) {
      console.error('Gagal memuat foto selfie:', err);
      setPhotoBlobUrl(null);
    } finally {
      setLoadingPhoto(false);
    }
  };

  const handleCloseDetail = () => {
    if (photoBlobUrl) {
      URL.revokeObjectURL(photoBlobUrl);
    }
    setSelectedAttendance(null);
    setPhotoBlobUrl(null);
    setSelectedDaySummary(null);
  };

  // Hitung padding kotak kosong di awal bulan (0 = Minggu, 1 = Senin, dst)
  const daysArray = mode === 'summary' ? summaryDays : (employeeData?.days || []);
  const startDayIndex = daysArray.length > 0 ? new Date(daysArray[0].date).getDay() : 0;
  const emptyPrefixSlots = Array.from({ length: startDayIndex });

  const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

  return (
    <AppLayout title="Kalender Monitoring Presensi">
      <div className="calendar-page-container">
        {/* Toolbar Kontrol */}
        <div className="calendar-toolbar">
          {/* Pemilih Mode Tampilan */}
          <div className="calendar-mode-toggle">
            <button
              type="button"
              className={`btn-mode ${mode === 'summary' ? 'active' : ''}`}
              onClick={() => setMode('summary')}
            >
              Ringkasan Tim
            </button>
            <button
              type="button"
              className={`btn-mode ${mode === 'employee' ? 'active' : ''}`}
              onClick={() => setMode('employee')}
            >
              Per Karyawan
            </button>
          </div>

          {/* Pemilih Karyawan (Jika mode 'employee' aktif) */}
          {mode === 'employee' && (
            <div>
              <select
                className="user-picker-select"
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.employee_id})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Kontrol Bulan */}
          <div className="calendar-nav-group">
            <button
              type="button"
              className="btn-cal-nav"
              onClick={() => handleMonthChange(-1)}
            >
              &larr; Bulan Lalu
            </button>
            <input
              type="month"
              className="month-picker-input"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
            />
            <button
              type="button"
              className="btn-cal-nav"
              onClick={() => handleMonthChange(1)}
            >
              Bulan Depan &rarr;
            </button>
            {selectedMonth !== currentMonthStr && (
              <button
                type="button"
                className="btn-cal-nav"
                onClick={() => setSelectedMonth(currentMonthStr)}
              >
                Bulan Ini
              </button>
            )}
          </div>
        </div>

        {/* Grid Kalender */}
        <div className="cal-grid-wrapper">
          <div className="cal-grid">
            {/* Header Nama Hari */}
            {dayNames.map((name, i) => (
              <div key={i} className="cal-head-day">
                {name}
              </div>
            ))}

            {/* Kotak Kosong Awal Bulan */}
            {emptyPrefixSlots.map((_, i) => (
              <div key={`empty-${i}`} className="cal-cell-empty" />
            ))}

            {/* Kotak Hari dalam Bulan */}
            {daysArray.map((day) => {
              const dayNum = parseInt(day.date.split('-')[2], 10);

              if (mode === 'summary') {
                // Tampilan Mode Ringkasan Tim
                return (
                  <div
                    key={day.date}
                    className={`cal-day-cell clickable ${day.is_holiday ? 'holiday' : ''}`}
                    onClick={() => setSelectedDaySummary(day)}
                  >
                    <div className="cal-day-header">
                      <span className="cal-day-number">{dayNum}</span>
                      {day.is_holiday && (
                        <span className="cal-holiday-tag" title={day.holiday_name}>
                          {day.holiday_name || 'Libur'}
                        </span>
                      )}
                    </div>

                    <div className="cal-day-stats">
                      <div className="stat-row-item">
                        <span>Jadwal:</span>
                        <strong>{day.total_scheduled}</strong>
                      </div>
                      <div className="stat-row-item">
                        <span>Hadir:</span>
                        <span className="stat-hadir-count">
                          {day.hadir + day.telat}
                        </span>
                      </div>
                      <div className="stat-row-item">
                        <span>Alpa:</span>
                        <span className="stat-alpa-count">{day.alpa}</span>
                      </div>
                      <div className="stat-row-item">
                        <span>Belum:</span>
                        <span>{day.belum_absen}</span>
                      </div>
                    </div>
                  </div>
                );
              }

              // Tampilan Mode Per Karyawan
              const hasAtt = !!day.attendance;
              return (
                <div
                  key={day.date}
                  className={`cal-day-cell ${hasAtt ? 'clickable' : ''} ${day.is_holiday ? 'holiday' : ''}`}
                  onClick={() => hasAtt && handleOpenAttendanceDetail(day.attendance)}
                >
                  <div className="cal-day-header">
                    <span className="cal-day-number">{dayNum}</span>
                    {day.is_holiday && (
                      <span className="cal-holiday-tag" title={day.holiday_name}>
                        {day.holiday_name || 'Libur'}
                      </span>
                    )}
                  </div>

                  <div className="cal-employee-status">
                    {day.schedule?.shift ? (
                      <div className="cal-shift-badge">
                        {day.schedule.shift.name}
                      </div>
                    ) : (
                      <div className="cal-shift-badge">-</div>
                    )}

                    <span className={`cal-status-pill status-pill-${day.status}`}>
                      {day.status === 'telat' && day.attendance?.late_minutes
                        ? `Telat ${day.attendance.late_minutes}m`
                        : day.status}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Legenda Keterangan */}
        <div className="cal-legend-bar">
          <span className="cal-legend-item">
            <span className="legend-box legend-box-hadir" /> Hadir
          </span>
          <span className="cal-legend-item">
            <span className="legend-box legend-box-telat" /> Terlambat
          </span>
          <span className="cal-legend-item">
            <span className="legend-box legend-box-alpa" /> Alpa
          </span>
          <span className="cal-legend-item">
            <span className="legend-box legend-box-libur" /> Libur
          </span>
          <span style={{ marginLeft: 'auto', fontSize: '11px', color: '#555' }}>
            * Klik tanggal untuk melihat rincian absensi
          </span>
        </div>
      </div>

      {/* Modal 1: Rincian Hari pada Mode Ringkasan Tim */}
      {selectedDaySummary && (
        <div className="cal-modal-overlay" onClick={handleCloseDetail}>
          <div className="cal-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="cal-modal-header">
              <h3 className="cal-modal-title">
                Ringkasan Kehadiran: Tanggal {selectedDaySummary.date}
              </h3>
              <button type="button" className="btn-close-cal-modal" onClick={handleCloseDetail}>
                Tutup [X]
              </button>
            </div>

            <div>
              {selectedDaySummary.is_holiday && (
                <div style={{ marginBottom: '10px', fontWeight: 'bold' }}>
                  Hari Libur: {selectedDaySummary.holiday_name || 'Libur Nasional'}
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: '8px', textAlign: 'center', marginBottom: '14px' }}>
                <div style={{ border: '1px solid #000', padding: '8px' }}>
                  <div style={{ fontSize: '11px', color: '#555' }}>TERJADWAL</div>
                  <div style={{ fontSize: '18px', fontWeight: 'bold' }}>{selectedDaySummary.total_scheduled}</div>
                </div>
                <div style={{ border: '1px solid #000', padding: '8px' }}>
                  <div style={{ fontSize: '11px', color: '#555' }}>HADIR TEPAT</div>
                  <div style={{ fontSize: '18px', fontWeight: 'bold' }}>{selectedDaySummary.hadir}</div>
                </div>
                <div style={{ border: '1px solid #000', padding: '8px' }}>
                  <div style={{ fontSize: '11px', color: '#555' }}>TERLAMBAT</div>
                  <div style={{ fontSize: '18px', fontWeight: 'bold' }}>{selectedDaySummary.telat}</div>
                </div>
                <div style={{ border: '1px solid #000', padding: '8px' }}>
                  <div style={{ fontSize: '11px', color: '#555' }}>ALPA</div>
                  <div style={{ fontSize: '18px', fontWeight: 'bold' }}>{selectedDaySummary.alpa}</div>
                </div>
                <div style={{ border: '1px solid #000', padding: '8px' }}>
                  <div style={{ fontSize: '11px', color: '#555' }}>BELUM ABSEN</div>
                  <div style={{ fontSize: '18px', fontWeight: 'bold' }}>{selectedDaySummary.belum_absen}</div>
                </div>
              </div>

              <div style={{ textAlign: 'right' }}>
                <a
                  href={`/admin/monitoring`}
                  className="btn-cal-nav"
                  style={{ textDecoration: 'none', display: 'inline-block' }}
                >
                  Buka Monitoring Harian &rarr;
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Detail Absensi, Foto Selfie & Peta GPS (Mode Karyawan) */}
      {selectedAttendance && (
        <div className="cal-modal-overlay" onClick={handleCloseDetail}>
          <div className="cal-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="cal-modal-header">
              <h3 className="cal-modal-title">
                Detail Presensi: {selectedAttendance.date}
              </h3>
              <button type="button" className="btn-close-cal-modal" onClick={handleCloseDetail}>
                Tutup [X]
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              <div>
                <div style={{ border: '1px solid #ccc', padding: '10px', marginBottom: '10px', fontSize: '13px' }}>
                  <div>Waktu: <strong>{selectedAttendance.checked_in_at ? new Date(selectedAttendance.checked_in_at).toLocaleTimeString('id-ID') : '-'}</strong></div>
                  <div>Status: <strong>{selectedAttendance.status}</strong></div>
                  {selectedAttendance.late_minutes > 0 && (
                    <div>Terlambat: <strong>{selectedAttendance.late_minutes} Menit</strong></div>
                  )}
                  <div>
                    Jarak: <strong>{(selectedAttendance.distance_m ?? selectedAttendance.distance_meters) != null ? `${Math.round(selectedAttendance.distance_m ?? selectedAttendance.distance_meters)} m` : '-'}</strong>
                  </div>
                  <div>
                    Akurasi GPS: <strong>{(selectedAttendance.accuracy_m ?? selectedAttendance.accuracy_meters) != null ? `±${Math.round(selectedAttendance.accuracy_m ?? selectedAttendance.accuracy_meters)} m` : '-'}</strong>
                  </div>
                </div>

                <div style={{ border: '1px solid #ccc', padding: '10px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 'bold', marginBottom: '6px' }}>Foto Selfie</div>
                  {loadingPhoto ? (
                    <div style={{ textAlign: 'center', padding: '20px', fontSize: '12px' }}>Memuat foto...</div>
                  ) : photoBlobUrl ? (
                    <img
                      src={photoBlobUrl}
                      alt="Selfie Presensi"
                      style={{ width: '100%', maxHeight: '200px', objectFit: 'cover', border: '1px solid #000' }}
                    />
                  ) : (
                    <div style={{ textAlign: 'center', padding: '20px', fontSize: '12px', color: '#777' }}>
                      Foto tidak tersedia.
                    </div>
                  )}
                </div>
              </div>

              <div>
                <div style={{ border: '1px solid #ccc', padding: '10px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 'bold', marginBottom: '6px' }}>Titik GPS Presensi</div>
                  <LocationMap
                    attendanceLat={selectedAttendance.latitude}
                    attendanceLng={selectedAttendance.longitude}
                    employeeName={employeeData?.user?.name}
                    officeLat={(selectedAttendance.office_location || selectedAttendance.officeLocation)?.latitude}
                    officeLng={(selectedAttendance.office_location || selectedAttendance.officeLocation)?.longitude}
                    officeName={(selectedAttendance.office_location || selectedAttendance.officeLocation)?.name}
                    officeRadius={(selectedAttendance.office_location || selectedAttendance.officeLocation)?.radius_m || 50}
                    distanceMeters={selectedAttendance.distance_m ?? selectedAttendance.distance_meters}
                    accuracy={selectedAttendance.accuracy_m ?? selectedAttendance.accuracy_meters}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
};

export default AdminCalendarPage;

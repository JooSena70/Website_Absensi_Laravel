import { useState, useEffect, useCallback } from 'react';
import AppLayout from '../../components/AppLayout';
import MonthCalendar from '../../components/MonthCalendar';
import attendanceApi from '../../api/attendance';
import './PersonalHistoryPage.css';

export const PersonalHistoryPage = () => {
  // Bulan aktif: YYYY-MM (default: bulan saat ini)
  const currentMonthStr = new Date().toISOString().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);
  const [viewMode, setViewMode] = useState('calendar'); // 'calendar' | 'table'

  const [calendarDays, setCalendarDays] = useState([]);
  const [historyList, setHistoryList] = useState([]);
  const [loading, setLoading] = useState(true);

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
        attendanceApi.getHistory(selectedMonth),
      ]);

      setCalendarDays(calRes.data?.days || []);
      setHistoryList(histRes.data?.data || []);
    } catch (err) {
      console.error('Gagal mengambil data riwayat presensi:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedMonth]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Handler navigasi bulan sebelumnya / sesudahnya
  const changeMonth = (delta) => {
    const [year, month] = selectedMonth.split('-').map(Number);
    const date = new Date(year, month - 1 + delta, 1);
    const nextMonthStr = date.toISOString().slice(0, 7);
    setSelectedMonth(nextMonthStr);
  };

  // Buka modal pop-up foto selfie
  const handleOpenDetailModal = async (attendance) => {
    setSelectedAttendance(attendance);
    if (!attendance) return;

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

  return (
    <AppLayout title="Riwayat & Kalender Kehadiran Saya">
      <div className="history-container">
        {/* Toolbar: Filter Bulan & Switcher Kalender/Tabel */}
        <div className="history-toolbar">
          <div className="month-selector">
            <button type="button" onClick={() => changeMonth(-1)} className="btn-month-nav">
              &lt;
            </button>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="month-input"
            />
            <button type="button" onClick={() => changeMonth(1)} className="btn-month-nav">
              &gt;
            </button>
          </div>

          <div className="view-mode-tabs">
            <button
              type="button"
              className={`tab-btn ${viewMode === 'calendar' ? 'active' : ''}`}
              onClick={() => setViewMode('calendar')}
            >
              📅 Kalender
            </button>
            <button
              type="button"
              className={`tab-btn ${viewMode === 'table' ? 'active' : ''}`}
              onClick={() => setViewMode('table')}
            >
              📋 Tabel Riwayat
            </button>
          </div>
        </div>

        {/* Konten Utama */}
        {loading ? (
          <div className="table-card empty-state-box">Memuat data riwayat presensi...</div>
        ) : viewMode === 'calendar' ? (
          /* Tampilan Kalender Grid */
          <MonthCalendar
            days={calendarDays}
            monthStr={selectedMonth}
            onSelectAttendance={handleOpenDetailModal}
          />
        ) : (
          /* Tampilan Tabel Riwayat */
          <div className="table-card">
            {historyList.length === 0 ? (
              <div className="empty-state-box">
                Belum ada data absensi untuk bulan {selectedMonth}.
              </div>
            ) : (
              <table className="history-table">
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Tanggal</th>
                    <th>Shift</th>
                    <th>Jam Shift</th>
                    <th>Check-in</th>
                    <th>Status</th>
                    <th>Keterlambatan</th>
                    <th>Lokasi & Jarak</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {historyList.map((item, index) => (
                    <tr key={item.id}>
                      <td>{index + 1}</td>
                      <td><strong>{item.date}</strong></td>
                      <td>{item.schedule?.shift?.name || '-'}</td>
                      <td>
                        {item.schedule?.shift
                          ? `${item.schedule.shift.start_time.slice(0, 5)} - ${item.schedule.shift.end_time.slice(0, 5)} WIB`
                          : '-'}
                      </td>
                      <td>{item.checked_in_at ? `${item.checked_in_at.slice(11, 19)} WIB` : '-'}</td>
                      <td>
                        <span className={`status-badge status-${item.status}`}>
                          {item.status}
                        </span>
                      </td>
                      <td>
                        {item.late_minutes > 0 ? (
                          <span style={{ color: '#b45309', fontWeight: 'bold' }}>
                            {item.late_minutes} Menit
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td>
                        {item.office_location?.name || 'Kantor'}<br />
                        <span style={{ fontSize: '11px', color: '#64748b' }}>
                          Jarak: {item.distance_m}m | Akurasi: ±{item.accuracy_m}m
                        </span>
                      </td>
                      <td>
                        {item.photo_path && (
                          <button
                            type="button"
                            onClick={() => handleOpenDetailModal(item)}
                            className="btn-view-photo"
                          >
                            📷 Foto
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* Modal Detail Presensi & Foto Selfie */}
      {selectedAttendance && (
        <div className="modal-backdrop" onClick={handleCloseModal}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span className="modal-title">
                Detail Presensi: {selectedAttendance.date}
              </span>
              <button type="button" onClick={handleCloseModal} className="modal-close-btn">
                ✕
              </button>
            </div>

            <div className="modal-body">
              <div className="modal-photo-container">
                {loadingPhoto ? (
                  <span style={{ color: '#94a3b8' }}>Memuat foto...</span>
                ) : photoUrl ? (
                  <img src={photoUrl} alt="Foto Selfie" className="modal-photo-img" />
                ) : (
                  <span style={{ color: '#94a3b8' }}>Foto tidak tersedia</span>
                )}
              </div>

              <div className="modal-info-list">
                <div>
                  <strong>Status :</strong>{' '}
                  <span className={`status-badge status-${selectedAttendance.status}`}>
                    {selectedAttendance.status?.toUpperCase()}
                  </span>
                  {selectedAttendance.late_minutes > 0 && ` (Telat ${selectedAttendance.late_minutes} menit)`}
                </div>
                <div>
                  <strong>Jam Check-in:</strong>{' '}
                  {selectedAttendance.checked_in_at ? `${selectedAttendance.checked_in_at.slice(11, 19)} WIB` : '-'}
                </div>
                <div>
                  <strong>Lokasi Kantor:</strong> {selectedAttendance.office_location?.name || 'Kantor Pusat'}
                </div>
                <div>
                  <strong>Jarak ke Kantor:</strong> {selectedAttendance.distance_m} meter
                </div>
                <div>
                  <strong>Akurasi GPS:</strong> ±{selectedAttendance.accuracy_m} meter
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

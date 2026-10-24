import { useState, useEffect, useCallback } from 'react';
import AppLayout from '../../components/AppLayout';
import attendanceApi from '../../api/attendance';
import './SupervisorDashboardPage.css';

export const SupervisorDashboardPage = () => {
  // Tanggal monitoring yang dipilih (default: hari ini YYYY-MM-DD)
  const todayStr = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState(todayStr);

  // State data ringkasan angka & daftar absensi tim
  const [summaryData, setSummaryData] = useState(null);
  const [attendanceList, setAttendanceList] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filter & Search
  const [statusFilter, setStatusFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // Modal Foto & Detail Selfie
  const [selectedAttendance, setSelectedAttendance] = useState(null);
  const [photoUrl, setPhotoUrl] = useState(null);
  const [loadingPhoto, setLoadingPhoto] = useState(false);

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
          per_page: 50,
        }),
      ]);

      setSummaryData(sumRes.data);
      setAttendanceList(listRes.data?.data || []);
    } catch (err) {
      console.error('Gagal mengambil data monitoring dashboard atasan:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedDate, statusFilter, searchTerm]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Handler Buka Pop-up Foto Selfie
  const handleOpenPhotoModal = async (attendance) => {
    setSelectedAttendance(attendance);
    if (!attendance) return;

    setLoadingPhoto(true);
    try {
      const response = await attendanceApi.getPhotoBlob(attendance.id);
      const url = URL.createObjectURL(response.data);
      setPhotoUrl(url);
    } catch (err) {
      console.error('Gagal memuat foto selfie:', err);
      setPhotoUrl(null);
    } finally {
      setLoadingPhoto(false);
    }
  };

  const handleCloseModal = () => {
    if (photoUrl) {
      URL.revokeObjectURL(photoUrl);
    }
    setSelectedAttendance(null);
    setPhotoUrl(null);
  };

  const summary = summaryData?.summary || {};

  return (
    <AppLayout title="Monitoring Tim (Atasan)">
      <div className="supervisor-dashboard">
        {/* Header Kontrol Tanggal */}
        <div className="dashboard-controls">
          <div className="date-filter-group">
            <span className="date-filter-label">Tanggal Monitoring:</span>
            <input
              type="date"
              className="date-input"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
            {selectedDate !== todayStr && (
              <button
                type="button"
                className="btn-today"
                onClick={() => setSelectedDate(todayStr)}
              >
                Hari Ini
              </button>
            )}
          </div>

          {summaryData?.is_holiday && (
            <div className="holiday-banner">
              🏖️ <strong>Hari Libur:</strong> {summaryData.holiday?.description || 'Libur Nasional'}
            </div>
          )}
        </div>

        {/* Kartu Ringkasan Angka */}
        <div className="stats-grid">
          <div className="stat-card total">
            <span className="stat-title">Terjadwal</span>
            <span className="stat-value">{summary.total_scheduled ?? 0}</span>
          </div>
          <div className="stat-card hadir">
            <span className="stat-title">Hadir Tepat</span>
            <span className="stat-value">{summary.hadir ?? 0}</span>
          </div>
          <div className="stat-card telat">
            <span className="stat-title">Terlambat</span>
            <span className="stat-value">{summary.telat ?? 0}</span>
          </div>
          <div className="stat-card alpa">
            <span className="stat-title">Alpa</span>
            <span className="stat-value">{summary.alpa ?? 0}</span>
          </div>
          <div className="stat-card belum">
            <span className="stat-title">Belum Absen</span>
            <span className="stat-value">{summary.belum_absen ?? 0}</span>
          </div>
        </div>

        {/* Bagian Tabel Kehadiran Tim */}
        <div className="table-section">
          <div className="table-toolbar">
            <div className="table-toolbar-left">
              <input
                type="text"
                placeholder="Cari nama atau NIK..."
                className="search-input"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <select
                className="status-filter-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">Semua Status</option>
                <option value="hadir">Hadir Tepat Waktu</option>
                <option value="telat">Terlambat</option>
                <option value="alpa">Alpa</option>
                <option value="izin">Izin</option>
                <option value="sakit">Sakit</option>
                <option value="cuti">Cuti</option>
              </select>
            </div>
            <span style={{ fontSize: '13px', color: '#64748b' }}>
              Total: <strong>{attendanceList.length}</strong> catatan
            </span>
          </div>

          <div className="table-wrapper">
            {loading ? (
              <div className="empty-state">Memuat data monitoring kehadiran...</div>
            ) : attendanceList.length === 0 ? (
              <div className="empty-state">
                Tidak ada data absensi yang ditemukan untuk tanggal dan filter ini.
              </div>
            ) : (
              <table className="attendance-table">
                <thead>
                  <tr>
                    <th>Bawahan</th>
                    <th>Shift</th>
                    <th>Jam Absen</th>
                    <th>Status</th>
                    <th>Jarak ke Kantor</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {attendanceList.map((att) => (
                    <tr key={att.id}>
                      <td>
                        <div className="user-name">{att.user?.name || '-'}</div>
                        <div className="user-emp-id">{att.user?.employee_id}</div>
                      </td>
                      <td>
                        <strong>{att.schedule?.shift?.name || '-'}</strong>
                        <div style={{ fontSize: '12px', color: '#64748b' }}>
                          {att.schedule?.shift?.start_time?.slice(0, 5)} - {att.schedule?.shift?.end_time?.slice(0, 5)}
                        </div>
                      </td>
                      <td>
                        {att.checked_in_at ? (
                          <>
                            <strong>{att.checked_in_at.slice(11, 16)}</strong> WIB
                          </>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>-</span>
                        )}
                      </td>
                      <td>
                        <span className={`status-badge ${att.status}`}>
                          {att.status}
                        </span>
                        {att.status === 'telat' && att.late_minutes > 0 && (
                          <span className="late-info">+{att.late_minutes} menit</span>
                        )}
                      </td>
                      <td>
                        {att.distance_m !== null ? (
                          <div className="gps-info">
                            {att.distance_m} meter
                            <div className="gps-accuracy">Akurasi: ±{att.accuracy_m} m</div>
                          </div>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>-</span>
                        )}
                      </td>
                      <td>
                        {att.photo_path ? (
                          <button
                            type="button"
                            className="btn-view-photo"
                            onClick={() => handleOpenPhotoModal(att)}
                          >
                            Lihat Foto
                          </button>
                        ) : (
                          <span style={{ fontSize: '12px', color: '#94a3b8' }}>Tanpa Foto</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Modal Pop-up Pratinjau Foto Selfie & Lokasi */}
        {selectedAttendance && (
          <div className="modal-overlay" onClick={handleCloseModal}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3 className="modal-title">
                  Detail Absensi: {selectedAttendance.user?.name}
                </h3>
                <button type="button" className="btn-close-modal" onClick={handleCloseModal}>
                  &times;
                </button>
              </div>

              <div className="modal-body">
                <div className="photo-preview-container">
                  {loadingPhoto ? (
                    <span style={{ color: '#64748b', fontSize: '14px' }}>Memuat foto selfie...</span>
                  ) : photoUrl ? (
                    <img src={photoUrl} alt="Foto Selfie Presensi" className="selfie-image" />
                  ) : (
                    <span style={{ color: '#ef4444', fontSize: '14px' }}>Foto tidak tersedia</span>
                  )}
                </div>

                <div className="detail-list">
                  <div className="detail-row">
                    <span className="detail-label">Nomor Karyawan:</span>
                    <span className="detail-value">{selectedAttendance.user?.employee_id}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Shift:</span>
                    <span className="detail-value">{selectedAttendance.schedule?.shift?.name}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Waktu Check-In:</span>
                    <span className="detail-value">
                      {selectedAttendance.checked_in_at ? selectedAttendance.checked_in_at.slice(11, 19) + ' WIB' : '-'}
                    </span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Status:</span>
                    <span className="detail-value">
                      <span className={`status-badge ${selectedAttendance.status}`}>
                        {selectedAttendance.status}
                      </span>
                    </span>
                  </div>
                  {selectedAttendance.status === 'telat' && (
                    <div className="detail-row">
                      <span className="detail-label">Keterlambatan:</span>
                      <span className="detail-value" style={{ color: '#b45309' }}>
                        {selectedAttendance.late_minutes} Menit
                      </span>
                    </div>
                  )}
                  <div className="detail-row">
                    <span className="detail-label">Lokasi Kantor:</span>
                    <span className="detail-value">
                      {selectedAttendance.office_location?.name || selectedAttendance.officeLocation?.name || 'Kantor Utama'}
                    </span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Jarak ke Kantor:</span>
                    <span className="detail-value">{selectedAttendance.distance_m} meter</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Akurasi GPS:</span>
                    <span className="detail-value">±{selectedAttendance.accuracy_m} meter</span>
                  </div>
                  {selectedAttendance.latitude && selectedAttendance.longitude && (
                    <div className="detail-row">
                      <span className="detail-label">Koordinat GPS:</span>
                      <span className="detail-value">
                        {selectedAttendance.latitude}, {selectedAttendance.longitude}
                        <br />
                        <a
                          href={`https://www.google.com/maps?q=${selectedAttendance.latitude},${selectedAttendance.longitude}`}
                          target="_blank"
                          rel="noreferrer"
                          className="maps-link"
                        >
                          📍 Buka di Google Maps &rarr;
                        </a>
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
};

export default SupervisorDashboardPage;

import { useState, useEffect, useCallback } from 'react';
import AppLayout from '../components/AppLayout';
import attendanceApi from '../api/attendance';
import adminApi from '../api/admin';
import LocationMap from '../components/LocationMap';
import './AdminMonitoringPage.css';

export const AdminMonitoringPage = () => {
  // Tanggal monitoring (default hari ini YYYY-MM-DD)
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

  // Modal Detail Absensi & Lokasi Peta (Tahap F10)
  const [detailModalItem, setDetailModalItem] = useState(null);
  const [photoBlobUrl, setPhotoBlobUrl] = useState(null);
  const [loadingPhoto, setLoadingPhoto] = useState(false);

  // Ambil daftar divisi untuk dropdown filter
  useEffect(() => {
    adminApi
      .getDivisions()
      .then((res) => {
        setDivisions(res.data?.data || res.data || []);
      })
      .catch((err) => console.error('Gagal mengambil daftar divisi:', err));
  }, []);

  // Ambil summary angka dan data absensi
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
    } catch (err) {
      console.error('Gagal mengambil data monitoring admin:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedDate, selectedDivision, selectedStatus, searchTerm]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Buka modal detail dan fetch foto selfie blob
  const handleOpenDetail = async (item) => {
    setDetailModalItem(item);
    if (!item || !item.id || item.status === 'alpa' || item.status === 'izin' || item.status === 'sakit' || item.status === 'cuti') {
      return;
    }

    setLoadingPhoto(true);
    try {
      const res = await attendanceApi.getPhotoBlob(item.id);
      const url = URL.createObjectURL(res.data);
      setPhotoBlobUrl(url);
    } catch (err) {
      console.error('Gagal mengambil foto selfie:', err);
      setPhotoBlobUrl(null);
    } finally {
      setLoadingPhoto(false);
    }
  };

  const handleCloseDetail = () => {
    if (photoBlobUrl) {
      URL.revokeObjectURL(photoBlobUrl);
    }
    setDetailModalItem(null);
    setPhotoBlobUrl(null);
  };

  const summary = summaryData?.summary || {};

  return (
    <AppLayout title="Monitoring Absensi Perusahaan">
      <div className="monitoring-container">
        {/* Toolbar Filter */}
        <div className="monitoring-toolbar">
          <div className="filter-item">
            <span>Tanggal:</span>
            <input
              type="date"
              className="filter-input"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
            {selectedDate !== todayStr && (
              <button
                type="button"
                className="btn-filter-action"
                onClick={() => setSelectedDate(todayStr)}
              >
                Hari Ini
              </button>
            )}
          </div>

          <div className="filter-item">
            <span>Divisi:</span>
            <select
              className="filter-select"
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
          </div>

          <div className="filter-item">
            <span>Status:</span>
            <select
              className="filter-select"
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
          </div>

          <div className="filter-item">
            <span>Cari:</span>
            <input
              type="text"
              className="filter-input"
              placeholder="Nama atau NIK..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <button type="button" className="btn-filter-action" onClick={fetchData}>
            Muat Ulang
          </button>
        </div>

        {/* Metrik Ringkasan Perusahaan */}
        <div className="metrics-grid">
          <div className="metric-card">
            <div className="metric-card-title">Terjadwal</div>
            <div className="metric-card-value">{summary.total_scheduled ?? '-'}</div>
          </div>
          <div className="metric-card">
            <div className="metric-card-title">Hadir Tepat</div>
            <div className="metric-card-value">{summary.hadir ?? 0}</div>
          </div>
          <div className="metric-card">
            <div className="metric-card-title">Telat</div>
            <div className="metric-card-value">{summary.telat ?? 0}</div>
          </div>
          <div className="metric-card">
            <div className="metric-card-title">Alpa</div>
            <div className="metric-card-value">{summary.alpa ?? 0}</div>
          </div>
          <div className="metric-card">
            <div className="metric-card-title">Belum Absen</div>
            <div className="metric-card-value">{summary.belum_absen ?? 0}</div>
          </div>
          <div className="metric-card">
            <div className="metric-card-title">Izin / Sakit / Cuti</div>
            <div className="metric-card-value">
              {(summary.izin || 0) + (summary.sakit || 0) + (summary.cuti || 0)}
            </div>
          </div>
        </div>

        {/* Tabel Data Absensi Seluruh Karyawan */}
        <div className="table-responsive">
          <table className="monitoring-table">
            <thead>
              <tr>
                <th>Waktu Absen</th>
                <th>NIK & Nama</th>
                <th>Divisi</th>
                <th>Shift Kerja</th>
                <th>Status</th>
                <th>Lokasi & Jarak</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '20px' }}>
                    Memuat data absensi...
                  </td>
                </tr>
              ) : attendances.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '20px' }}>
                    Tidak ada catatan absensi yang sesuai filter.
                  </td>
                </tr>
              ) : (
                attendances.map((item) => {
                  const checkInTime = item.checked_in_at
                    ? new Date(item.checked_in_at).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '-';

                  return (
                    <tr key={item.id}>
                      <td>
                        <strong>{checkInTime}</strong>
                        {item.late_minutes > 0 && (
                          <div style={{ fontSize: '11px', color: '#c00' }}>
                            Telat {item.late_minutes} mnt
                          </div>
                        )}
                      </td>
                      <td>
                        <div><strong>{item.user?.name || '-'}</strong></div>
                        <div style={{ fontSize: '11px', color: '#555' }}>
                          {item.user?.employee_id || '-'}
                        </div>
                      </td>
                      <td>{item.user?.division?.name || '-'}</td>
                      <td>{item.schedule?.shift?.name || '-'}</td>
                      <td>
                        <span className={`badge badge-${item.status}`}>
                          {item.status}
                        </span>
                      </td>
                      <td>
                        <div>{item.office_location?.name || '-'}</div>
                        <div style={{ fontSize: '11px', color: '#555' }}>
                          {item.distance_meters !== null ? `${Math.round(item.distance_meters)} m` : '-'}
                          {item.gps_accuracy !== null ? ` (&plusmn;${Math.round(item.gps_accuracy)}m)` : ''}
                        </div>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn-action-small"
                          onClick={() => handleOpenDetail(item)}
                        >
                          Detail & Peta
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Pop-up Detail Absensi & Lokasi Peta GPS (Tahap F10) */}
      {detailModalItem && (
        <div className="modal-overlay" onClick={handleCloseDetail}>
          <div className="modal-content-large" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-row">
              <h3 className="modal-title">
                Detail Presensi: {detailModalItem.user?.name} ({detailModalItem.user?.employee_id})
              </h3>
              <button type="button" className="btn-close-modal" onClick={handleCloseDetail}>
                Tutup [X]
              </button>
            </div>

            <div className="modal-body-grid">
              {/* Kolom Kiri: Informasi Absensi & Foto Selfie */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div className="detail-section-box">
                  <div className="detail-section-title">Informasi Presensi</div>
                  <div className="detail-item-row">
                    <span>Tanggal:</span>
                    <strong>{detailModalItem.date}</strong>
                  </div>
                  <div className="detail-item-row">
                    <span>Waktu Check-In:</span>
                    <strong>
                      {detailModalItem.checked_in_at
                        ? new Date(detailModalItem.checked_in_at).toLocaleTimeString('id-ID')
                        : '-'}
                    </strong>
                  </div>
                  <div className="detail-item-row">
                    <span>Shift:</span>
                    <strong>{detailModalItem.schedule?.shift?.name || '-'}</strong>
                  </div>
                  <div className="detail-item-row">
                    <span>Status:</span>
                    <span className={`badge badge-${detailModalItem.status}`}>
                      {detailModalItem.status}
                    </span>
                  </div>
                  {detailModalItem.late_minutes > 0 && (
                    <div className="detail-item-row">
                      <span>Keterlambatan:</span>
                      <strong>{detailModalItem.late_minutes} Menit</strong>
                    </div>
                  )}
                  <div className="detail-item-row">
                    <span>Jarak ke Kantor:</span>
                    <strong>
                      {detailModalItem.distance_meters !== null
                        ? `${Math.round(detailModalItem.distance_meters)} Meter`
                        : '-'}
                    </strong>
                  </div>
                  <div className="detail-item-row">
                    <span>Akurasi GPS:</span>
                    <strong>
                      {detailModalItem.gps_accuracy !== null
                        ? `&plusmn;${Math.round(detailModalItem.gps_accuracy)} Meter`
                        : '-'}
                    </strong>
                  </div>
                </div>

                {/* Foto Selfie */}
                <div className="detail-section-box">
                  <div className="detail-section-title">Foto Selfie Verifikasi</div>
                  {loadingPhoto ? (
                    <div className="no-photo-box">Memuat foto selfie...</div>
                  ) : photoBlobUrl ? (
                    <img
                      src={photoBlobUrl}
                      alt="Selfie Absensi"
                      className="selfie-image-preview"
                    />
                  ) : (
                    <div className="no-photo-box">Tidak ada foto selfie tersimpan.</div>
                  )}
                </div>
              </div>

              {/* Kolom Kanan: Peta Lokasi GPS (Tahap F10) */}
              <div className="detail-section-box">
                <div className="detail-section-title">Peta Titik Lokasi Presensi</div>
                <LocationMap
                  attendanceLat={detailModalItem.latitude}
                  attendanceLng={detailModalItem.longitude}
                  employeeName={detailModalItem.user?.name}
                  officeLat={detailModalItem.office_location?.latitude}
                  officeLng={detailModalItem.office_location?.longitude}
                  officeName={detailModalItem.office_location?.name}
                  officeRadius={detailModalItem.office_location?.radius_m || 50}
                  distanceMeters={detailModalItem.distance_meters}
                  accuracy={detailModalItem.gps_accuracy}
                />
              </div>
            </div>

            {/* Riwayat Koreksi Manual (Bila Ada) */}
            {detailModalItem.corrections && detailModalItem.corrections.length > 0 && (
              <div className="detail-section-box">
                <div className="detail-section-title">Audit Trail Koreksi Admin</div>
                {detailModalItem.corrections.map((corr) => (
                  <div key={corr.id} style={{ fontSize: '12px', marginBottom: '6px' }}>
                    <strong>{corr.admin?.name || 'Admin'}</strong> mengubah status dari{' '}
                    <em>{corr.previous_status}</em> ke <em>{corr.new_status}</em>.
                    <br />
                    Alasan: &ldquo;{corr.reason}&rdquo;
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </AppLayout>
  );
};

export default AdminMonitoringPage;

import { useState, useEffect, useCallback } from 'react';
import AppLayout from '../../components/AppLayout';
import attendanceApi from '../../api/attendance';
import adminApi from '../../api/admin';
import AttendanceDetailModal from '../../components/AttendanceDetailModal';
import AttendanceCorrectionModal from '../../components/AttendanceCorrectionModal';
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

  const summary = summaryData?.summary || {};

  return (
    <AppLayout title="Monitoring Absensi Perusahaan">
      <div className="monitoring-container">
        {successMessage && <div className="alert-box-success">{successMessage}</div>}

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

        {/* Tabel Data Absensi */}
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
                  <td colSpan="7" className="table-empty-cell">
                    Memuat data absensi...
                  </td>
                </tr>
              ) : attendances.length === 0 ? (
                <tr>
                  <td colSpan="7" className="table-empty-cell">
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

                  const officeLoc = item.office_location || item.officeLocation;
                  const distanceVal = item.distance_m ?? item.distance_meters;
                  const accuracyVal = item.accuracy_m ?? item.gps_accuracy;

                  return (
                    <tr key={item.id}>
                      <td>
                        <strong>{checkInTime}</strong>
                        {item.late_minutes > 0 && (
                          <div className="text-late-minutes">
                            Telat {item.late_minutes} mnt
                          </div>
                        )}
                      </td>
                      <td>
                        <div><strong>{item.user?.name || '-'}</strong></div>
                        <div className="text-sub-info">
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
                        <div>{officeLoc?.name || '-'}</div>
                        <div className="text-sub-info">
                          {distanceVal != null ? `${Math.round(distanceVal)} m` : '-'}
                          {accuracyVal != null ? ` (\u00B1${Math.round(accuracyVal)}m)` : ''}
                        </div>
                      </td>
                      <td>
                        <div className="action-buttons-group">
                          <button
                            type="button"
                            className="btn-action-small"
                            onClick={() => setDetailItem(item)}
                          >
                            Detail & Peta
                          </button>
                          <button
                            type="button"
                            className="btn-action-small"
                            onClick={() => setCorrectItem(item)}
                          >
                            Koreksi
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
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

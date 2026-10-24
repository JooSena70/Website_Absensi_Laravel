import { useState, useEffect, useCallback } from 'react';
import AppLayout from '../../components/AppLayout';
import adminApi from '../../api/admin';
import './AdminReportPage.css';

export const AdminReportPage = () => {
  const currentMonthStr = new Date().toISOString().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);

  const [divisions, setDivisions] = useState([]);
  const [selectedDivision, setSelectedDivision] = useState('');

  const [reportRows, setReportRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    adminApi
      .getDivisions()
      .then((res) => setDivisions(res.data?.data || res.data || []))
      .catch((err) => console.error('Gagal memuat divisi:', err));
  }, []);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await adminApi.getMonthlyReport({
        month: selectedMonth,
        division_id: selectedDivision || undefined,
      });
      setReportRows(res.data?.data || []);
    } catch (err) {
      console.error('Gagal mengambil laporan bulanan:', err);
      setErrorMsg('Gagal memuat rekap laporan absensi.');
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedDivision]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const response = await adminApi.exportMonthlyReportCsv({
        month: selectedMonth,
        division_id: selectedDivision || undefined,
      });

      const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `laporan-absensi-${selectedMonth}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      setSuccessMsg(`File laporan CSV untuk periode ${selectedMonth} berhasil diunduh.`);
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      console.error('Gagal mengunduh CSV:', err);
      setErrorMsg('Gagal mengunduh file CSV laporan.');
    } finally {
      setExporting(false);
    }
  };

  const totals = reportRows.reduce(
    (acc, row) => ({
      hadir: acc.hadir + (row.hadir || 0),
      telat: acc.telat + (row.telat || 0),
      alpa: acc.alpa + (row.alpa || 0),
      izin: acc.izin + (row.izin || 0),
      sakit: acc.sakit + (row.sakit || 0),
      cuti: acc.cuti + (row.cuti || 0),
      late_minutes: acc.late_minutes + (row.total_late_minutes || 0),
    }),
    { hadir: 0, telat: 0, alpa: 0, izin: 0, sakit: 0, cuti: 0, late_minutes: 0 }
  );

  return (
    <AppLayout title="Laporan & Rekapitulasi Presensi">
      <div className="report-page-container">
        {successMsg && <div className="report-alert-success">{successMsg}</div>}
        {errorMsg && <div className="report-alert-error">{errorMsg}</div>}

        <div className="report-toolbar">
          <div className="report-filter-group">
            <span>Periode Bulan:</span>
            <input
              type="month"
              className="report-input-month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
            />

            <span>Divisi:</span>
            <select
              className="report-select-division"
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

            <button type="button" className="btn-report-secondary" onClick={fetchReport}>
              Tampilkan
            </button>
          </div>

          <div>
            <button
              type="button"
              className="btn-report-action"
              onClick={handleExportCsv}
              disabled={exporting || reportRows.length === 0}
            >
              {exporting ? 'Mengunduh...' : '📥 Unduh Laporan CSV'}
            </button>
          </div>
        </div>

        <div className="report-summary-cards">
          <div className="report-card-item">
            <div className="report-card-title">Total Karyawan</div>
            <div className="report-card-number">{reportRows.length}</div>
          </div>
          <div className="report-card-item">
            <div className="report-card-title">Hadir Tepat</div>
            <div className="report-card-number">{totals.hadir}</div>
          </div>
          <div className="report-card-item">
            <div className="report-card-title">Telat</div>
            <div className="report-card-number">{totals.telat}</div>
          </div>
          <div className="report-card-item">
            <div className="report-card-title">Alpa</div>
            <div className="report-card-number">{totals.alpa}</div>
          </div>
          <div className="report-card-item">
            <div className="report-card-title">Izin / Sakit / Cuti</div>
            <div className="report-card-number">{totals.izin + totals.sakit + totals.cuti}</div>
          </div>
          <div className="report-card-item">
            <div className="report-card-title">Total Menit Telat</div>
            <div className="report-card-number">{totals.late_minutes} mnt</div>
          </div>
        </div>

        <div className="report-table-box">
          <table className="report-table">
            <thead>
              <tr>
                <th style={{ width: '40px' }}>No</th>
                <th>NIK</th>
                <th>Nama Karyawan</th>
                <th>Divisi</th>
                <th>Hadir</th>
                <th>Telat</th>
                <th>Alpa</th>
                <th>Izin</th>
                <th>Sakit</th>
                <th>Cuti</th>
                <th>Total Keterlambatan</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="11" style={{ padding: '24px' }}>
                    Memuat data rekapitulasi laporan...
                  </td>
                </tr>
              ) : reportRows.length === 0 ? (
                <tr>
                  <td colSpan="11" style={{ padding: '24px' }}>
                    Tidak ada data absensi pada periode bulan ini.
                  </td>
                </tr>
              ) : (
                reportRows.map((row, idx) => (
                  <tr key={row.user_id}>
                    <td>{idx + 1}</td>
                    <td><strong>{row.employee_id}</strong></td>
                    <td>{row.name}</td>
                    <td>{row.division_name || '-'}</td>
                    <td>{row.hadir}</td>
                    <td>{row.telat > 0 ? <strong>{row.telat}</strong> : 0}</td>
                    <td>{row.alpa > 0 ? <strong style={{ color: '#b91c1c' }}>{row.alpa}</strong> : 0}</td>
                    <td>{row.izin}</td>
                    <td>{row.sakit}</td>
                    <td>{row.cuti}</td>
                    <td>{row.total_late_minutes ? `${row.total_late_minutes} Menit` : '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  );
};

export default AdminReportPage;

import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AppLayout from '../components/AppLayout';
import './AdminDashboardPage.css';

export const AdminDashboardPage = () => {
  const { user } = useAuth();

  return (
    <AppLayout title="Dashboard Administrator">
      <div className="admin-dashboard-container">
        {/* Banner Selamat Datang */}
        <div className="admin-welcome-banner">
          <h2 className="welcome-title">Selamat Datang, {user?.name || 'Administrator'}!</h2>
          <p className="welcome-subtitle">
            Anda berada di panel pusat kontrol Sistem Presensi Karyawan. Kelola master data, akun pengguna, jadwal shift kerja, dan pantau kehadiran seluruh departemen.
          </p>
        </div>

        {/* Pintasan Modul Panel Kontrol */}
        <div className="admin-modules-section">
          <h3 className="modules-section-title">Modul Pengelolaan Sistem</h3>

          <div className="modules-grid">
            {/* Modul 1: Master Data */}
            <div className="module-card">
              <div>
                <div className="module-header">
                  <div className="module-icon-wrapper master">🏢</div>
                  <h4 className="module-title">Master Data</h4>
                </div>
                <p className="module-desc">
                  Atur daftar divisi, lokasi titik kantor beserta radius validasi GPS, shift kerja, kalender hari libur, dan pengaturan sistem presensi.
                </p>
              </div>
              <Link to="/admin/master-data" className="module-btn-link">
                Buka Master Data &rarr;
              </Link>
            </div>

            {/* Modul 2: Manajemen User */}
            <div className="module-card">
              <div>
                <div className="module-header">
                  <div className="module-icon-wrapper users">👥</div>
                  <h4 className="module-title">Manajemen Karyawan</h4>
                </div>
                <p className="module-desc">
                  Kelola akun pengguna, generate NIK otomatis, pengiriman email password awal, reset password, dan status aktif/nonaktif akun.
                </p>
              </div>
              <Link to="/admin/users" className="module-btn-link">
                Kelola Karyawan &rarr;
              </Link>
            </div>

            {/* Modul 3: Jadwal Shift */}
            <div className="module-card">
              <div>
                <div className="module-header">
                  <div className="module-icon-wrapper schedule">📅</div>
                  <h4 className="module-title">Jadwal Shift</h4>
                </div>
                <p className="module-desc">
                  Penetapan jadwal shift per karyawan per tanggal, fitur bulk-assign periode kerja, dan kalender rotasi jadwal kerja.
                </p>
              </div>
              <Link to="/admin/schedules" className="module-btn-link">
                Atur Jadwal Shift &rarr;
              </Link>
            </div>

            {/* Modul 4: Monitoring & Koreksi */}
            <div className="module-card">
              <div>
                <div className="module-header">
                  <div className="module-icon-wrapper report">📊</div>
                  <h4 className="module-title">Monitoring & Rekap</h4>
                </div>
                <p className="module-desc">
                  Pemantauan presensi harian seluruh divisi, foto selfie, audit trail koreksi manual, dan ekspor laporan rekapitulasi CSV.
                </p>
              </div>
              <Link to="/admin/monitoring" className="module-btn-link">
                Pantau Presensi &rarr;
              </Link>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
};

export default AdminDashboardPage;

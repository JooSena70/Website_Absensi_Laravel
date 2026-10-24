import { useAuth } from '../../context/AuthContext';

// Layout sederhana berisi info user & tombol logout
export const AppLayout = ({ children, title }) => {
  const { user, logout } = useAuth();

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif' }}>
      <header style={{ borderBottom: '1px solid #ccc', paddingBottom: '10px', marginBottom: '20px' }}>
        <h2>{title}</h2>
        {user && (
          <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
            <span><strong>{user.name}</strong> ({user.employee_id}) - Role: <em>{user.role}</em></span>
            <button onClick={logout} style={{ cursor: 'pointer' }}>Logout</button>
          </div>
        )}
      </header>
      <main>{children}</main>
    </div>
  );
};

export const LoginPage = () => (
  <div style={{ padding: '20px', textAlign: 'center' }}>
    <h2>Halaman Login</h2>
    <p>(Akan diimplementasikan pada Tahap F3)</p>
  </div>
);

export const ChangePasswordPage = () => (
  <AppLayout title="Ganti Password Wajib">
    <p>Akun Anda baru dibuat atau direset. Silakan ganti password sebelum melanjutkan.</p>
    <p>(Form ganti password akan diimplementasikan pada Tahap F3)</p>
  </AppLayout>
);

export const AttendancePage = () => (
  <AppLayout title="Presensi & Absensi (Karyawan / Atasan)">
    <p>Selamat datang di modul absensi GPS dan Kamera Selfie.</p>
    <p>(Akan diimplementasikan pada Tahap F4)</p>
  </AppLayout>
);

export const AdminDashboardPage = () => (
  <AppLayout title="Dashboard Administrator">
    <p>Selamat datang di panel kontrol Admin.</p>
    <p>(Akan diimplementasikan pada Tahap F6 - F12)</p>
  </AppLayout>
);

export const SupervisorDashboardPage = () => (
  <AppLayout title="Monitoring Tim (Atasan)">
    <p>Selamat datang di panel pengawasan absensi bawahan.</p>
    <p>(Akan diimplementasikan pada Tahap F9 & F11)</p>
  </AppLayout>
);

export const UnauthorizedPage = () => (
  <div style={{ padding: '40px', textAlign: 'center', fontFamily: 'sans-serif' }}>
    <h1 style={{ color: 'red' }}>403 - Akses Ditolak</h1>
    <p>Anda tidak memiliki izin untuk membuka halaman ini.</p>
    <a href="/">Kembali ke Beranda</a>
  </div>
);

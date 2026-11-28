import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import RoleRoute from './components/RoleRoute';
import LoginPage from './pages/auth/LoginPage';
import ChangePasswordPage from './pages/auth/ChangePasswordPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';
import DashboardPage from './pages/admin/DashboardPage';
import AppLayout from './components/AppLayout';
import AttendancePage from './pages/employee/AttendancePage';
import PersonalHistoryPage from './pages/employee/PersonalHistoryPage';
import SupervisorDashboardPage from './pages/supervisor/SupervisorDashboardPage';
import AdminMasterDataPage from './pages/admin/AdminMasterDataPage';
import EmployeePage from './pages/admin/EmployeePage';
import AdminAttendancePage from './pages/admin/AttendancePage';
import LeaveRequestPage from './pages/admin/LeaveRequestPage';
import ActivityLogPage from './pages/admin/ActivityLogPage';
import DisciplineRankingPage from './pages/admin/DisciplineRankingPage';
import AdminSchedulePage from './pages/admin/AdminSchedulePage';
import AdminMonitoringPage from './pages/admin/AdminMonitoringPage';
import AdminCalendarPage from './pages/admin/AdminCalendarPage';
import AdminReportPage from './pages/admin/AdminReportPage';
import SettingsPage from './pages/admin/SettingsPage';
import EmployeePresencePage from './pages/employee/EmployeePresencePage';

import {
  UnauthorizedPage,
} from './pages/auth/Placeholders';

// Komponen Pembungkus Halaman Placeholder dengan AppLayout
const PlaceholderWrapper = ({ title, desc }) => (
  <AppLayout title={title}>
    <div className="bg-white rounded-xl shadow-xs border border-slate-200/80 p-8 text-center max-w-lg mx-auto mt-12">
      <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
        </svg>
      </div>
      <h2 className="text-xl font-bold text-slate-800 mb-2">{title}</h2>
      <p className="text-sm text-slate-500 mb-6">{desc || 'Modul ini siap dikembangkan pada tahapan berikutnya sesuai spesifikasi.'}</p>
      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
        Dalam Pengembangan
      </span>
    </div>
  </AppLayout>
);

// Komponen Pengarah Beranda Berdasarkan Role
const RoleBasedRedirect = () => {
  const { user, isAuthenticated } = useAuth();

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  if (['super_admin', 'admin', 'atasan'].includes(user?.role)) {
    return <Navigate to="/admin/dashboard" replace />;
  }
  return <Navigate to="/presensi" replace />;
};

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Rute Publik */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />

        {/* Rute Terproteksi (Wajib Login) */}
        <Route element={<ProtectedRoute />}>
          {/* Rute Wajib Ganti Password */}
          <Route path="/change-password" element={<ChangePasswordPage />} />

          {/* Rute Root / Beranda (Dialihkan sesuai role) */}
          <Route path="/" element={<RoleBasedRedirect />} />

          {/* Rute Karyawan & Atasan (Bisa Melakukan Absensi) */}
          <Route element={<RoleRoute allowedRoles={['karyawan', 'atasan']} />}>
            <Route path="/presensi" element={<EmployeePresencePage />} />
            <Route path="/attendance" element={<AttendancePage />} />
            <Route path="/history" element={<PersonalHistoryPage />} />
          </Route>

          {/* Rute Khusus Atasan */}
          <Route element={<RoleRoute allowedRoles={['atasan']} />}>
            <Route path="/supervisor/dashboard" element={<SupervisorDashboardPage />} />
          </Route>

          {/* Rute Admin, Super Admin & Atasan */}
          <Route element={<RoleRoute allowedRoles={['super_admin', 'admin', 'atasan']} />}>
            <Route path="/admin/dashboard" element={<DashboardPage />} />
            <Route path="/admin/karyawan" element={<EmployeePage />} />
            <Route path="/admin/kehadiran" element={<AdminAttendancePage />} />
            <Route path="/admin/pengajuan" element={<LeaveRequestPage />} />
            <Route path="/admin/pengumuman" element={<PlaceholderWrapper title="Papan Pengumuman Kedinasan" desc="Kelola maklumat dan pengumuman resmi instansi untuk seluruh pegawai." />} />
            <Route path="/admin/disiplin-bulanan" element={<DisciplineRankingPage />} />
            <Route path="/admin/monitoring" element={<AdminMonitoringPage />} />
            <Route path="/admin/master-data" element={<AdminMasterDataPage />} />
            <Route path="/admin/users" element={<Navigate to="/admin/karyawan" replace />} />
            <Route element={<RoleRoute allowedRoles={['super_admin', 'admin']} />}>
              <Route path="/admin/riwayat-aktivitas" element={<ActivityLogPage />} />
            </Route>
            <Route path="/admin/schedules" element={<AdminSchedulePage />} />
            <Route path="/admin/calendar" element={<AdminCalendarPage />} />
            <Route path="/admin/reports" element={<AdminReportPage />} />
            <Route path="/admin/settings" element={<SettingsPage />} />
            <Route path="/admin/pengaturan" element={<Navigate to="/admin/settings" replace />} />
          </Route>
        </Route>

        {/* 404 Not Found Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;

import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import RoleRoute from './components/RoleRoute';
import LoginPage from './pages/auth/LoginPage';
import AdminLoginPage from './pages/auth/AdminLoginPage';
import ChangePasswordPage from './pages/auth/ChangePasswordPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';
import DashboardPage from './pages/admin/DashboardPage';
import SupervisorDashboardPage from './pages/supervisor/SupervisorDashboardPage';
import AdminMasterDataPage from './pages/admin/AdminMasterDataPage';
import EmployeePage from './pages/admin/EmployeePage';
import AdminAttendancePage from './pages/admin/AttendancePage';
import LeaveRequestPage from './pages/admin/LeaveRequestPage';
import ActivityLogPage from './pages/admin/ActivityLogPage';
import DisciplineRankingPage from './pages/admin/DisciplineRankingPage';
import AnnouncementsPage from './pages/admin/AnnouncementsPage';
import AdminSchedulePage from './pages/admin/AdminSchedulePage';
import AdminMonitoringPage from './pages/admin/AdminMonitoringPage';
import AdminCalendarPage from './pages/admin/AdminCalendarPage';
import AdminReportPage from './pages/admin/AdminReportPage';
import SettingsPage from './pages/admin/SettingsPage';
import EmployeePresencePage from './pages/employee/EmployeePresencePage';
import { UnauthorizedPage } from './pages/auth/Placeholders';

// Pengarah Beranda Berdasarkan Session Portal Aktif
const RoleBasedRedirect = () => {
  const { adminSession, presensiSession, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <p className="text-xs text-slate-400">Memverifikasi sesi login...</p>
      </div>
    );
  }

  if (adminSession?.token && adminSession?.user) {
    if (adminSession.user.must_change_password) {
      return <Navigate to="/change-password?portal=admin" replace />;
    }
    return <Navigate to="/admin/dashboard" replace />;
  }

  if (presensiSession?.token && presensiSession?.user) {
    if (presensiSession.user.must_change_password) {
      return <Navigate to="/change-password?portal=presence" replace />;
    }
    return <Navigate to="/presensi" replace />;
  }

  return <Navigate to="/presensi/login" replace />;
};

function App() {
  return (
    <Routes>
      {/* Rute Publik */}
      <Route path="/presensi/login" element={<LoginPage portal="presence" />} />
      <Route path="/login" element={<Navigate to="/presensi/login" replace />} />
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/unauthorized" element={<UnauthorizedPage />} />

      {/* Rute Root / Beranda */}
      <Route path="/" element={<RoleBasedRedirect />} />

      {/* Rute Wajib Ganti Password (mengikuti portal aktif) */}
      <Route element={<ProtectedRoute portal="auto" />}>
        <Route path="/change-password" element={<ChangePasswordPage />} />
      </Route>

      {/* Portal Presensi (presensi_session) - Seluruh Role */}
      <Route element={<ProtectedRoute portal="presence" />}>
        <Route
          element={
            <RoleRoute portal="presence" allowedRoles={['super_admin', 'admin', 'atasan', 'karyawan']} />
          }
        >
          <Route path="/presensi" element={<EmployeePresencePage />} />
          <Route path="/attendance" element={<Navigate to="/presensi" replace />} />
          <Route path="/history" element={<Navigate to="/presensi" replace />} />
        </Route>
      </Route>

      {/* Portal Admin Dashboard (admin_session) - Super Admin, Admin, Atasan */}
      <Route element={<ProtectedRoute portal="admin" />}>
        <Route element={<RoleRoute portal="admin" allowedRoles={['atasan']} />}>
          <Route path="/supervisor/dashboard" element={<SupervisorDashboardPage />} />
        </Route>

        <Route element={<RoleRoute portal="admin" allowedRoles={['super_admin', 'admin', 'atasan']} />}>
          <Route path="/admin/dashboard" element={<DashboardPage />} />
          <Route path="/admin/karyawan" element={<EmployeePage />} />
          <Route path="/admin/kehadiran" element={<AdminAttendancePage />} />
          <Route path="/admin/pengajuan" element={<LeaveRequestPage />} />
          <Route path="/admin/pengumuman" element={<AnnouncementsPage />} />
          <Route path="/admin/disiplin-bulanan" element={<DisciplineRankingPage />} />
          <Route path="/admin/monitoring" element={<AdminMonitoringPage />} />
          <Route path="/admin/master-data" element={<AdminMasterDataPage />} />
          <Route path="/admin/users" element={<Navigate to="/admin/karyawan" replace />} />
          <Route element={<RoleRoute portal="admin" allowedRoles={['super_admin', 'admin']} />}>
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
  );
}

export default App;

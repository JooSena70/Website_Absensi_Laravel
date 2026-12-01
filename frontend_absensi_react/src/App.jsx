import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import RoleRoute from './components/RoleRoute';
import LoginPage from './pages/auth/LoginPage';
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

import {
  UnauthorizedPage,
} from './pages/auth/Placeholders';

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

          {/* Rute Seluruh Role (Bisa Melakukan Presensi Selfie) */}
          <Route element={<RoleRoute allowedRoles={['super_admin', 'admin', 'atasan', 'karyawan']} />}>
            <Route path="/presensi" element={<EmployeePresencePage />} />
            <Route path="/attendance" element={<Navigate to="/presensi" replace />} />
            <Route path="/history" element={<Navigate to="/presensi" replace />} />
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
            <Route path="/admin/pengumuman" element={<AnnouncementsPage />} />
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

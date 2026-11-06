import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import RoleRoute from './components/RoleRoute';
import LoginPage from './pages/auth/LoginPage';
import ChangePasswordPage from './pages/auth/ChangePasswordPage';
import AttendancePage from './pages/employee/AttendancePage';
import PersonalHistoryPage from './pages/employee/PersonalHistoryPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';
import SupervisorDashboardPage from './pages/supervisor/SupervisorDashboardPage';
import AdminMasterDataPage from './pages/admin/AdminMasterDataPage';
import AdminUserManagementPage from './pages/admin/AdminUserManagementPage';
import AdminSchedulePage from './pages/admin/AdminSchedulePage';
import AdminMonitoringPage from './pages/admin/AdminMonitoringPage';
import AdminCalendarPage from './pages/admin/AdminCalendarPage';
import AdminReportPage from './pages/admin/AdminReportPage';

import {
  UnauthorizedPage,
} from './pages/auth/Placeholders';

// Komponen Pengarah Beranda Berdasarkan Role
const RoleBasedRedirect = () => {
  const { user, isAuthenticated } = useAuth();

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  if (user?.role === 'admin') return <Navigate to="/admin/monitoring" replace />;
  if (user?.role === 'atasan') return <Navigate to="/supervisor/dashboard" replace />;
  return <Navigate to="/attendance" replace />;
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
            <Route path="/attendance" element={<AttendancePage />} />
            <Route path="/history" element={<PersonalHistoryPage />} />
          </Route>

          {/* Rute Khusus Atasan */}
          <Route element={<RoleRoute allowedRoles={['atasan']} />}>
            <Route path="/supervisor/dashboard" element={<SupervisorDashboardPage />} />
          </Route>

          {/* Rute Khusus Admin */}
          <Route element={<RoleRoute allowedRoles={['admin']} />}>
            <Route path="/admin/dashboard" element={<Navigate to="/admin/monitoring" replace />} />
            <Route path="/admin/monitoring" element={<AdminMonitoringPage />} />
            <Route path="/admin/master-data" element={<AdminMasterDataPage />} />
            <Route path="/admin/users" element={<AdminUserManagementPage />} />
            <Route path="/admin/schedules" element={<AdminSchedulePage />} />
            <Route path="/admin/calendar" element={<AdminCalendarPage />} />
            <Route path="/admin/reports" element={<AdminReportPage />} />
          </Route>
        </Route>

        {/* 404 Not Found Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;

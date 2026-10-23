import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import RoleRoute from './components/RoleRoute';
import LoginPage from './pages/LoginPage';
import ChangePasswordPage from './pages/ChangePasswordPage';
import AttendancePage from './pages/AttendancePage';
import PersonalHistoryPage from './pages/PersonalHistoryPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import SupervisorDashboardPage from './pages/SupervisorDashboardPage';
import AdminMasterDataPage from './pages/AdminMasterDataPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import AdminUserManagementPage from './pages/AdminUserManagementPage';
import AdminSchedulePage from './pages/AdminSchedulePage';
import AdminMonitoringPage from './pages/AdminMonitoringPage';
import AdminCalendarPage from './pages/AdminCalendarPage';
import AdminReportPage from './pages/AdminReportPage';

import {
  UnauthorizedPage,
} from './pages/Placeholders';

// Komponen Pengarah Beranda Berdasarkan Role
const RoleBasedRedirect = () => {
  const { user, isAuthenticated } = useAuth();

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  if (user?.role === 'admin') return <Navigate to="/admin/dashboard" replace />;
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
            <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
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

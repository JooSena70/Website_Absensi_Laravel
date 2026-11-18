import { Navigate, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const ProtectedRoute = () => {
  const { user, token, loading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-teal-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-slate-500 font-medium">Memverifikasi sesi login...</p>
        </div>
      </div>
    );
  }

  // Jika belum login, alihkan ke /login dan simpan rute asal
  if (!isAuthenticated || !token) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Jika wajib ganti password dan belum berada di halaman /change-password
  if (user?.must_change_password && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }

  // Jika sudah ganti password tapi mencoba membuka /change-password lagi, kembalikan ke home
  if (!user?.must_change_password && location.pathname === '/change-password') {
    const defaultPath = ['super_admin', 'admin', 'atasan'].includes(user?.role)
      ? '/admin/dashboard'
      : '/attendance';
    return <Navigate to={defaultPath} replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;

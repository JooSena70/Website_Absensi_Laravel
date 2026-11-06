import {Navigate, useLocation, Outlet} from 'react-router-dom';
import {useAuth} from '../context/AuthContext';

export const ProtectedRoute = () => {
    const {user, token, loading, isAuthenticated} = useAuth();
    const location = useLocation();

    if (loading) {
        return (
        <div style={{ padding: '20px', textAlign: 'center' }}>
            <p>Memverifikasi sesi login...</p>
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
        const defaultPath = user?.role === 'admin' ? '/admin/monitoring' : '/attendance';
    return <Navigate to={defaultPath} replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
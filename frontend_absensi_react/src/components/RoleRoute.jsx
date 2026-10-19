import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * Pelindung Hak Akses Peran (Role):
 * Memastikan user memiliki salah satu peran yang diizinkan (allowedRoles).
 */
export const RoleRoute = ({ allowedRoles = [] }) => {
  const { user } = useAuth();

  // Jika role user tidak ada dalam daftar yang diizinkan
  if (!user || !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <Outlet />;
};

export default RoleRoute;

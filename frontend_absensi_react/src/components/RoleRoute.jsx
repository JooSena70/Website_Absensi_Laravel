import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * Pelindung Hak Akses Peran (Role) pada portal tertentu.
 */
export const RoleRoute = ({ allowedRoles = [], portal }) => {
  const { user } = useAuth(portal);

  if (!user || !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <Outlet />;
};

export default RoleRoute;

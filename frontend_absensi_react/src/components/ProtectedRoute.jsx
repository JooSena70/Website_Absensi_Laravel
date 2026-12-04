import { Navigate, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { resolveLoginPathForPortal } from '../utils/portalSession';

export const ProtectedRoute = ({ portal = 'presence' }) => {
  const location = useLocation();
  const { sessions, loading } = useAuth();

  const resolvedPortal =
    portal === 'auto'
      ? (() => {
          const qp = new URLSearchParams(location.search).get('portal');
          if (qp === 'admin' || qp === 'presence') return qp;
          if (sessions.admin?.user?.must_change_password) return 'admin';
          if (sessions.presence?.user?.must_change_password) return 'presence';
          return sessions.admin?.token ? 'admin' : 'presence';
        })()
      : portal;

  const session = sessions[resolvedPortal];
  const isAuthenticated = Boolean(session?.token && session?.user);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <p className="text-xs text-slate-400">Memverifikasi sesi login...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    const loginPath = resolveLoginPathForPortal(resolvedPortal);
    const redirectTarget = `${location.pathname}${location.search}`;
    const target =
      redirectTarget && redirectTarget !== loginPath && location.pathname !== '/change-password'
        ? `${loginPath}?redirect=${encodeURIComponent(redirectTarget)}`
        : loginPath;
    return <Navigate to={target} replace />;
  }

  if (session.user?.must_change_password && location.pathname !== '/change-password') {
    return <Navigate to={`/change-password?portal=${resolvedPortal}`} replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;

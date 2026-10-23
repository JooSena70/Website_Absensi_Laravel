import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './AppLayout.css';

export const AppLayout = ({ children, title }) => {
  const { user, logout } = useAuth();
  const location = useLocation();

  const isRole = (roles) => user && roles.includes(user.role);

  return (
    <div>
      <header className="app-header">
        <div className="app-header-container">
          <div className="app-brand-section">
            <span className="app-brand-title">Absensi Online</span>

            {/* Menu Navigasi Sesuai Role */}
            {user && (
              <nav className="app-nav-links">
                {/* Menu Karyawan & Atasan */}
                {isRole(['karyawan', 'atasan']) && (
                  <>
                    <Link
                      to="/attendance"
                      className={`app-nav-item ${location.pathname === '/attendance' ? 'active' : ''}`}
                    >
                      Presensi
                    </Link>
                    <Link
                      to="/history"
                      className={`app-nav-item ${location.pathname === '/history' ? 'active' : ''}`}
                    >
                      Riwayat & Kalender
                    </Link>
                  </>
                )}

                {/* Menu Atasan */}
                {isRole(['atasan']) && (
                  <Link
                    to="/supervisor/dashboard"
                    className={`app-nav-item ${location.pathname === '/supervisor/dashboard' ? 'active' : ''}`}
                  >
                    Monitoring Tim
                  </Link>
                )}

                {/* Menu Admin */}
                {isRole(['admin']) && (
                  <>
                    <Link
                      to="/admin/dashboard"
                      className={`app-nav-item ${location.pathname === '/admin/dashboard' ? 'active' : ''}`}
                    >
                      Dashboard
                    </Link>
                    <Link
                      to="/admin/monitoring"
                      className={`app-nav-item ${location.pathname === '/admin/monitoring' ? 'active' : ''}`}
                      >
                        Monitoring
                    </Link>

                    <Link
                      to="/admin/calendar"
                      className={`app-nav-item ${location.pathname === '/admin/calendar' ? 'active' : ''}`}
                      >
                        Kalender
                    </Link>

                    <Link
                    to="/admin/reports"
                    className={`app-nav-item ${location.pathname === '/admin/reports' ? 'active' : ''}`}
                    >
                      Laporan
                    </Link>

                    <Link
                      to="/admin/master-data"
                      className={`app-nav-item ${location.pathname === '/admin/master-data' ? 'active' : ''}`}
                    >
                      Master Data
                    </Link>
                     <Link
                      to="/admin/users"
                      className={`app-nav-item ${location.pathname === '/admin/users' ? 'active' : ''}`}
                    >
                      Karyawan
                    </Link>
                    <Link
                      to="/admin/schedules"
                      className={`app-nav-item ${location.pathname === '/admin/schedules' ? 'active' : ''}`}
                    >
                      Jadwal Shift
                    </Link>
                  </>
                )}
              </nav>
            )}
          </div>

          {/* Bagian Akun Pengguna & Logout */}
          {user && (
            <div className="app-user-section">
              <div className="app-user-info">
                <strong>{user.name}</strong> ({user.employee_id}){' '}
                <span className="app-user-role-badge">{user.role}</span>
              </div>
              <button type="button" onClick={logout} className="btn-header-logout">
                Logout
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="app-main-content">
        {title && <h2 style={{ marginBottom: '20px', fontSize: '20px', color: '#0f172a' }}>{title}</h2>}
        {children}
      </main>
    </div>
  );
};

export default AppLayout;

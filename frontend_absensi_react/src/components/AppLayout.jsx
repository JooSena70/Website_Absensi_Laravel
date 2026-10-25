import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  IconMenu,
  IconUserAvatar,
  IconMonitoring,
  IconCalendar,
  IconReport,
  IconMasterData,
  IconShift,
  IconUsers,
  IconChevronDown,
  IconChevronRight,
  IconLogout,
} from './Icons';
import './AppLayout.css';

export const AppLayout = ({ children, title }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const isRole = (roles) => user && roles.includes(user.role);

  const isMasterDataActive = location.pathname.startsWith('/admin/master-data');
  const [isMasterDataOpen, setIsMasterDataOpen] = useState(isMasterDataActive);

  // Buka dropdown Master Data secara otomatis jika sedang berada di rute master-data
  useEffect(() => {
    if (location.pathname.startsWith('/admin/master-data')) {
      setIsMasterDataOpen(true);
    }
  }, [location.pathname]);

  const searchParams = new URLSearchParams(location.search);
  const activeMasterTab = location.pathname === '/admin/master-data' ? (searchParams.get('tab') || 'divisions') : '';

  const toggleSidebar = () => {
    setIsSidebarOpen((prev) => !prev);
  };

  const closeSidebar = () => {
    setIsSidebarOpen(false);
  };

  const toggleMasterDataDropdown = (e) => {
    e.preventDefault();
    setIsMasterDataOpen((prev) => !prev);
  };

  return (
    <div className="app-layout-root">
      {/* Topbar Header */}
      <header className="app-topbar">
        <div className="app-topbar-card">
          <button
            type="button"
            className="btn-hamburger"
            onClick={toggleSidebar}
            aria-label="Buka menu navigasi"
          >
            <IconMenu size={24} />
          </button>

          {user && (
            <div className="app-topbar-user">
              <div className="app-topbar-user-text">
                <span className="app-topbar-user-name">{user.name}</span>
                <span className="app-topbar-user-role">
                  {user.role === 'admin' ? 'Admin' : user.role === 'atasan' ? 'Atasan' : 'Karyawan'}
                </span>
              </div>
              <div className="app-topbar-avatar-wrap">
                <IconUserAvatar size={38} />
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Sidebar Backdrop & Drawer */}
      <div
        className={`sidebar-backdrop ${isSidebarOpen ? 'open' : ''}`}
        onClick={closeSidebar}
        aria-hidden={!isSidebarOpen}
      />

      <aside className={`app-sidebar-drawer ${isSidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-top-section">
          <div className="sidebar-brand-row">
            <div className="sidebar-logo-circle" />
            <span className="sidebar-brand-name">Placeholder Logo</span>
          </div>
          <div className="sidebar-brand-sub">PRESENSI BY ALLIN</div>

          {/* Navigasi Menu Sesuai sidebar_revisi_3.png */}
          <nav className="sidebar-nav-list">
            {/* Menu Admin */}
            {isRole(['admin']) && (
              <>
                {/* 1. Monitoring */}
                <Link
                  to="/admin/monitoring"
                  onClick={closeSidebar}
                  className={`sidebar-nav-item ${location.pathname === '/admin/monitoring' ? 'active' : ''}`}
                >
                  <IconMonitoring size={20} className="sidebar-nav-icon" />
                  <span>Monitoring</span>
                </Link>

                {/* 2. Kalender */}
                <Link
                  to="/admin/calendar"
                  onClick={closeSidebar}
                  className={`sidebar-nav-item ${location.pathname === '/admin/calendar' ? 'active' : ''}`}
                >
                  <IconCalendar size={20} className="sidebar-nav-icon" />
                  <span>Kalender</span>
                </Link>

                {/* 3. Laporan */}
                <Link
                  to="/admin/reports"
                  onClick={closeSidebar}
                  className={`sidebar-nav-item ${location.pathname === '/admin/reports' ? 'active' : ''}`}
                >
                  <IconReport size={20} className="sidebar-nav-icon" />
                  <span>Laporan</span>
                </Link>

                {/* 4. Master Data (Dropdown Box Sesuai sidebar_revisi_3.png) */}
                <div className={`sidebar-dropdown-group ${isMasterDataOpen ? 'open' : ''}`}>
                  <button
                    type="button"
                    className={`sidebar-nav-item dropdown-toggle ${isMasterDataOpen ? 'active' : ''}`}
                    onClick={toggleMasterDataDropdown}
                  >
                    <div className="dropdown-toggle-left">
                      <IconMasterData size={20} className="sidebar-nav-icon" />
                      <span>Master Data</span>
                    </div>
                    <IconChevronDown
                      size={14}
                      className={`dropdown-chevron ${isMasterDataOpen ? 'chevron-rotated' : ''}`}
                    />
                  </button>

                  {/* Sub-menu Master Data di dalam kotak biru */}
                  {isMasterDataOpen && (
                    <div className="sidebar-submenu-list">
                      <Link
                        to="/admin/master-data?tab=divisions"
                        onClick={closeSidebar}
                        className={`sidebar-submenu-item ${activeMasterTab === 'divisions' ? 'sub-active' : ''}`}
                      >
                        <IconChevronRight size={12} className="sidebar-submenu-arrow" />
                        <span>Divisi</span>
                      </Link>

                      <Link
                        to="/admin/master-data?tab=locations"
                        onClick={closeSidebar}
                        className={`sidebar-submenu-item ${activeMasterTab === 'locations' ? 'sub-active' : ''}`}
                      >
                        <IconChevronRight size={12} className="sidebar-submenu-arrow" />
                        <span>Lokasi Kantor</span>
                      </Link>

                      <Link
                        to="/admin/master-data?tab=shifts"
                        onClick={closeSidebar}
                        className={`sidebar-submenu-item ${activeMasterTab === 'shifts' ? 'sub-active' : ''}`}
                      >
                        <IconChevronRight size={12} className="sidebar-submenu-arrow" />
                        <span>Shift Kerja</span>
                      </Link>

                      <Link
                        to="/admin/master-data?tab=holidays"
                        onClick={closeSidebar}
                        className={`sidebar-submenu-item ${activeMasterTab === 'holidays' ? 'sub-active' : ''}`}
                      >
                        <IconChevronRight size={12} className="sidebar-submenu-arrow" />
                        <span>Hari Libur</span>
                      </Link>

                      <Link
                        to="/admin/master-data?tab=settings"
                        onClick={closeSidebar}
                        className={`sidebar-submenu-item ${activeMasterTab === 'settings' ? 'sub-active' : ''}`}
                      >
                        <IconChevronRight size={12} className="sidebar-submenu-arrow" />
                        <span>Pengaturan</span>
                      </Link>
                    </div>
                  )}
                </div>

                {/* 5. Jadwal Shift */}
                <Link
                  to="/admin/schedules"
                  onClick={closeSidebar}
                  className={`sidebar-nav-item ${location.pathname === '/admin/schedules' ? 'active' : ''}`}
                >
                  <IconShift size={20} className="sidebar-nav-icon" />
                  <span>Jadwal Shift</span>
                </Link>

                {/* 6. Karyawan */}
                <Link
                  to="/admin/users"
                  onClick={closeSidebar}
                  className={`sidebar-nav-item ${location.pathname === '/admin/users' ? 'active' : ''}`}
                >
                  <IconUsers size={20} className="sidebar-nav-icon" />
                  <span>Karyawan</span>
                </Link>
              </>
            )}

            {/* Menu Karyawan & Atasan */}
            {isRole(['karyawan', 'atasan']) && (
              <>
                <Link
                  to="/attendance"
                  onClick={closeSidebar}
                  className={`sidebar-nav-item ${location.pathname === '/attendance' ? 'active' : ''}`}
                >
                  <IconMonitoring size={20} className="sidebar-nav-icon" />
                  <span>Presensi</span>
                </Link>
                <Link
                  to="/history"
                  onClick={closeSidebar}
                  className={`sidebar-nav-item ${location.pathname === '/history' ? 'active' : ''}`}
                >
                  <IconCalendar size={20} className="sidebar-nav-icon" />
                  <span>Riwayat & Kalender</span>
                </Link>
              </>
            )}

            {/* Menu Atasan Tambahan */}
            {isRole(['atasan']) && (
              <Link
                to="/supervisor/dashboard"
                onClick={closeSidebar}
                className={`sidebar-nav-item ${location.pathname === '/supervisor/dashboard' ? 'active' : ''}`}
              >
                <IconUsers size={20} className="sidebar-nav-icon" />
                <span>Monitoring Tim</span>
              </Link>
            )}
          </nav>
        </div>

        {/* Tombol Logout di Bawah Sidebar */}
        {user && (
          <div className="sidebar-bottom-section">
            <button
              type="button"
              onClick={() => {
                closeSidebar();
                logout();
              }}
              className="btn-sidebar-logout"
            >
              <span>Logout</span>
              <IconLogout size={18} />
            </button>
          </div>
        )}
      </aside>

      {/* Konten Halaman */}
      <main className="app-main-content">
        {title && <h2 className="app-page-title">{title}</h2>}
        {children}
      </main>
    </div>
  );
};

export default AppLayout;

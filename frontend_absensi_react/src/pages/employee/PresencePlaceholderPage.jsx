import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function PresencePlaceholderPage() {
  const { user, logoutPresensi, getPortalSwitchTarget } = useAuth('presence');
  const navigate = useNavigate();
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const canAccessDashboard = ['super_admin', 'admin', 'atasan'].includes(user?.role);

  const formatRole = (role) => {
    switch (role) {
      case 'super_admin': return 'Super Admin';
      case 'admin': return 'Administrator';
      case 'atasan': return 'Atasan / Supervisor';
      case 'karyawan': return 'Karyawan';
      default: return role || 'Pegawai';
    }
  };

  const formattedDate = currentTime.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const formattedTime = currentTime.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <div className="min-h-screen bg-slate-100 flex justify-center sm:py-6">
      {/* Container Mobile Viewport (Bersih tanpa bezel fisik ponsel) */}
      <div className="w-full max-w-md bg-white sm:rounded-2xl sm:shadow-md border-x sm:border border-slate-200/90 flex flex-col min-h-screen sm:min-h-[700px] overflow-hidden">

        {/* Mobile Header App */}
        <div className="bg-white px-5 pt-4 pb-3 border-b border-slate-200/80 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-sm shadow-xs">
                {user?.name?.charAt(0).toUpperCase() || 'U'}
              </div>
              <div>
                <h1 className="text-sm font-bold text-slate-900 line-clamp-1">{user?.name}</h1>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
                  <span className="inline-block px-1.5 py-0.2 bg-blue-50 text-blue-700 font-semibold rounded text-[10px] border border-blue-100">
                    {formatRole(user?.role)}
                  </span>
                  <span>•</span>
                  <span>{user?.employee_id || 'NIK -'}</span>
                </div>
              </div>
            </div>

            {canAccessDashboard && (
              <button
                type="button"
                onClick={() => navigate(getPortalSwitchTarget('admin', 'presence'))}
                className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors text-xs font-semibold flex items-center gap-1"
                title="Kembali ke Dashboard"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                <span className="hidden xs:inline">Dashboard</span>
              </button>
            )}
          </div>

          {/* Jam & Tanggal Realtime */}
          <div className="mt-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white p-3 rounded-xl shadow-xs text-center">
            <div className="text-2xl font-bold tracking-tight font-mono">{formattedTime}</div>
            <div className="text-[11px] text-blue-100 font-medium mt-0.5">{formattedDate}</div>
          </div>
        </div>

        {/* Scrollable Mobile Body Content (Placeholder Area) */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col justify-between space-y-4">
          
          {/* Main Card: Placeholder Kamera Selfie & Geofencing */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 text-center shadow-2xs flex-1 flex flex-col items-center justify-center">
            
            {/* Camera & GPS Ring Visual */}
            <div className="relative mb-4">
              <div className="w-20 h-20 rounded-full bg-blue-50 border-2 border-dashed border-blue-300 flex items-center justify-center text-blue-600 mx-auto">
                <svg className="w-9 h-9" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-amber-500 text-white flex items-center justify-center text-xs shadow-xs border-2 border-white">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
            </div>

            <span className="inline-flex items-center px-2.5 py-0.8 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 mb-2">
              Menunggu Desain Tampilan
            </span>

            <h2 className="text-base font-bold text-slate-800 mb-1.5">
              Halaman Presensi Mandiri
            </h2>
            <p className="text-xs text-slate-500 max-w-xs leading-relaxed mb-4">
              Halaman ini disiapkan khusus dengan rasio layar seluler (smartphone) untuk pengambilan swafoto (selfie) dan validasi radius GPS kantor.
            </p>

            <div className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-left space-y-2 text-[11px] text-slate-600">
              <div className="flex items-center gap-2 text-slate-700 font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>Rasio tampilan: Smartphone Optimized</span>
              </div>
              <div className="flex items-center gap-2 text-slate-700 font-medium">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                <span>Fitur: Kamera Selfie Wajah + GPS Geolocation</span>
              </div>
              <div className="flex items-center gap-2 text-slate-700 font-medium">
                <span className="w-2 h-2 rounded-full bg-indigo-500" />
                <span>Aksesibilitas: Karyawan, Atasan, Admin, Super Admin</span>
              </div>
            </div>
          </div>

          {/* Bottom Actions */}
          <div className="space-y-2 pt-1">
            {canAccessDashboard && (
              <button
                type="button"
                onClick={() => navigate(getPortalSwitchTarget('admin', 'presence'))}
                className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                <span>Kembali ke Beranda Dashboard</span>
              </button>
            )}

            <button
              type="button"
              onClick={async () => {
                await logoutPresensi();
                navigate('/presensi/login', { replace: true });
              }}
              className="w-full py-2.5 px-4 bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 text-xs font-semibold rounded-xl shadow-2xs transition-colors flex items-center justify-center gap-2"
            >
              <svg className="w-4 h-4 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              <span>Keluar Akun</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

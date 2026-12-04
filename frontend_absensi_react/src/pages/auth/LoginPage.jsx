import { useState } from 'react';
import { useNavigate, useLocation, Navigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { sanitizeRedirectPath } from '../../utils/portalSession';

const PORTAL_THEMES = {
  presence: {
    badge: 'Portal Presensi Pegawai',
    headline: 'Sistem Informasi Presensi & Disiplin Aparatur',
    description:
      'Platform pencatatan kehadiran GPS & swafoto, riwayat disiplin, serta pengajuan izin mandiri seluruh pegawai.',
    welcomeLabel: 'Portal Kehadiran',
    formTitle: 'Masuk untuk Presensi',
    formSubtitle: 'Masukkan NIK 9 digit dan kata sandi Anda untuk membuka layanan presensi.',
    submitLabel: 'Masuk ke Presensi',
    focusRing: 'focus:ring-teal-600 focus:border-teal-600',
    submitBtn: 'bg-teal-700 hover:bg-teal-800 active:bg-teal-900',
    accentText: 'text-teal-700 hover:text-teal-800',
    leftBadge: 'bg-teal-500/15 border-teal-500/30 text-teal-300',
    leftIconBox: 'bg-teal-600/30 border-teal-400/40 text-teal-300',
    mobileIconBox: 'bg-teal-600',
    showAdminTestingHint: false,
  },
  admin: {
    badge: 'Portal Administrasi & Pimpinan',
    headline: 'Pusat Kendali Kehadiran & Data Kepegawaian',
    description:
      'Dashboard untuk Pengelolaan dan Pengaturan Data',
    welcomeLabel: 'Akses Dashboard Admin',
    formTitle: 'Masuk ke Dashboard Admin',
    formSubtitle: 'Khusus akun Super Admin, Admin, dan Atasan. Akun karyawan masuk lewat portal presensi.',
    submitLabel: 'Masuk ke Dashboard',
    focusRing: 'focus:ring-blue-600 focus:border-blue-600',
    submitBtn: 'bg-blue-700 hover:bg-blue-800 active:bg-blue-900',
    accentText: 'text-blue-700 hover:text-blue-800',
    leftBadge: 'bg-blue-500/20 border-blue-400/35 text-blue-200',
    leftIconBox: 'bg-blue-600/30 border-blue-400/40 text-blue-200',
    mobileIconBox: 'bg-blue-700',
    showAdminTestingHint: true,
  },
};

export const LoginPage = ({ portal = 'presence' }) => {
  const isAdminPortal = portal === 'admin';
  const theme = PORTAL_THEMES[isAdminPortal ? 'admin' : 'presence'];
  const { login, isAuthenticated, user } = useAuth(portal);
  const navigate = useNavigate();
  const location = useLocation();

  const searchParams = new URLSearchParams(location.search);
  const redirectParam = searchParams.get('redirect');
  const reasonParam = searchParams.get('reason');
  const targetAfterLogin = sanitizeRedirectPath(redirectParam, portal);

  const [employeeId, setEmployeeId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (isAuthenticated && user) {
    if (user.must_change_password) {
      return <Navigate to={`/change-password?portal=${portal}`} replace />;
    }
    return <Navigate to={targetAfterLogin} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const result = await login(employeeId.trim(), password);
      const loggedInUser = result.user || result;

      if (loggedInUser.must_change_password) {
        navigate(`/change-password?portal=${portal}`, { replace: true });
        return;
      }

      navigate(targetAfterLogin, { replace: true });
    } catch (err) {
      if (err.response) {
        const status = err.response.status;
        const msg = err.response.data?.message;

        if (status === 422) {
          setError(msg || 'Nomor Karyawan (NIK) atau password salah.');
        } else if (status === 403) {
          setError(msg || 'Akses ditolak untuk akun ini.');
        } else if (status === 429) {
          setError(
            msg || 'Terlalu banyak percobaan login gagal. Akun dikunci sementara. Silakan coba kembali beberapa menit lagi.'
          );
        } else {
          setError(msg || 'Terjadi kesalahan pada server.');
        }
      } else {
        setError(err.message || 'Gagal terhubung ke backend server. Pastikan API aktif.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 font-sans">
      {/* Panel Kiri - Identitas Portal */}
      <div className="hidden md:flex md:w-5/12 bg-gradient-to-br from-[#0c2340] via-[#091a32] to-[#061224] text-white p-12 flex-col justify-between relative overflow-hidden shadow-2xl">
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex items-center gap-3 relative z-10">
          <div className={`w-11 h-11 border rounded-xl flex items-center justify-center shadow-inner ${theme.leftIconBox}`}>
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {isAdminPortal ? (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                />
              ) : (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              )}
            </svg>
          </div>
          <div>
            <h2 className="text-base font-bold tracking-tight text-white leading-tight">SIM-Presensi</h2>
            <p className="text-xs text-slate-300 font-medium tracking-wide">
              {isAdminPortal ? 'Konsol Administrasi' : 'Layanan Presensi v2.0'}
            </p>
          </div>
        </div>

        <div className="my-auto py-12 relative z-10">
          <span className={`inline-block py-1 px-3 rounded-full border text-xs font-semibold tracking-wider uppercase mb-5 ${theme.leftBadge}`}>
            {theme.badge}
          </span>
          <h1 className="text-3xl lg:text-4xl font-extrabold leading-tight text-white tracking-tight">
            {theme.headline}
          </h1>
          <p className="mt-4 text-slate-300 text-sm lg:text-base leading-relaxed max-w-md">{theme.description}</p>
        </div>

        <div className="text-xs text-slate-400 border-t border-slate-800/80 pt-6 relative z-10 flex items-center justify-between">
          <span>&copy; {new Date().getFullYear()} Instansi Pemerintah Daerah</span>
          <span className="flex items-center gap-1.5 text-emerald-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            Server Terkoneksi
          </span>
        </div>
      </div>

      {/* Panel Kanan - Formulir Login */}
      <div className="w-full md:w-7/12 flex items-center justify-center p-6 sm:p-12 lg:p-16">
        <div className="max-w-md w-full">
          <div className="flex md:hidden items-center gap-3 mb-8">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-md ${theme.mobileIconBox}`}>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 leading-tight">SIM-Presensi</h2>
              <p className="text-xs text-slate-500">{theme.badge}</p>
            </div>
          </div>

          <div className="mb-8">
            <span className={`text-xs font-bold tracking-wider uppercase ${theme.accentText}`}>
              {theme.welcomeLabel}
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1 tracking-tight">
              {theme.formTitle}
            </h2>
            <p className="text-sm text-slate-500 mt-2">{theme.formSubtitle}</p>
          </div>

          {reasonParam === 'idle' && !error && (
            <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm flex items-start gap-3">
              <svg className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Sesi Anda berakhir karena tidak ada aktivitas selama 30 menit. Silakan login kembali.</span>
            </div>
          )}

          {error && (
            <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-3">
              <svg className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Nomor Induk Karyawan (NIK)
              </label>
              <input
                type="text"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                placeholder="Contoh: 011226001"
                required
                maxLength={16}
                disabled={loading}
                className={`w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 transition-all text-slate-900 placeholder:text-slate-400 bg-white text-sm outline-none ${theme.focusRing}`}
                autoFocus
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Kata Sandi</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  required
                  disabled={loading}
                  className={`w-full px-4 py-3 pr-11 rounded-xl border border-slate-300 focus:ring-2 transition-all text-slate-900 placeholder:text-slate-400 bg-white text-sm outline-none ${theme.focusRing}`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 transition-colors"
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                >
                  {showPassword ? (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end">
              <Link
                to={`/forgot-password?portal=${portal}`}
                className={`text-xs font-semibold transition-colors ${theme.accentText}`}
              >
                Lupa Password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`w-full py-3.5 px-4 text-white font-semibold rounded-xl transition-all shadow-md hover:shadow-lg disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm mt-2 cursor-pointer ${theme.submitBtn}`}
            >
              {loading ? (
                <>
                  <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>Memverifikasi...</span>
                </>
              ) : (
                <>
                  <span>{theme.submitLabel}</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                </>
              )}
            </button>
          </form>

          {theme.showAdminTestingHint && (
            <div className="mt-8 pt-6 border-t border-slate-200 text-xs text-slate-500">
              <p className="font-semibold text-slate-700 mb-1.5">Kredensial Default Awal (Testing):</p>
              <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 bg-slate-100/70 p-2.5 rounded-lg border border-slate-200">
                <div><span className="font-semibold">Super Admin:</span> 011226001</div>
                <div><span className="font-semibold">Pass:</span> SuperAdmin123!</div>
                <div><span className="font-semibold">Admin:</span> 011226002</div>
                <div><span className="font-semibold">Pass:</span> AdminPass123!</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LoginPage;

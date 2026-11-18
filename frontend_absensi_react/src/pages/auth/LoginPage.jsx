import { useState } from 'react';
import { useNavigate, useLocation, Navigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export const LoginPage = () => {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [employeeId, setEmployeeId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Jika sudah login, langsung alihkan sesuai role & status ganti password
  if (isAuthenticated && user) {
    if (user.must_change_password) {
      return <Navigate to="/change-password" replace />;
    }
    const defaultPath = ['super_admin', 'admin', 'atasan'].includes(user.role) 
      ? '/admin/dashboard' 
      : '/attendance';
    return <Navigate to={defaultPath} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const result = await login(employeeId.trim(), password);
      const loggedInUser = result.user || result;

      if (loggedInUser.must_change_password) {
        navigate('/change-password', { replace: true });
        return;
      }

      const from = location.state?.from?.pathname;
      if (from && from !== '/login') {
        navigate(from, { replace: true });
      } else {
        const defaultPath = ['super_admin', 'admin', 'atasan'].includes(loggedInUser.role)
          ? '/admin/dashboard'
          : '/attendance';
        navigate(defaultPath, { replace: true });
      }
    } catch (err) {
      if (err.response) {
        const status = err.response.status;
        const msg = err.response.data?.message;

        if (status === 422) {
          setError(msg || 'Nomor Karyawan (NIK) atau password salah.');
        } else if (status === 403) {
          setError(msg || 'Akun tidak aktif. Silakan hubungi administrator.');
        } else if (status === 429) {
          setError(msg || 'Terlalu banyak percobaan login gagal. Akun dikunci sementara. Silakan coba kembali 5 menit lagi.');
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
      {/* Panel Kiri - Branding & Visual Kedinasan */}
      <div className="hidden md:flex md:w-5/12 bg-gradient-to-br from-[#0c2340] via-[#091a32] to-[#061224] text-white p-12 flex-col justify-between relative overflow-hidden shadow-2xl">
        {/* Dekorasi Aksen Lingkaran Glow */}
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Brand Header */}
        <div className="flex items-center gap-3 relative z-10">
          <div className="w-11 h-11 bg-teal-600/30 border border-teal-400/40 rounded-xl flex items-center justify-center text-teal-300 shadow-inner">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <div>
            <h2 className="text-base font-bold tracking-tight text-white leading-tight">SIM-Presensi</h2>
            <p className="text-xs text-teal-300/80 font-medium tracking-wide">Edisi Kedinasan v2.0</p>
          </div>
        </div>

        {/* Hero Copy */}
        <div className="my-auto py-12 relative z-10">
          <span className="inline-block py-1 px-3 rounded-full bg-teal-500/15 border border-teal-500/30 text-teal-300 text-xs font-semibold tracking-wider uppercase mb-5">
            Portal Manajemen Kehadiran
          </span>
          <h1 className="text-3xl lg:text-4xl font-extrabold leading-tight text-white tracking-tight">
            Sistem Informasi Presensi & Disiplin Aparatur
          </h1>
          <p className="mt-4 text-slate-300 text-sm lg:text-base leading-relaxed max-w-md">
            Platform terpadu pencatatan presensi GPS, pengawasan jam kerja, dan layanan mandiri perizinan aparatur pemerintah.
          </p>
        </div>

        {/* Footer Info */}
        <div className="text-xs text-slate-400 border-t border-slate-800/80 pt-6 relative z-10 flex items-center justify-between">
          <span>&copy; {new Date().getFullYear()} Instansi Pemerintah Daerah</span>
          <span className="flex items-center gap-1.5 text-teal-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            Server Terkoneksi
          </span>
        </div>
      </div>

      {/* Panel Kanan - Formulir Login */}
      <div className="w-full md:w-7/12 flex items-center justify-center p-6 sm:p-12 lg:p-16">
        <div className="max-w-md w-full">
          {/* Header Mobile Brand (Tampil di layar HP) */}
          <div className="flex md:hidden items-center gap-3 mb-8">
            <div className="w-10 h-10 bg-teal-600 rounded-xl flex items-center justify-center text-white shadow-md">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 leading-tight">SIM-Presensi</h2>
              <p className="text-xs text-slate-500">Portal Kehadiran Aparatur</p>
            </div>
          </div>

          <div className="mb-8">
            <span className="text-xs font-bold tracking-wider text-teal-700 uppercase">
              Selamat Datang
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1 tracking-tight">
              Masuk ke akun Anda
            </h2>
            <p className="text-sm text-slate-500 mt-2">
              Gunakan Nomor Induk Karyawan (NIK 9 digit) dan kata sandi Anda untuk mengakses sistem.
            </p>
          </div>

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
              <div className="relative">
                <input
                  type="text"
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  placeholder="Contoh: 010126001"
                  required
                  maxLength={16}
                  disabled={loading}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-600 focus:border-teal-600 transition-all text-slate-900 placeholder:text-slate-400 bg-white text-sm outline-none"
                  autoFocus
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  required
                  disabled={loading}
                  className="w-full px-4 py-3 pr-11 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-600 focus:border-teal-600 transition-all text-slate-900 placeholder:text-slate-400 bg-white text-sm outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 transition-colors"
                  aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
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
                to="/forgot-password"
                className="text-xs font-semibold text-teal-700 hover:text-teal-800 transition-colors"
              >
                Lupa Password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-4 bg-teal-700 hover:bg-teal-800 active:bg-teal-900 text-white font-semibold rounded-xl transition-all shadow-md hover:shadow-lg disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm mt-2"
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
                  <span>Masuk</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                </>
              )}
            </button>
          </form>

          {/* Quick Credential Hint untuk Testing */}
          <div className="mt-8 pt-6 border-t border-slate-200 text-xs text-slate-500">
            <p className="font-semibold text-slate-700 mb-1.5">Kredensial Default Awal (Testing):</p>
            <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 bg-slate-100/70 p-2.5 rounded-lg border border-slate-200">
              <div><span className="font-semibold">Super Admin:</span> 010126001</div>
              <div><span className="font-semibold">Pass:</span> SuperAdmin123!</div>
              <div><span className="font-semibold">Admin:</span> 010126002</div>
              <div><span className="font-semibold">Pass:</span> AdminPass123!</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;

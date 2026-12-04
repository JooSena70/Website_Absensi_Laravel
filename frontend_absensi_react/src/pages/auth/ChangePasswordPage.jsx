import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import authService from '../../api/authService';
import { resolveLoginPathForPortal } from '../../utils/portalSession';

export const ChangePasswordPage = () => {
  const { user, updateUser, logout, activePortal } = useAuth();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const validatePassword = () => {
    if (password.length < 8) {
      return 'Password baru minimal 8 karakter.';
    }
    if (password !== passwordConfirmation) {
      return 'Konfirmasi password baru tidak cocok.';
    }
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const clientError = validatePassword();
    if (clientError) {
      setError(clientError);
      return;
    }

    setLoading(true);

    try {
      const response = await authService.changePassword(
        {
          current_password: currentPassword,
          password: password,
          password_confirmation: passwordConfirmation,
        },
        activePortal
      );

      updateUser({ must_change_password: false });
      setSuccess(response.message || 'Password berhasil diubah!');

      setTimeout(() => {
        const defaultPath = activePortal === 'admin' ? '/admin/dashboard' : '/presensi';
        navigate(defaultPath, { replace: true });
      }, 1000);
    } catch (err) {
      if (err.response) {
        const msg = err.response.data?.message;
        const errors = err.response.data?.errors;
        if (errors) {
          const firstKey = Object.keys(errors)[0];
          setError(errors[firstKey][0]);
        } else {
          setError(msg || 'Gagal mengubah password.');
        }
      } else {
        setError(err.message || 'Gagal menghubungi server backend.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-6 font-sans">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200/80 shadow-xl p-8 sm:p-10">
        <div className="text-center mb-6">
          <div className="w-12 h-12 bg-amber-50 border border-amber-200 text-amber-700 rounded-xl flex items-center justify-center mx-auto mb-4">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Wajib Ganti Password</h2>
          <p className="text-sm text-slate-500 mt-2">
            Demi keamanan akun Anda, silakan ubah kata sandi sementara yang diberikan sebelum melanjutkan ke sistem.
          </p>
        </div>

        {user?.must_change_password && (
          <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-800 text-xs sm:text-sm flex items-start gap-3">
            <svg className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>
              <strong>Perhatian:</strong> Akun Anda baru dibuat atau di-reset. Anda wajib membuat password baru pribadi sebelum dapat mengakses dasbor sistem.
            </span>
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

        {success && (
          <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start gap-3">
            <svg className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
            </svg>
            <span>{success} Mengalihkan ke sistem...</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              Password Saat Ini (Password Sementara)
            </label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Masukkan password saat ini"
              required
              disabled={loading}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-600 focus:border-teal-600 transition-all text-slate-900 placeholder:text-slate-400 bg-white text-sm outline-none"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              Password Baru (Minimal 8 Karakter)
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan password baru"
              required
              disabled={loading}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-600 focus:border-teal-600 transition-all text-slate-900 placeholder:text-slate-400 bg-white text-sm outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              Konfirmasi Password Baru
            </label>
            <input
              type="password"
              value={passwordConfirmation}
              onChange={(e) => setPasswordConfirmation(e.target.value)}
              placeholder="Ulangi password baru"
              required
              disabled={loading}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-600 focus:border-teal-600 transition-all text-slate-900 placeholder:text-slate-400 bg-white text-sm outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 py-3.5 px-4 bg-teal-700 hover:bg-teal-800 text-white font-semibold rounded-xl transition-all shadow-md hover:shadow-lg disabled:opacity-60 flex items-center justify-center gap-2 text-sm cursor-pointer"
          >
            {loading
              ? 'Menyimpan...'
              : user?.must_change_password
              ? 'Perbarui Password & Masuk'
              : 'Simpan Kata Sandi'}
          </button>
        </form>

        <div className="mt-8 pt-6 border-t border-slate-200 flex items-center justify-center gap-4">
          {!user?.must_change_password && (
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="text-xs font-semibold text-slate-600 hover:text-slate-800 transition-colors cursor-pointer"
            >
              Kembali
            </button>
          )}
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate(resolveLoginPathForPortal(activePortal), { replace: true });
            }}
            className="text-xs font-semibold text-rose-600 hover:text-rose-700 transition-colors cursor-pointer"
          >
            Keluar Sesi (Logout)
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChangePasswordPage;

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import authApi from '../../api/auth';
import { AppLayout } from './Placeholders';
import './LoginPage.css';
import './ChangePasswordPage.css';

export const ChangePasswordPage = () => {
  const { user, updateUser } = useAuth();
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
    if (!/[A-Z]/.test(password)) {
      return 'Password baru wajib mengandung minimal 1 huruf kapital.';
    }
    if (!/[0-9]/.test(password)) {
      return 'Password baru wajib mengandung minimal 1 angka.';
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
      const response = await authApi.changePassword({
        current_password: currentPassword,
        password: password,
        password_confirmation: passwordConfirmation,
      });

      updateUser({ must_change_password: false });
      setSuccess(response.data?.message || 'Password berhasil diubah!');

      setTimeout(() => {
        const defaultPath = user?.role === 'admin' ? '/admin/monitoring' : '/attendance';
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
        setError('Gagal menghubungi server.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppLayout title="Ganti Password Wajib">
      <div className="change-password-container">
        {user?.must_change_password && (
          <div className="alert-warning">
            <strong>Perhatian:</strong> Akun Anda baru dibuat atau di-reset. Anda wajib mengganti password sementara sebelum dapat menggunakan fitur absensi.
          </div>
        )}

        {error && <div className="alert-error">{error}</div>}
        {success && <div className="alert-success">{success}</div>}

        <form onSubmit={handleSubmit} className="change-password-card">
          <div className="form-group">
            <label className="form-label">Password Saat Ini (Password Sementara)</label>
            <input
              type="password"
              className="form-input"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Masukkan password saat ini"
              required
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Password Baru</label>
            <input
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 8 karakter, 1 kapital, 1 angka"
              required
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Konfirmasi Password Baru</label>
            <input
              type="password"
              className="form-input"
              value={passwordConfirmation}
              onChange={(e) => setPasswordConfirmation(e.target.value)}
              placeholder="Ketik ulang password baru"
              required
              disabled={loading}
            />
          </div>

          <div className="password-rules">
            <strong>Syarat Password Baru:</strong>
            <ul>
              <li>Minimal 8 karakter</li>
              <li>Minimal 1 huruf kapital (A-Z)</li>
              <li>Minimal 1 angka (0-9)</li>
            </ul>
          </div>

          <button type="submit" className="btn-submit" disabled={loading}>
            {loading ? 'Menyimpan...' : 'Simpan Password Baru'}
          </button>
        </form>
      </div>
    </AppLayout>
  );
};

export default ChangePasswordPage;

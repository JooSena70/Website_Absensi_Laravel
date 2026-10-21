import { useState } from 'react';
import { useNavigate, useLocation, Navigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './LoginPage.css';

export const LoginPage = () => {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [employeeId, setEmployeeId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Jika sudah login, langsung alihkan sesuai role
  if (isAuthenticated && user) {
    if (user.must_change_password) {
      return <Navigate to="/change-password" replace />;
    }
    const defaultPath = user.role === 'admin' ? '/admin/dashboard' : '/attendance';
    return <Navigate to={defaultPath} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const result = await login(employeeId.trim(), password);
      const loggedInUser = result.user;

      if (loggedInUser.must_change_password) {
        navigate('/change-password', { replace: true });
        return;
      }

      const from = location.state?.from?.pathname;
      if (from && from !== '/login') {
        navigate(from, { replace: true });
      } else {
        const defaultPath = loggedInUser.role === 'admin' ? '/admin/dashboard' : '/attendance';
        navigate(defaultPath, { replace: true });
      }
    } catch (err) {
      if (err.response) {
        const status = err.response.status;
        const msg = err.response.data?.message;

        if (status === 422) {
          setError(msg || 'Nomor karyawan atau password salah.');
        } else if (status === 403) {
          setError(msg || 'Akun tidak aktif. Silakan hubungi admin.');
        } else if (status === 429) {
          setError('Terlalu banyak percobaan login. Silakan tunggu 1 menit.');
        } else {
          setError(msg || 'Terjadi kesalahan pada server.');
        }
      } else {
        setError('Gagal terhubung ke backend. Pastikan server Laravel aktif.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-wrapper">
      <div className="login-card">
        <div className="login-header">
          <h2 className="login-title">Sistem Presensi</h2>
          <p className="login-subtitle">Masuk menggunakan Nomor Karyawan & Password</p>
        </div>

        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Nomor Karyawan (NIK)</label>
            <input
              type="text"
              className="form-input"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              placeholder="Contoh: 012026001"
              required
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
            <input
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan password"
              required
              disabled={loading}
            />
          </div>

          <div className="login-extra-actions">
            <Link to="/forgot-password" className="forgot-password-link">
              Lupa Password?
            </Link>
          </div>

          <button type="submit" className="btn-submit" disabled={loading}>
            {loading ? 'Memproses...' : 'Login'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default LoginPage;

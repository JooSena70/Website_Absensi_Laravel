import { useState } from 'react';
import { Link } from 'react-router-dom';
import authApi from '../../api/auth';
import './ForgotPasswordPage.css';

export const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');
    setLoading(true);

    try {
      const response = await authApi.forgotPassword({ email: email.trim() });
      setSuccessMessage(
        response.data?.message ||
          'Tautan reset password telah dikirim ke email Anda. Silakan periksa kotak masuk atau spam.'
      );
      setEmail('');
    } catch (err) {
      if (err.response) {
        setError(err.response.data?.message || 'Terjadi kesalahan saat memproses permintaan.');
      } else {
        setError('Gagal terhubung ke server backend.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="forgot-wrapper">
      <div className="forgot-card">
        <div className="forgot-header">
          <h2 className="forgot-title">Lupa Password</h2>
          <p className="forgot-subtitle">
            Masukkan email akun Anda. Kami akan mengirimkan tautan untuk mengatur ulang kata sandi.
          </p>
        </div>

        {error && <div className="alert-error">{error}</div>}
        {successMessage && <div className="alert-success">{successMessage}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Alamat Email Terdaftar</label>
            <input
              type="email"
              className="form-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={loading}
              autoFocus
            />
          </div>

          <button type="submit" className="btn-submit" disabled={loading}>
            {loading ? 'Mengirim Tautan...' : 'Kirim Link Reset Password'}
          </button>
        </form>

        <div className="auth-footer-links">
          <Link to="/login" className="auth-link">
            &larr; Kembali ke Halaman Login
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;

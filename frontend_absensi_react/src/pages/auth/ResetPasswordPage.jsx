import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import authApi from '../../api/auth';
import './ResetPasswordPage.css';

export const ResetPasswordPage = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const emailQuery = searchParams.get('email') || '';

  const [email, setEmail] = useState(emailQuery);
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  // Periksa apakah token tersedia di parameter URL
  useEffect(() => {
    if (!token) {
      setError('Tautan reset password tidak valid atau tidak memiliki token verifikasi.');
    }
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!token) {
      setError('Token reset password tidak ditemukan. Silakan minta tautan baru.');
      return;
    }

    // Validasi Sisi Klien
    if (password.length < 8) {
      setError('Password baru minimal harus 8 karakter.');
      return;
    }
    if (!/[A-Z]/.test(password)) {
      setError('Password baru harus mengandung minimal satu huruf kapital (A-Z).');
      return;
    }
    if (!/[0-9]/.test(password)) {
      setError('Password baru harus mengandung minimal satu angka (0-9).');
      return;
    }
    if (password !== passwordConfirmation) {
      setError('Konfirmasi password tidak cocok.');
      return;
    }

    setLoading(true);

    try {
      const response = await authApi.resetPassword({
        token,
        email: email.trim(),
        password,
        password_confirmation: passwordConfirmation,
      });

      setSuccess(true);
      setSuccessMessage(
        response.data?.message || 'Password berhasil diatur ulang. Silakan login dengan password baru Anda.'
      );
    } catch (err) {
      if (err.response) {
        setError(err.response.data?.message || 'Gagal mengatur ulang password.');
      } else {
        setError('Gagal terhubung ke server backend.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="reset-wrapper">
      <div className="reset-card">
        <div className="reset-header">
          <h2 className="reset-title">Atur Ulang Password</h2>
          <p className="reset-subtitle">Buat password baru yang aman untuk akun sistem presensi Anda.</p>
        </div>

        {error && <div className="alert-error">{error}</div>}

        {success ? (
          <div className="alert-success">
            <p><strong>Berhasil!</strong></p>
            <p>{successMessage}</p>
            <Link to="/login" className="btn-success-action">
              Menuju Halaman Login
            </Link>
          </div>
        ) : (
          <>
            <div className="password-rules">
              <div className="password-rules-title">Ketentuan Password Baru:</div>
              <ul className="password-rules-list">
                <li>Minimal 8 karakter</li>
                <li>Mengandung minimal satu huruf kapital (A-Z)</li>
                <li>Mengandung minimal satu angka (0-9)</li>
              </ul>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Email Terdaftar</label>
                <input
                  type="email"
                  className="form-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={loading || Boolean(emailQuery)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Password Baru</label>
                <input
                  type="password"
                  className="form-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password baru"
                  required
                  disabled={loading || !token}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Konfirmasi Password Baru</label>
                <input
                  type="password"
                  className="form-input"
                  value={passwordConfirmation}
                  onChange={(e) => setPasswordConfirmation(e.target.value)}
                  placeholder="Ulangi password baru"
                  required
                  disabled={loading || !token}
                />
              </div>

              <button type="submit" className="btn-submit" disabled={loading || !token}>
                {loading ? 'Menyimpan Password...' : 'Simpan Password Baru'}
              </button>
            </form>
          </>
        )}

        <div className="auth-footer-links">
          <Link to="/login" className="auth-link">
            &larr; Kembali ke Halaman Login
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ResetPasswordPage;

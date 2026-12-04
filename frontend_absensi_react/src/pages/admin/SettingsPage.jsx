import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AppLayout from '../../components/AppLayout';
import { useAuth } from '../../context/AuthContext';
import settingService from '../../api/settingService';

export const SettingsPage = () => {
  const { user, getPortalSwitchTarget } = useAuth('admin');
  const navigate = useNavigate();
  const canManageSystemSettings = ['super_admin', 'admin'].includes(user?.role);

  // State Parameter Presensi & Cuti
  const [settings, setSettings] = useState({
    checkin_open_before_min: 45,
    login_lockout_min: 5,
    late_tolerance_min: 15,
    checkout_grace_period_min: 120,
    annual_leave_quota: 12,
    cuti_melahirkan_quota: 90,
  });

  const [loading, setLoading] = useState(canManageSystemSettings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSuccess, setSettingsSuccess] = useState(null);
  const [settingsError, setSettingsError] = useState(null);
  const [savingLeave, setSavingLeave] = useState(false);
  const [leaveSuccess, setLeaveSuccess] = useState(null);
  const [leaveError, setLeaveError] = useState(null);

  // Modal Ganti Password State
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    password: '',
    password_confirmation: '',
  });
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState(null);
  const [passwordSuccess, setPasswordSuccess] = useState(null);

  // Ambil data pengaturan dari backend (khusus Admin & Super Admin)
  useEffect(() => {
    if (!canManageSystemSettings) {
      return;
    }

    const fetchSettings = async () => {
      try {
        setLoading(true);
        const res = await settingService.getSettings();
        if (res.data?.data) {
          setSettings({
            checkin_open_before_min: res.data.data.checkin_open_before_min ?? 45,
            login_lockout_min: res.data.data.login_lockout_min ?? 5,
            late_tolerance_min: res.data.data.late_tolerance_min ?? 15,
            checkout_grace_period_min: res.data.data.checkout_grace_period_min ?? 120,
            annual_leave_quota: res.data.data.annual_leave_quota ?? 12,
            cuti_melahirkan_quota: res.data.data.cuti_melahirkan_quota ?? 90,
          });
        }
      } catch (err) {
        setSettingsError(err.response?.data?.message || 'Gagal memuat parameter pengaturan.');
      } finally {
        setLoading(false);
      }
    };

    fetchSettings();
  }, [canManageSystemSettings]);

  // Helper simpan bagian pengaturan (Aturan Presensi / Aturan Cuti)
  const submitSettingsKeys = async (keys, setSaving, setSuccess, setError) => {
    setSaving(true);
    setSuccess(null);
    setError(null);
    try {
      const payload = Object.fromEntries(keys.map((k) => [k, parseInt(settings[k], 10)]));
      const res = await settingService.updateSettings(payload);
      setSuccess(res.data?.message || 'Pengaturan berhasil disimpan.');
      setTimeout(() => setSuccess(null), 4000);
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSettings = (e) => {
    e.preventDefault();
    submitSettingsKeys(
      ['checkin_open_before_min', 'login_lockout_min', 'late_tolerance_min', 'checkout_grace_period_min'],
      setSavingSettings,
      setSettingsSuccess,
      setSettingsError
    );
  };

  const handleSaveLeaveSettings = (e) => {
    e.preventDefault();
    submitSettingsKeys(
      ['annual_leave_quota', 'cuti_melahirkan_quota'],
      setSavingLeave,
      setLeaveSuccess,
      setLeaveError
    );
  };

  // Submit Ganti Password
  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (passwordForm.password !== passwordForm.password_confirmation) {
      setPasswordError('Konfirmasi password baru tidak cocok.');
      return;
    }

    if (passwordForm.password.length < 8) {
      setPasswordError('Password baru minimal 8 karakter.');
      return;
    }

    try {
      setSavingPassword(true);
      const res = await settingService.changePassword(passwordForm);
      setPasswordSuccess(res.data?.message || 'Password berhasil diperbarui.');
      setPasswordForm({
        current_password: '',
        password: '',
        password_confirmation: '',
      });
      setTimeout(() => {
        setIsPasswordModalOpen(false);
        setPasswordSuccess(null);
      }, 1500);
    } catch (err) {
      setPasswordError(err.response?.data?.message || 'Gagal mengganti password.');
    } finally {
      setSavingPassword(false);
    }
  };

  // Format Nama Peran yang ramah
  const formatRole = (role) => {
    if (!role) return '-';
    switch (role.toLowerCase()) {
      case 'super_admin':
        return 'Super Admin';
      case 'admin':
        return 'Admin';
      case 'atasan':
        return 'Atasan';
      case 'karyawan':
        return 'Karyawan';
      default:
        return role;
    }
  };

  return (
    <AppLayout title="Pengaturan">
      <div className="w-full space-y-6">
        {/* Judul Halaman */}
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Pengaturan</h1>

        {/* Layout Kartu Simetris 2 Kolom */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* ==================================================== */}
          {/* KARTU 1 (KIRI): Profil Pengguna                      */}
          {/* ==================================================== */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 sm:p-7 h-full flex flex-col justify-between space-y-5">
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                  {user?.name || 'Administrator'}
                </h2>
                <p className="text-sm font-medium text-slate-500 font-mono mt-0.5">
                  {user?.employee_id || '-'}
                </p>
              </div>

              <div className="space-y-4 pt-1">
                <div>
                  <span className="text-xs text-slate-400 font-medium block">Peran</span>
                  <span className="text-sm font-medium text-slate-800 mt-0.5 block">
                    {formatRole(user?.role)}
                  </span>
                  <div className="border-b border-slate-100 mt-3" />
                </div>

                <div>
                  <span className="text-xs text-slate-400 font-medium block">Email</span>
                  <span className="text-sm font-medium text-slate-800 mt-0.5 block">
                    {user?.email || '-'}
                  </span>
                  <div className="border-b border-slate-100 mt-3" />
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setPasswordError(null);
                  setPasswordSuccess(null);
                  setPasswordForm({ current_password: '', password: '', password_confirmation: '' });
                  setIsPasswordModalOpen(true);
                }}
                className="text-sm font-semibold text-[#0284c7] hover:text-[#0369a1] transition-colors cursor-pointer"
              >
                Ganti Password
              </button>

              {['super_admin', 'admin', 'atasan'].includes(user?.role) && (
                <button
                  type="button"
                  onClick={() => navigate(getPortalSwitchTarget('presence', 'admin'))}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                  title="Buka atau login ke halaman Presensi Mandiri"
                >
                  <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  <span>Halaman Presensi</span>
                </button>
              )}
            </div>
          </div>

          {canManageSystemSettings && (
            <>
              {/* ==================================================== */}
              {/* KARTU 2 (KANAN): Aturan Presensi                     */}
              {/* ==================================================== */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 sm:p-7 h-full space-y-5">
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">Aturan Presensi</h2>

            {/* Notifikasi Berhasil / Gagal */}
            {settingsSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-medium flex items-center gap-2">
                <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
                <span>{settingsSuccess}</span>
              </div>
            )}

            {settingsError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 font-medium flex items-center gap-2">
                <svg className="w-4 h-4 text-rose-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
                <span>{settingsError}</span>
              </div>
            )}

            <form onSubmit={handleSaveSettings} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* 1. Jendela Presensi Dibuka Sebelum */}
                <div>
                  <label className="text-xs text-slate-700 font-medium mb-1.5 block">
                    Jendela presensi dibuka sebelum (menit)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="360"
                    required
                    value={settings.checkin_open_before_min}
                    onChange={(e) =>
                      setSettings({ ...settings, checkin_open_before_min: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:ring-2 focus:ring-sky-500 focus:outline-none transition-all bg-white"
                  />
                </div>

                {/* 2. Gagal Login Reset */}
                <div>
                  <label className="text-xs text-slate-700 font-medium mb-1.5 block">
                    Gagal login reset (menit)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="120"
                    required
                    value={settings.login_lockout_min}
                    onChange={(e) =>
                      setSettings({ ...settings, login_lockout_min: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:ring-2 focus:ring-sky-500 focus:outline-none transition-all bg-white"
                  />
                </div>

                {/* 3. Toleransi Keterlambatan */}
                <div>
                  <label className="text-xs text-slate-700 font-medium mb-1.5 block">
                    Toleransi keterlambatan (menit)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="180"
                    required
                    value={settings.late_tolerance_min}
                    onChange={(e) =>
                      setSettings({ ...settings, late_tolerance_min: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:ring-2 focus:ring-sky-500 focus:outline-none transition-all bg-white"
                  />
                </div>

                {/* 4. Batas Waktu Absen Pulang */}
                <div>
                  <label className="text-xs text-slate-700 font-medium mb-1.5 block">
                    Batas waktu absen pulang (menit)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="720"
                    required
                    value={settings.checkout_grace_period_min}
                    onChange={(e) =>
                      setSettings({ ...settings, checkout_grace_period_min: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:ring-2 focus:ring-sky-500 focus:outline-none transition-all bg-white"
                  />
                </div>
              </div>

              {/* Tombol Simpan */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={savingSettings || loading}
                  className="px-6 py-2.5 bg-[#0284c7] hover:bg-[#0369a1] text-white font-semibold text-xs rounded-lg shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {savingSettings ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>

          {/* ==================================================== */}
          {/* KARTU 3 (BARIS 2 KIRI - VERTIKAL): Aturan Cuti       */}
          {/* ==================================================== */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 sm:p-7 space-y-5">
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">Aturan Cuti</h2>

            {leaveSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-medium">
                {leaveSuccess}
              </div>
            )}
            {leaveError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 font-medium">
                {leaveError}
              </div>
            )}

            <form onSubmit={handleSaveLeaveSettings} className="space-y-4">
              <div>
                <label className="text-xs text-slate-700 font-medium mb-1.5 block">
                  Jatah cuti tahunan per tahun (hari)
                </label>
                <input
                  type="number"
                  min="1"
                  max="365"
                  required
                  value={settings.annual_leave_quota}
                  onChange={(e) => setSettings({ ...settings, annual_leave_quota: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:ring-2 focus:ring-sky-500 focus:outline-none transition-all bg-white"
                />
              </div>

              <div>
                <label className="text-xs text-slate-700 font-medium mb-1.5 block">
                  Jatah cuti melahirkan (hari)
                </label>
                <input
                  type="number"
                  min="1"
                  max="365"
                  required
                  value={settings.cuti_melahirkan_quota}
                  onChange={(e) => setSettings({ ...settings, cuti_melahirkan_quota: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:ring-2 focus:ring-sky-500 focus:outline-none transition-all bg-white"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={savingLeave || loading}
                  className="px-6 py-2.5 bg-[#0284c7] hover:bg-[#0369a1] text-white font-semibold text-xs rounded-lg shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {savingLeave ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
            </>
          )}
        </div>
      </div>

      {/* ==================================================== */}
      {/* MODAL GANTI PASSWORD                                */}
      {/* ==================================================== */}
      {isPasswordModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6 text-left space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 tracking-tight">Ganti Password</h3>
              <button
                type="button"
                onClick={() => setIsPasswordModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {passwordSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-medium flex items-center gap-2">
                <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
                <span>{passwordSuccess}</span>
              </div>
            )}

            {passwordError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 font-medium flex items-center gap-2">
                <svg className="w-4 h-4 text-rose-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
                <span>{passwordError}</span>
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Password Saat Ini
                </label>
                <input
                  type="password"
                  required
                  value={passwordForm.current_password}
                  onChange={(e) =>
                    setPasswordForm({ ...passwordForm, current_password: e.target.value })
                  }
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  placeholder="Masukkan password lama"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Password Baru
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={passwordForm.password}
                  onChange={(e) =>
                    setPasswordForm({ ...passwordForm, password: e.target.value })
                  }
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  placeholder="Minimal 8 karakter"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Konfirmasi Password Baru
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={passwordForm.password_confirmation}
                  onChange={(e) =>
                    setPasswordForm({ ...passwordForm, password_confirmation: e.target.value })
                  }
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  placeholder="Ulangi password baru"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsPasswordModalOpen(false)}
                  className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-lg shadow-2xs transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="px-4 py-2 bg-[#0284c7] hover:bg-[#0369a1] text-white font-semibold text-xs rounded-lg shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {savingPassword ? 'Menyimpan...' : 'Simpan Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
};

export default SettingsPage;

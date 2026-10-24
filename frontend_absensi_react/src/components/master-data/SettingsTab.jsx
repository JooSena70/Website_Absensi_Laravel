import { useState, useEffect, useCallback } from 'react';
import adminApi from '../../api/admin';

export const SettingsTab = () => {
  const [settings, setSettings] = useState({ checkin_open_before_min: 60, max_accuracy_m: 100 });
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const showNotification = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 4000);
  };

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getSettings();
      if (res.data?.data) {
        setSettings(res.data.data);
      }
    } catch (err) {
      showNotification('error', err.response?.data?.message || 'Gagal memuat pengaturan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      await adminApi.updateSettings({
        checkin_open_before_min: Number(settings.checkin_open_before_min),
        max_accuracy_m: Number(settings.max_accuracy_m),
      });
      showNotification('success', 'Pengaturan validasi sistem berhasil disimpan.');
    } catch (err) {
      showNotification('error', err.response?.data?.message || 'Gagal menyimpan pengaturan.');
    }
  };

  return (
    <div className="master-panel">
      {feedback.message && (
        <div className={`alert-feedback ${feedback.type}`}>
          <span>{feedback.message}</span>
          <button type="button" className="btn-close-alert" onClick={() => setFeedback({ type: '', message: '' })}>
            &times;
          </button>
        </div>
      )}

      <div className="panel-header">
        <h3 className="panel-title">Pengaturan Validasi Sistem Presensi</h3>
      </div>

      <div className="settings-form-wrapper">
        {loading ? (
          <div className="loading-placeholder">Memuat pengaturan sistem...</div>
        ) : (
          <form onSubmit={handleSaveSettings}>
            <div className="form-group-field">
              <label className="field-label">Jendela Check-in Dibuka Sebelum Shift (Menit)</label>
              <div className="field-desc">
                Waktu presensi dibuka sebelum jam mulai shift karyawan. Standar PRD: 60 menit.
              </div>
              <input
                type="number"
                min="0"
                max="240"
                className="field-input"
                value={settings.checkin_open_before_min}
                onChange={(e) => setSettings({ ...settings, checkin_open_before_min: e.target.value })}
                required
              />
            </div>

            <div className="form-group-field">
              <label className="field-label">Batas Akurasi GPS Maksimal (Meter)</label>
              <div className="field-desc">
                Toleransi radius akurasi sensor perangkat. Jika nilai akurasi di atas batas ini, presensi ditolak demi mencegah manipulasi lokasi. Standar: 100 meter.
              </div>
              <input
                type="number"
                min="10"
                max="1000"
                className="field-input"
                value={settings.max_accuracy_m}
                onChange={(e) => setSettings({ ...settings, max_accuracy_m: e.target.value })}
                required
              />
            </div>

            <button type="submit" className="btn-primary-action">
              Simpan Pengaturan
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default SettingsTab;

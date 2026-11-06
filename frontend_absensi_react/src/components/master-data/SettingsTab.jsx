import { useState, useEffect, useCallback } from 'react';
import adminApi from '../../api/admin';

export const SettingsTab = () => {
  const [settings, setSettings] = useState({
    checkin_open_before_min: 60,
    max_accuracy_m: 100,
  });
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
      showNotification('success', 'Pengaturan validasi presensi berhasil disimpan.');
    } catch (err) {
      showNotification('error', err.response?.data?.message || 'Gagal menyimpan pengaturan.');
    }
  };

  return (
    <div className="settings-main-panel">
      {feedback.message && (
        <div className={`alert-feedback ${feedback.type}`}>
          <span>{feedback.message}</span>
          <button
            type="button"
            className="btn-close-alert"
            onClick={() => setFeedback({ type: '', message: '' })}
          >
            &times;
          </button>
        </div>
      )}

      {loading ? (
        <div className="table-empty-cell">Memuat pengaturan presensi...</div>
      ) : (
        <div className="settings-box-panel">
          {/* Header Banner Abu-Abu Sesuai setting_presensi_remake.png */}
          <div className="settings-panel-banner">
            <span className="settings-banner-title">
              Pengaturan Validasi Presensi
            </span>
          </div>

          {/* Form Isi Berwarna Biru Muda Lembut Sesuai setting_presensi_remake.png */}
          <form onSubmit={handleSaveSettings} className="settings-panel-body">
            {/* Field 1: Jendela check-in dibuka sebelum (menit) */}
            <div className="settings-field-group">
              <label
                htmlFor="checkin-open-before"
                className="settings-field-label"
              >
                Jendela check-in dibuka sebelum (menit)
              </label>
              <input
                id="checkin-open-before"
                type="number"
                min="0"
                max="240"
                className="settings-field-input"
                value={settings.checkin_open_before_min ?? ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    checkin_open_before_min: e.target.value,
                  })
                }
                title="Waktu presensi dibuka sebelum jam mulai shift karyawan (menit)"
                required
              />
            </div>

            {/* Field 2: Batas akurasi GPS Maksimal (meter) */}
            <div className="settings-field-group">
              <label htmlFor="max-accuracy-m" className="settings-field-label">
                Batas akurasi GPS Maksimal (meter)
              </label>
              <input
                id="max-accuracy-m"
                type="number"
                min="10"
                max="1000"
                className="settings-field-input"
                value={settings.max_accuracy_m ?? ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    max_accuracy_m: e.target.value,
                  })
                }
                title="Toleransi radius akurasi sensor perangkat (meter)"
                required
              />
            </div>

            {/* Tombol Simpan Pengaturan */}
            <button type="submit" className="btn-simpan-settings">
              Simpan Pengaturan
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

export default SettingsTab;

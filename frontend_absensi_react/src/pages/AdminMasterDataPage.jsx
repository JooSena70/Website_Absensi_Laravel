import { useState, useEffect, useCallback } from 'react';
import AppLayout from '../components/AppLayout';
import adminApi from '../api/admin';
import './AdminMasterDataPage.css';

export const AdminMasterDataPage = () => {
  // Tab aktif: 'divisions' | 'locations' | 'shifts' | 'holidays' | 'settings'
  const [activeTab, setActiveTab] = useState('divisions');

  // Notifikasi Feedback
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // State Data
  const [divisions, setDivisions] = useState([]);
  const [locations, setLocations] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [settings, setSettings] = useState({ checkin_open_before_min: 60, max_accuracy_m: 100 });
  const [loading, setLoading] = useState(false);

  // State Modal Form (Untuk Tambah / Ubah)
  const [modalType, setModalType] = useState(null); // 'division' | 'location' | 'shift' | 'holiday'
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({});

  const showNotification = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 5000);
  };

  // Muat data sesuai tab aktif
  const loadTabData = useCallback(async () => {
    setLoading(true);
    try {
      if (activeTab === 'divisions') {
        const res = await adminApi.getDivisions();
        setDivisions(res.data?.data || []);
      } else if (activeTab === 'locations') {
        const res = await adminApi.getLocations();
        setLocations(res.data?.data || []);
      } else if (activeTab === 'shifts') {
        const res = await adminApi.getShifts();
        setShifts(res.data?.data || []);
      } else if (activeTab === 'holidays') {
        const res = await adminApi.getHolidays();
        setHolidays(res.data?.data || []);
      } else if (activeTab === 'settings') {
        const res = await adminApi.getSettings();
        if (res.data?.data) setSettings(res.data.data);
      }
    } catch (err) {
      showNotification('error', err.response?.data?.message || 'Gagal memuat data master.');
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    loadTabData();
  }, [loadTabData]);

  // Handler Buka Modal
  const openModal = (type, item = null) => {
    setModalType(type);
    setEditingItem(item);

    if (type === 'division') {
      setFormData(item ? { code: item.code, name: item.name, is_active: item.is_active } : { code: '', name: '', is_active: true });
    } else if (type === 'location') {
      setFormData(item ? { name: item.name, latitude: item.latitude, longitude: item.longitude, radius_m: item.radius_m, is_active: item.is_active } : { name: '', latitude: '', longitude: '', radius_m: 100, is_active: true });
    } else if (type === 'shift') {
      setFormData(item ? { name: item.name, start_time: item.start_time?.slice(0, 5), end_time: item.end_time?.slice(0, 5), late_tolerance_min: item.late_tolerance_min, is_active: item.is_active } : { name: '', start_time: '08:00', end_time: '17:00', late_tolerance_min: 15, is_active: true });
    } else if (type === 'holiday') {
      setFormData(item ? { date: item.date, description: item.description } : { date: '', description: '' });
    }
  };

  const closeModal = () => {
    setModalType(null);
    setEditingItem(null);
    setFormData({});
  };

  // Handler Submit Form Modal
  const handleModalSubmit = async (e) => {
    e.preventDefault();
    try {
      if (modalType === 'division') {
        if (editingItem) {
          await adminApi.updateDivision(editingItem.id, formData);
          showNotification('success', 'Divisi berhasil diperbarui.');
        } else {
          await adminApi.createDivision(formData);
          showNotification('success', 'Divisi baru berhasil ditambahkan.');
        }
      } else if (modalType === 'location') {
        if (editingItem) {
          await adminApi.updateLocation(editingItem.id, formData);
          showNotification('success', 'Lokasi kantor berhasil diperbarui.');
        } else {
          await adminApi.createLocation(formData);
          showNotification('success', 'Lokasi kantor baru berhasil ditambahkan.');
        }
      } else if (modalType === 'shift') {
        if (editingItem) {
          await adminApi.updateShift(editingItem.id, formData);
          showNotification('success', 'Shift kerja berhasil diperbarui.');
        } else {
          await adminApi.createShift(formData);
          showNotification('success', 'Shift kerja baru berhasil ditambahkan.');
        }
      } else if (modalType === 'holiday') {
        if (editingItem) {
          await adminApi.updateHoliday(editingItem.id, formData);
          showNotification('success', 'Hari libur berhasil diperbarui.');
        } else {
          await adminApi.createHoliday(formData);
          showNotification('success', 'Hari libur baru berhasil ditambahkan.');
        }
      }
      closeModal();
      loadTabData();
    } catch (err) {
      showNotification('error', err.response?.data?.message || 'Gagal menyimpan perubahan.');
    }
  };

  // Handler Hapus Data
  const handleDelete = async (type, id, label) => {
    if (!window.confirm(`Yakin ingin menghapus ${label}?`)) return;

    try {
      if (type === 'division') await adminApi.deleteDivision(id);
      if (type === 'location') await adminApi.deleteLocation(id);
      if (type === 'shift') await adminApi.deleteShift(id);
      if (type === 'holiday') await adminApi.deleteHoliday(id);

      showNotification('success', `${label} berhasil dihapus.`);
      loadTabData();
    } catch (err) {
      showNotification('error', err.response?.data?.message || `Gagal menghapus ${label}.`);
    }
  };

  // Handler Simpan Pengaturan Sistem
  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      await adminApi.updateSettings({
        checkin_open_before_min: Number(settings.checkin_open_before_min),
        max_accuracy_m: Number(settings.max_accuracy_m),
      });
      showNotification('success', 'Pengaturan sistem berhasil disimpan.');
    } catch (err) {
      showNotification('error', err.response?.data?.message || 'Gagal menyimpan pengaturan.');
    }
  };

  return (
    <AppLayout title="Master Data (Administrator)">
      <div className="admin-master-container">
        {/* Navigasi Tab */}
        <div className="master-tabs">
          <button
            type="button"
            className={`master-tab-btn ${activeTab === 'divisions' ? 'active' : ''}`}
            onClick={() => setActiveTab('divisions')}
          >
            🏢 Divisi
          </button>
          <button
            type="button"
            className={`master-tab-btn ${activeTab === 'locations' ? 'active' : ''}`}
            onClick={() => setActiveTab('locations')}
          >
            📍 Lokasi Kantor
          </button>
          <button
            type="button"
            className={`master-tab-btn ${activeTab === 'shifts' ? 'active' : ''}`}
            onClick={() => setActiveTab('shifts')}
          >
            ⏰ Shift Kerja
          </button>
          <button
            type="button"
            className={`master-tab-btn ${activeTab === 'holidays' ? 'active' : ''}`}
            onClick={() => setActiveTab('holidays')}
          >
            📅 Hari Libur
          </button>
          <button
            type="button"
            className={`master-tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            ⚙️ Pengaturan Sistem
          </button>
        </div>

        {/* Notifikasi Alert */}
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

        {/* ================= TAB 1: DIVISI ================= */}
        {activeTab === 'divisions' && (
          <div className="master-panel">
            <div className="panel-header">
              <h3 className="panel-title">Daftar Divisi Perusahaan</h3>
              <button
                type="button"
                className="btn-primary-action"
                onClick={() => openModal('division')}
              >
                + Tambah Divisi
              </button>
            </div>

            <div className="table-responsive">
              {loading ? (
                <div className="loading-placeholder">Memuat data divisi...</div>
              ) : (
                <table className="master-table">
                  <thead>
                    <tr>
                      <th>Kode (2 Digit)</th>
                      <th>Nama Divisi</th>
                      <th>Jumlah Karyawan</th>
                      <th>Status</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {divisions.length === 0 ? (
                      <tr><td colSpan="5" style={{ textAlign: 'center' }}>Belum ada data divisi.</td></tr>
                    ) : (
                      divisions.map((d) => (
                        <tr key={d.id}>
                          <td><strong>{d.code}</strong></td>
                          <td>{d.name}</td>
                          <td>{d.users_count ?? 0} orang</td>
                          <td>
                            <span className={d.is_active ? 'badge-active' : 'badge-inactive'}>
                              {d.is_active ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </td>
                          <td>
                            <div className="table-actions">
                              <button
                                type="button"
                                className="btn-table-edit"
                                onClick={() => openModal('division', d)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn-table-delete"
                                onClick={() => handleDelete('division', d.id, `Divisi ${d.name}`)}
                              >
                                Hapus
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 2: LOKASI KANTOR ================= */}
        {activeTab === 'locations' && (
          <div className="master-panel">
            <div className="panel-header">
              <h3 className="panel-title">Daftar Lokasi Kantor & Radius GPS</h3>
              <button
                type="button"
                className="btn-primary-action"
                onClick={() => openModal('location')}
              >
                + Tambah Lokasi
              </button>
            </div>

            <div className="table-responsive">
              {loading ? (
                <div className="loading-placeholder">Memuat data lokasi...</div>
              ) : (
                <table className="master-table">
                  <thead>
                    <tr>
                      <th>Nama Kantor</th>
                      <th>Koordinat (Lat, Lng)</th>
                      <th>Radius Valid</th>
                      <th>Status</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {locations.length === 0 ? (
                      <tr><td colSpan="5" style={{ textAlign: 'center' }}>Belum ada data lokasi kantor.</td></tr>
                    ) : (
                      locations.map((loc) => (
                        <tr key={loc.id}>
                          <td><strong>{loc.name}</strong></td>
                          <td>
                            {loc.latitude}, {loc.longitude}
                          </td>
                          <td>{loc.radius_m} meter</td>
                          <td>
                            <span className={loc.is_active ? 'badge-active' : 'badge-inactive'}>
                              {loc.is_active ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </td>
                          <td>
                            <div className="table-actions">
                              <button
                                type="button"
                                className="btn-table-edit"
                                onClick={() => openModal('location', loc)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn-table-delete"
                                onClick={() => handleDelete('location', loc.id, `Lokasi ${loc.name}`)}
                              >
                                Hapus
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 3: SHIFT KERJA ================= */}
        {activeTab === 'shifts' && (
          <div className="master-panel">
            <div className="panel-header">
              <h3 className="panel-title">Daftar Shift Kerja Karyawan</h3>
              <button
                type="button"
                className="btn-primary-action"
                onClick={() => openModal('shift')}
              >
                + Tambah Shift
              </button>
            </div>

            <div className="table-responsive">
              {loading ? (
                <div className="loading-placeholder">Memuat data shift...</div>
              ) : (
                <table className="master-table">
                  <thead>
                    <tr>
                      <th>Nama Shift</th>
                      <th>Jam Mulai</th>
                      <th>Jam Selesai</th>
                      <th>Toleransi Telat</th>
                      <th>Status</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shifts.length === 0 ? (
                      <tr><td colSpan="6" style={{ textAlign: 'center' }}>Belum ada data shift.</td></tr>
                    ) : (
                      shifts.map((s) => {
                        const isOvernight = s.end_time <= s.start_time;
                        return (
                          <tr key={s.id}>
                            <td>
                              <strong>{s.name}</strong>
                              {isOvernight && <span className="badge-night-shift">Lewat Tengah Malam</span>}
                            </td>
                            <td>{s.start_time?.slice(0, 5)} WIB</td>
                            <td>{s.end_time?.slice(0, 5)} WIB</td>
                            <td>{s.late_tolerance_min} menit</td>
                            <td>
                              <span className={s.is_active ? 'badge-active' : 'badge-inactive'}>
                                {s.is_active ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </td>
                            <td>
                              <div className="table-actions">
                                <button
                                  type="button"
                                  className="btn-table-edit"
                                  onClick={() => openModal('shift', s)}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="btn-table-delete"
                                  onClick={() => handleDelete('shift', s.id, `Shift ${s.name}`)}
                                >
                                  Hapus
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 4: HARI LIBUR ================= */}
        {activeTab === 'holidays' && (
          <div className="master-panel">
            <div className="panel-header">
              <h3 className="panel-title">Daftar Hari Libur</h3>
              <button
                type="button"
                className="btn-primary-action"
                onClick={() => openModal('holiday')}
              >
                + Tambah Hari Libur
              </button>
            </div>

            <div className="table-responsive">
              {loading ? (
                <div className="loading-placeholder">Memuat data hari libur...</div>
              ) : (
                <table className="master-table">
                  <thead>
                    <tr>
                      <th>Tanggal</th>
                      <th>Keterangan Libur</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {holidays.length === 0 ? (
                      <tr><td colSpan="3" style={{ textAlign: 'center' }}>Belum ada data hari libur.</td></tr>
                    ) : (
                      holidays.map((h) => (
                        <tr key={h.id}>
                          <td><strong>{h.date}</strong></td>
                          <td>{h.description}</td>
                          <td>
                            <div className="table-actions">
                              <button
                                type="button"
                                className="btn-table-edit"
                                onClick={() => openModal('holiday', h)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn-table-delete"
                                onClick={() => handleDelete('holiday', h.id, `Hari Libur ${h.description}`)}
                              >
                                Hapus
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 5: PENGATURAN SISTEM ================= */}
        {activeTab === 'settings' && (
          <div className="master-panel">
            <div className="panel-header">
              <h3 className="panel-title">Pengaturan Validasi Sistem Presensi</h3>
            </div>

            <div className="settings-form-wrapper">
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
            </div>
          </div>
        )}

        {/* ================= MODAL FORM UNIVERSAL ================= */}
        {modalType && (
          <div className="modal-backdrop" onClick={closeModal}>
            <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header-bar">
                <h4 className="modal-header-title">
                  {editingItem ? 'Edit' : 'Tambah'} {
                    modalType === 'division' ? 'Divisi' :
                    modalType === 'location' ? 'Lokasi Kantor' :
                    modalType === 'shift' ? 'Shift Kerja' : 'Hari Libur'
                  }
                </h4>
                <button type="button" className="modal-close-icon" onClick={closeModal}>
                  &times;
                </button>
              </div>

              <form onSubmit={handleModalSubmit}>
                <div className="modal-content-body">
                  {/* Form Divisi */}
                  {modalType === 'division' && (
                    <>
                      <div className="form-group-field">
                        <label className="field-label">Kode Divisi (Tepat 2 Karakter)</label>
                        <input
                          type="text"
                          maxLength="2"
                          className="field-input"
                          value={formData.code || ''}
                          onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                          placeholder="Contoh: 01, 15, IT"
                          required
                          disabled={Boolean(editingItem)}
                        />
                      </div>
                      <div className="form-group-field">
                        <label className="field-label">Nama Divisi</label>
                        <input
                          type="text"
                          className="field-input"
                          value={formData.name || ''}
                          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                          placeholder="Contoh: Manajemen, Teknologi Informasi"
                          required
                        />
                      </div>
                      <div className="form-group-field">
                        <label className="field-checkbox-label">
                          <input
                            type="checkbox"
                            checked={formData.is_active ?? true}
                            onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                          />
                          Status Divisi Aktif
                        </label>
                      </div>
                    </>
                  )}

                  {/* Form Lokasi */}
                  {modalType === 'location' && (
                    <>
                      <div className="form-group-field">
                        <label className="field-label">Nama Lokasi Kantor</label>
                        <input
                          type="text"
                          className="field-input"
                          value={formData.name || ''}
                          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                          placeholder="Contoh: Kantor Pusat, Gudang Barat"
                          required
                        />
                      </div>
                      <div className="form-group-field">
                        <label className="field-label">Latitude</label>
                        <input
                          type="number"
                          step="any"
                          className="field-input"
                          value={formData.latitude || ''}
                          onChange={(e) => setFormData({ ...formData, latitude: e.target.value })}
                          placeholder="Contoh: -6.9444025"
                          required
                        />
                      </div>
                      <div className="form-group-field">
                        <label className="field-label">Longitude</label>
                        <input
                          type="number"
                          step="any"
                          className="field-input"
                          value={formData.longitude || ''}
                          onChange={(e) => setFormData({ ...formData, longitude: e.target.value })}
                          placeholder="Contoh: 107.6633059"
                          required
                        />
                      </div>
                      <div className="form-group-field">
                        <label className="field-label">Radius Absensi Valid (Meter)</label>
                        <input
                          type="number"
                          min="10"
                          max="5000"
                          className="field-input"
                          value={formData.radius_m || ''}
                          onChange={(e) => setFormData({ ...formData, radius_m: Number(e.target.value) })}
                          required
                        />
                      </div>
                      <div className="form-group-field">
                        <label className="field-checkbox-label">
                          <input
                            type="checkbox"
                            checked={formData.is_active ?? true}
                            onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                          />
                          Lokasi Aktif
                        </label>
                      </div>
                    </>
                  )}

                  {/* Form Shift */}
                  {modalType === 'shift' && (
                    <>
                      <div className="form-group-field">
                        <label className="field-label">Nama Shift</label>
                        <input
                          type="text"
                          className="field-input"
                          value={formData.name || ''}
                          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                          placeholder="Contoh: Shift Pagi, Shift Malam"
                          required
                        />
                      </div>
                      <div className="form-group-field">
                        <label className="field-label">Jam Mulai (Format 24 Jam)</label>
                        <input
                          type="time"
                          className="field-input"
                          value={formData.start_time || ''}
                          onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                          required
                        />
                      </div>
                      <div className="form-group-field">
                        <label className="field-label">Jam Selesai (Format 24 Jam)</label>
                        <input
                          type="time"
                          className="field-input"
                          value={formData.end_time || ''}
                          onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                          required
                        />
                      </div>
                      <div className="form-group-field">
                        <label className="field-label">Toleransi Telat (Menit)</label>
                        <input
                          type="number"
                          min="0"
                          max="120"
                          className="field-input"
                          value={formData.late_tolerance_min ?? ''}
                          onChange={(e) => setFormData({ ...formData, late_tolerance_min: Number(e.target.value) })}
                          required
                        />
                      </div>
                      <div className="form-group-field">
                        <label className="field-checkbox-label">
                          <input
                            type="checkbox"
                            checked={formData.is_active ?? true}
                            onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                          />
                          Shift Aktif
                        </label>
                      </div>
                    </>
                  )}

                  {/* Form Hari Libur */}
                  {modalType === 'holiday' && (
                    <>
                      <div className="form-group-field">
                        <label className="field-label">Tanggal Libur</label>
                        <input
                          type="date"
                          className="field-input"
                          value={formData.date || ''}
                          onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                          required
                          disabled={Boolean(editingItem)}
                        />
                      </div>
                      <div className="form-group-field">
                        <label className="field-label">Keterangan Hari Libur</label>
                        <input
                          type="text"
                          className="field-input"
                          value={formData.description || ''}
                          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                          placeholder="Contoh: Hari Kemerdekaan RI"
                          required
                        />
                      </div>
                    </>
                  )}
                </div>

                <div className="modal-footer-bar">
                  <button type="button" className="btn-secondary-cancel" onClick={closeModal}>
                    Batal
                  </button>
                  <button type="submit" className="btn-primary-action">
                    Simpan
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
};

export default AdminMasterDataPage;

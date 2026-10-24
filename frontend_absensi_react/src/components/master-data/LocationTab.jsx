import { useState, useEffect, useCallback } from 'react';
import adminApi from '../../api/admin';

export const LocationTab = () => {
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // State Modal Form
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({ name: '', latitude: '', longitude: '', radius_m: 100, is_active: true });

  const showNotification = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 4000);
  };

  const loadLocations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getLocations();
      setLocations(res.data?.data || []);
    } catch (err) {
      showNotification('error', err.response?.data?.message || 'Gagal memuat data lokasi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLocations();
  }, [loadLocations]);

  const openModal = (item = null) => {
    setEditingItem(item);
    setFormData(item ? { name: item.name, latitude: item.latitude, longitude: item.longitude, radius_m: item.radius_m, is_active: item.is_active } : { name: '', latitude: '', longitude: '', radius_m: 100, is_active: true });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingItem(null);
    setFormData({ name: '', latitude: '', longitude: '', radius_m: 100, is_active: true });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingItem) {
        await adminApi.updateLocation(editingItem.id, formData);
        showNotification('success', 'Lokasi kantor berhasil diperbarui.');
      } else {
        await adminApi.createLocation(formData);
        showNotification('success', 'Lokasi kantor baru berhasil ditambahkan.');
      }
      closeModal();
      loadLocations();
    } catch (err) {
      showNotification('error', err.response?.data?.message || 'Gagal menyimpan lokasi.');
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Yakin ingin menghapus Lokasi ${name}?`)) return;
    try {
      await adminApi.deleteLocation(id);
      showNotification('success', `Lokasi ${name} berhasil dihapus.`);
      loadLocations();
    } catch (err) {
      showNotification('error', err.response?.data?.message || 'Gagal menghapus lokasi.');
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
        <h3 className="panel-title">Daftar Lokasi Kantor & Radius GPS</h3>
        <button type="button" className="btn-primary-action" onClick={() => openModal()}>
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
                <tr>
                  <td colSpan="5" className="table-empty-cell">Belum ada data lokasi kantor.</td>
                </tr>
              ) : (
                locations.map((loc) => (
                  <tr key={loc.id}>
                    <td><strong>{loc.name}</strong></td>
                    <td>{loc.latitude}, {loc.longitude}</td>
                    <td>{loc.radius_m} meter</td>
                    <td>
                      <span className={loc.is_active ? 'badge-active' : 'badge-inactive'}>
                        {loc.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td>
                      <div className="table-actions">
                        <button type="button" className="btn-table-edit" onClick={() => openModal(loc)}>
                          Edit
                        </button>
                        <button type="button" className="btn-table-delete" onClick={() => handleDelete(loc.id, loc.name)}>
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

      {/* Modal Form Lokasi */}
      {isModalOpen && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-bar">
              <h4 className="modal-header-title">{editingItem ? 'Edit Lokasi Kantor' : 'Tambah Lokasi Baru'}</h4>
              <button type="button" className="modal-close-icon" onClick={closeModal}>&times;</button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="modal-content-body">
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
                    Status Lokasi Aktif
                  </label>
                </div>
              </div>

              <div className="modal-footer-bar">
                <button type="button" className="btn-secondary-cancel" onClick={closeModal}>Batal</button>
                <button type="submit" className="btn-primary-action">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default LocationTab;

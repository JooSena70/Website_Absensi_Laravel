import { useState, useEffect, useCallback } from 'react';
import adminApi from '../../api/admin';

export const ShiftTab = () => {
  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // State Modal Form
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({ name: '', start_time: '08:00', end_time: '17:00', late_tolerance_min: 15, is_active: true });

  const showNotification = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 4000);
  };

  const loadShifts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getShifts();
      setShifts(res.data?.data || []);
    } catch (err) {
      showNotification('error', err.response?.data?.message || 'Gagal memuat data shift.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadShifts();
  }, [loadShifts]);

  const openModal = (item = null) => {
    setEditingItem(item);
    setFormData(item ? { name: item.name, start_time: item.start_time?.slice(0, 5), end_time: item.end_time?.slice(0, 5), late_tolerance_min: item.late_tolerance_min, is_active: item.is_active } : { name: '', start_time: '08:00', end_time: '17:00', late_tolerance_min: 15, is_active: true });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingItem(null);
    setFormData({ name: '', start_time: '08:00', end_time: '17:00', late_tolerance_min: 15, is_active: true });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingItem) {
        await adminApi.updateShift(editingItem.id, formData);
        showNotification('success', 'Shift kerja berhasil diperbarui.');
      } else {
        await adminApi.createShift(formData);
        showNotification('success', 'Shift kerja baru berhasil ditambahkan.');
      }
      closeModal();
      loadShifts();
    } catch (err) {
      showNotification('error', err.response?.data?.message || 'Gagal menyimpan shift.');
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Yakin ingin menghapus Shift ${name}?`)) return;
    try {
      await adminApi.deleteShift(id);
      showNotification('success', `Shift ${name} berhasil dihapus.`);
      loadShifts();
    } catch (err) {
      showNotification('error', err.response?.data?.message || 'Gagal menghapus shift.');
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
        <h3 className="panel-title">Daftar Shift Kerja Karyawan</h3>
        <button type="button" className="btn-primary-action" onClick={() => openModal()}>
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
                <tr>
                  <td colSpan="6" className="table-empty-cell">Belum ada data shift.</td>
                </tr>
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
                          <button type="button" className="btn-table-edit" onClick={() => openModal(s)}>
                            Edit
                          </button>
                          <button type="button" className="btn-table-delete" onClick={() => handleDelete(s.id, s.name)}>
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

      {/* Modal Form Shift */}
      {isModalOpen && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-bar">
              <h4 className="modal-header-title">{editingItem ? 'Edit Shift Kerja' : 'Tambah Shift Baru'}</h4>
              <button type="button" className="modal-close-icon" onClick={closeModal}>&times;</button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="modal-content-body">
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
                    Status Shift Aktif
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

export default ShiftTab;

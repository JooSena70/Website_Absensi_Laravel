import { useState, useEffect, useCallback } from 'react';
import adminApi from '../../api/admin';

export const HolidayTab = () => {
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // State Modal Form
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({ date: '', description: '' });

  const showNotification = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 4000);
  };

  const loadHolidays = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getHolidays();
      setHolidays(res.data?.data || []);
    } catch (err) {
      showNotification('error', err.response?.data?.message || 'Gagal memuat data hari libur.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHolidays();
  }, [loadHolidays]);

  const openModal = (item = null) => {
    setEditingItem(item);
    setFormData(item ? { date: item.date, description: item.description } : { date: '', description: '' });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingItem(null);
    setFormData({ date: '', description: '' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingItem) {
        await adminApi.updateHoliday(editingItem.id, formData);
        showNotification('success', 'Hari libur berhasil diperbarui.');
      } else {
        await adminApi.createHoliday(formData);
        showNotification('success', 'Hari libur baru berhasil ditambahkan.');
      }
      closeModal();
      loadHolidays();
    } catch (err) {
      showNotification('error', err.response?.data?.message || 'Gagal menyimpan hari libur.');
    }
  };

  const handleDelete = async (id, description) => {
    if (!window.confirm(`Yakin ingin menghapus Hari Libur "${description}"?`)) return;
    try {
      await adminApi.deleteHoliday(id);
      showNotification('success', `Hari libur "${description}" berhasil dihapus.`);
      loadHolidays();
    } catch (err) {
      showNotification('error', err.response?.data?.message || 'Gagal menghapus hari libur.');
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
        <h3 className="panel-title">Daftar Hari Libur Nasional & Perusahaan</h3>
        <button type="button" className="btn-primary-action" onClick={() => openModal()}>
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
                <tr>
                  <td colSpan="3" className="table-empty-cell">Belum ada data hari libur.</td>
                </tr>
              ) : (
                holidays.map((h) => (
                  <tr key={h.id}>
                    <td><strong>{h.date}</strong></td>
                    <td>{h.description}</td>
                    <td>
                      <div className="table-actions">
                        <button type="button" className="btn-table-edit" onClick={() => openModal(h)}>
                          Edit
                        </button>
                        <button type="button" className="btn-table-delete" onClick={() => handleDelete(h.id, h.description)}>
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

      {/* Modal Form Hari Libur */}
      {isModalOpen && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-bar">
              <h4 className="modal-header-title">{editingItem ? 'Edit Hari Libur' : 'Tambah Hari Libur'}</h4>
              <button type="button" className="modal-close-icon" onClick={closeModal}>&times;</button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="modal-content-body">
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
                    placeholder="Contoh: Hari Kemerdekaan RI, Cuti Bersama Idul Fitri"
                    required
                  />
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

export default HolidayTab;

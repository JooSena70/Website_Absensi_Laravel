import { useState, useEffect, useCallback } from 'react';
import adminApi from '../../api/admin';

export const DivisionTab = () => {
  const [divisions, setDivisions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // State Modal Form
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({ code: '', name: '', is_active: true });

  const showNotification = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 4000);
  };

  const loadDivisions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getDivisions();
      setDivisions(res.data?.data || []);
    } catch (err) {
      showNotification('error', err.response?.data?.message || 'Gagal memuat data divisi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDivisions();
  }, [loadDivisions]);

  const openModal = (item = null) => {
    setEditingItem(item);
    setFormData(item ? { code: item.code, name: item.name, is_active: item.is_active } : { code: '', name: '', is_active: true });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingItem(null);
    setFormData({ code: '', name: '', is_active: true });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingItem) {
        await adminApi.updateDivision(editingItem.id, formData);
        showNotification('success', 'Divisi berhasil diperbarui.');
      } else {
        await adminApi.createDivision(formData);
        showNotification('success', 'Divisi baru berhasil ditambahkan.');
      }
      closeModal();
      loadDivisions();
    } catch (err) {
      showNotification('error', err.response?.data?.message || 'Gagal menyimpan divisi.');
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Yakin ingin menghapus Divisi ${name}?`)) return;
    try {
      await adminApi.deleteDivision(id);
      showNotification('success', `Divisi ${name} berhasil dihapus.`);
      loadDivisions();
    } catch (err) {
      showNotification('error', err.response?.data?.message || 'Gagal menghapus divisi.');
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
        <h3 className="panel-title">Daftar Divisi Perusahaan</h3>
        <button type="button" className="btn-primary-action" onClick={() => openModal()}>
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
                <tr>
                  <td colSpan="5" className="table-empty-cell">Belum ada data divisi.</td>
                </tr>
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
                        <button type="button" className="btn-table-edit" onClick={() => openModal(d)}>
                          Edit
                        </button>
                        <button type="button" className="btn-table-delete" onClick={() => handleDelete(d.id, d.name)}>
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

      {/* Modal Form Divisi */}
      {isModalOpen && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-bar">
              <h4 className="modal-header-title">{editingItem ? 'Edit Divisi' : 'Tambah Divisi Baru'}</h4>
              <button type="button" className="modal-close-icon" onClick={closeModal}>&times;</button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="modal-content-body">
                <div className="form-group-field">
                  <label className="field-label">Kode Divisi (Tepat 2 Karakter)</label>
                  <input
                    type="text"
                    maxLength="2"
                    className="field-input"
                    value={formData.code || ''}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    placeholder="Contoh: 01, IT"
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

export default DivisionTab;

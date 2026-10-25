import { useState, useEffect, useCallback, useMemo } from 'react';
import adminApi from '../../api/admin';
import {
  IconCircleBlue,
  IconCircleRedDown,
  IconClose,
  IconChevronDoubleLeft,
  IconChevronLeft,
  IconChevronRight,
  IconChevronDoubleRight,
} from '../Icons';

const ITEMS_PER_PAGE = 10;

export const DivisionTab = () => {
  const [divisions, setDivisions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // State Accordion & Pagination
  const [expandedRowId, setExpandedRowId] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);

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

  const toggleRowAccordion = (id) => {
    setExpandedRowId((prev) => (prev === id ? null : id));
  };

  const openModal = (item = null) => {
    setEditingItem(item);
    setFormData(
      item
        ? { code: item.code, name: item.name, is_active: item.is_active }
        : { code: '', name: '', is_active: true }
    );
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

  // Pagination kalkulasi 10 baris per halaman
  const totalPages = Math.ceil(divisions.length / ITEMS_PER_PAGE) || 1;

  const displayedDivisions = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return divisions.slice(start, start + ITEMS_PER_PAGE);
  }, [divisions, currentPage]);

  const pageNumbers = useMemo(() => {
    const pages = [];
    for (let i = 1; i <= totalPages; i++) {
      pages.push(i);
    }
    return pages;
  }, [totalPages]);

  return (
    <div className="divisi-main-panel">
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

      {/* Banner Abu-Abu Sesuai master_data_divisi_remake.png */}
      <div className="divisi-panel-banner">
        <span className="divisi-banner-title">Daftar Divisi</span>
        <button
          type="button"
          className="btn-tambah-divisi-pill"
          onClick={() => openModal()}
        >
          Tambah Divisi
        </button>
      </div>

      {/* Tabel 4 Kolom: Kode, Divisi, Karyawan, Status */}
      <div className="divisi-table-wrapper">
        <table className="remake-divisi-table">
          <thead>
            <tr>
              <th className="th-divisi-kode">Kode</th>
              <th className="th-divisi-nama">Divisi</th>
              <th className="th-divisi-karyawan">Karyawan</th>
              <th className="th-divisi-status">Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={4} className="table-empty-cell">
                  Memuat data divisi...
                </td>
              </tr>
            ) : displayedDivisions.length === 0 ? (
              <tr>
                <td colSpan={4} className="table-empty-cell">
                  Belum ada data divisi.
                </td>
              </tr>
            ) : (
              displayedDivisions.map((d) => {
                const isExpanded = expandedRowId === d.id;

                return (
                  <tr key={d.id} className="divisi-row-group">
                    <td colSpan={4} className="divisi-row-td">
                      <div
                        className={`divisi-main-row ${isExpanded ? 'row-expanded' : ''}`}
                        onClick={() => toggleRowAccordion(d.id)}
                      >
                        {/* Kolom 1: Kode dengan Indikator Circle */}
                        <div className="cell-divisi-kode">
                          <button
                            type="button"
                            className="btn-row-toggle"
                            aria-label="Toggle aksi divisi"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleRowAccordion(d.id);
                            }}
                          >
                            {isExpanded ? (
                              <IconCircleRedDown size={16} />
                            ) : (
                              <IconCircleBlue size={16} />
                            )}
                          </button>
                          <span className="divisi-kode-text">{d.code}</span>
                        </div>

                        {/* Kolom 2: Divisi */}
                        <div className="cell-divisi-nama">
                          <span className="divisi-nama-text">{d.name}</span>
                        </div>

                        {/* Kolom 3: Karyawan */}
                        <div className="cell-divisi-karyawan">
                          <span className="divisi-karyawan-text">
                            {d.users_count ?? 0} orang
                          </span>
                        </div>

                        {/* Kolom 4: Status (Hijau Aktif / Merah Nonaktif) */}
                        <div className="cell-divisi-status">
                          <span
                            className={`badge-status-pill ${
                              d.is_active ? 'status-aktif' : 'status-nonaktif'
                            }`}
                          >
                            {d.is_active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </div>
                      </div>

                      {/* Accordion Aksi saat Baris di-klik */}
                      {isExpanded && (
                        <div className="divisi-accordion-panel">
                          <div className="divisi-accordion-actions">
                            <span className="divisi-accordion-label">Aksi</span>
                            <div className="divisi-accordion-buttons">
                              <button
                                type="button"
                                className="btn-divisi-action-edit"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openModal(d);
                                }}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn-divisi-action-delete"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDelete(d.id, d.name);
                                }}
                              >
                                Hapus
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Paginasi 10 Baris per Halaman */}
      {divisions.length > 0 && (
        <div className="pagination-pill-container">
          <button
            type="button"
            className="btn-pagination-nav"
            disabled={currentPage === 1}
            onClick={() => setCurrentPage(1)}
            aria-label="Halaman pertama"
          >
            <IconChevronDoubleLeft size={13} />
          </button>

          <button
            type="button"
            className="btn-pagination-nav"
            disabled={currentPage === 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            aria-label="Halaman sebelumnya"
          >
            <IconChevronLeft size={13} />
          </button>

          <div className="pagination-numbers-list">
            {pageNumbers.map((num) => (
              <button
                key={num}
                type="button"
                className={`btn-pagination-page ${
                  currentPage === num ? 'active' : ''
                }`}
                onClick={() => setCurrentPage(num)}
              >
                {num}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn-pagination-nav"
            disabled={currentPage === totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            aria-label="Halaman berikutnya"
          >
            <IconChevronRight size={13} />
          </button>

          <button
            type="button"
            className="btn-pagination-nav"
            disabled={currentPage === totalPages}
            onClick={() => setCurrentPage(totalPages)}
            aria-label="Halaman terakhir"
          >
            <IconChevronDoubleRight size={13} />
          </button>
        </div>
      )}

      {/* Modal Popup Form Divisi Sesuai create_edit_divisi_remake.png */}
      {isModalOpen && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div
            className="modal-dialog-divisi"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-divisi-header">
              <h4 className="modal-divisi-title">
                {editingItem ? 'Edit Divisi' : 'Tambah Divisi Baru'}
              </h4>
              <button
                type="button"
                className="btn-modal-close"
                onClick={closeModal}
                aria-label="Tutup form"
              >
                <IconClose size={16} color="#ffffff" />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="modal-divisi-body">
                <div className="form-group-field">
                  <label className="field-label-divisi">
                    Kode Divisi (2 Karakter)
                  </label>
                  <input
                    type="text"
                    maxLength="2"
                    className="field-input-rounded"
                    value={formData.code || ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        code: e.target.value.toUpperCase(),
                      })
                    }
                    placeholder="Contoh: 01, IT"
                    required
                    disabled={Boolean(editingItem)}
                  />
                </div>

                <div className="form-group-field">
                  <label className="field-label-divisi">Nama Divisi</label>
                  <input
                    type="text"
                    className="field-input-rounded"
                    value={formData.name || ''}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    placeholder="Contoh: Manajemen"
                    required
                  />
                </div>

                <div className="form-group-field">
                  <label className="field-checkbox-row">
                    <input
                      type="checkbox"
                      className="custom-divisi-checkbox"
                      checked={formData.is_active ?? true}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          is_active: e.target.checked,
                        })
                      }
                    />
                    <span className="checkbox-label-text">Status Aktif</span>
                  </label>
                </div>
              </div>

              <div className="modal-divisi-footer">
                <button
                  type="button"
                  className="btn-modal-batal"
                  onClick={closeModal}
                >
                  Batal
                </button>
                <button type="submit" className="btn-modal-simpan">
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DivisionTab;

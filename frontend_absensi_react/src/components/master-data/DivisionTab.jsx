import { useState, useEffect, useCallback, useMemo } from 'react';
import adminApi from '../../api/admin';
import {
  IconDotBlue,
  IconDotRedDown,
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

      {/* Header Panel: Judul "Daftar Divisi" di Kiri, Tombol "Tambah Divisi" Biru di Kanan */}
      <div className="divisi-card-header">
        <h2 className="divisi-card-title">Daftar Divisi</h2>
        <button
          type="button"
          className="btn-tambah-divisi-modern"
          onClick={() => openModal()}
        >
          Tambah Divisi
        </button>
      </div>

      {/* Kontainer Tabel dengan Dukungan Scroll Horizontal di Smartphone */}
      <div className="divisi-table-scroll-wrapper">
        <div className="divisi-table-scroll-content">
          {/* Header Kolom Tabel Berbentuk Baris Abu-Abu Membulat */}
          <div className="divisi-table-header-pill">
            <div className="col-divisi-kode">Kode</div>
            <div className="col-divisi-nama">Divisi</div>
            <div className="col-divisi-karyawan">Karyawan</div>
            <div className="col-divisi-status">Status</div>
          </div>

          {/* Daftar Baris Divisi */}
          <div className="divisi-table-rows-container">
            {loading ? (
              <div className="divisi-empty-box">Memuat data divisi...</div>
            ) : displayedDivisions.length === 0 ? (
              <div className="divisi-empty-box">Belum ada data divisi.</div>
            ) : (
              displayedDivisions.map((d) => {
                const isExpanded = expandedRowId === d.id;

                return (
                  <div
                    key={d.id}
                    className={`divisi-row-item-wrapper ${
                      isExpanded ? 'is-expanded-card' : ''
                    }`}
                  >
                    {/* Baris Utama Divisi */}
                    <div
                      className="divisi-row-main-line"
                      onClick={() => toggleRowAccordion(d.id)}
                    >
                      {/* Kolom 1: Kode dengan Dot Indikator Dropdown */}
                      <div className="cell-divisi-kode">
                        <button
                          type="button"
                          className="btn-divisi-dot-toggle"
                          aria-label="Toggle aksi divisi"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleRowAccordion(d.id);
                          }}
                        >
                          {isExpanded ? (
                            <IconDotRedDown size={18} />
                          ) : (
                            <IconDotBlue size={18} />
                          )}
                        </button>
                        <strong className="divisi-code-text">{d.code}</strong>
                      </div>

                      {/* Kolom 2: Divisi */}
                      <div className="cell-divisi-nama">
                        <span className="divisi-name-text">{d.name}</span>
                      </div>

                      {/* Kolom 3: Karyawan */}
                      <div className="cell-divisi-karyawan">
                        <span className="divisi-users-text">
                          {d.users_count ?? 0} Orang
                        </span>
                      </div>

                      {/* Kolom 4: Status */}
                      <div className="cell-divisi-status">
                        {isExpanded ? (
                          <span className="divisi-status-text-expanded">
                            {d.is_active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        ) : (
                          <span
                            className={`divisi-status-badge ${
                              d.is_active ? 'badge-aktif' : 'badge-nonaktif'
                            }`}
                          >
                            {d.is_active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Accordion Aksi saat Baris Dibuka */}
                    {isExpanded && (
                      <div className="divisi-row-accordion-detail">
                        <span className="divisi-action-label">Aksi</span>
                        <div className="divisi-action-btn-group">
                          <button
                            type="button"
                            className="btn-divisi-edit-blue"
                            onClick={(e) => {
                              e.stopPropagation();
                              openModal(d);
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn-divisi-delete-red"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(d.id, d.name);
                            }}
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Paginasi Bulat / Circular Sesuai Mockup Baru */}
      {totalPages > 1 && (
        <div className="circular-pagination-container">
          <button
            type="button"
            className="btn-circular-nav"
            disabled={currentPage === 1}
            onClick={() => setCurrentPage(1)}
            aria-label="Halaman pertama"
          >
            <IconChevronDoubleLeft size={13} />
          </button>

          <button
            type="button"
            className="btn-circular-nav"
            disabled={currentPage === 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            aria-label="Halaman sebelumnya"
          >
            <IconChevronLeft size={13} />
          </button>

          <div className="pagination-numbers-wrap">
            {pageNumbers.map((num) => (
              <button
                key={num}
                type="button"
                className={`btn-circular-page ${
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
            className="btn-circular-nav"
            disabled={currentPage === totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            aria-label="Halaman berikutnya"
          >
            <IconChevronRight size={13} />
          </button>

          <button
            type="button"
            className="btn-circular-nav"
            disabled={currentPage === totalPages}
            onClick={() => setCurrentPage(totalPages)}
            aria-label="Halaman terakhir"
          >
            <IconChevronDoubleRight size={13} />
          </button>
        </div>
      )}

      {/* Modal Popup Form Divisi Sesuai Gambar 3 */}
      {isModalOpen && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div
            className="modal-dialog-divisi"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Modal Banner Biru */}
            <div className="modal-divisi-header">
              <h3 className="modal-divisi-title">
                {editingItem ? 'Edit Divisi' : 'Tambah Divisi Baru'}
              </h3>
              <button
                type="button"
                className="btn-modal-close"
                onClick={closeModal}
                aria-label="Tutup form"
              >
                <IconClose size={18} color="#ffffff" />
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

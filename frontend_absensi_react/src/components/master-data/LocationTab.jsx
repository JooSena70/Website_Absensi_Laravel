import { useState, useEffect, useCallback, useMemo } from 'react';
import adminApi from '../../api/admin';
import {
  IconDotBlue,
  IconDotRed,
  IconClose,
  IconChevronDoubleLeft,
  IconChevronLeft,
  IconChevronRight,
  IconChevronDoubleRight,
} from '../Icons';

const ITEMS_PER_PAGE = 10;

export const LocationTab = () => {
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // State Accordion & Pagination
  const [expandedRowId, setExpandedRowId] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);

  // State Modal Form
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    latitude: '',
    longitude: '',
    radius_m: 100,
    is_active: true,
  });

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

  const toggleRowAccordion = (id) => {
    setExpandedRowId((prev) => (prev === id ? null : id));
  };

  const openModal = (item = null) => {
    setEditingItem(item);
    setFormData(
      item
        ? {
            name: item.name,
            latitude: item.latitude,
            longitude: item.longitude,
            radius_m: item.radius_m,
            is_active: item.is_active,
          }
        : {
            name: '',
            latitude: '',
            longitude: '',
            radius_m: 100,
            is_active: true,
          }
    );
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingItem(null);
    setFormData({
      name: '',
      latitude: '',
      longitude: '',
      radius_m: 100,
      is_active: true,
    });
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

  // Pagination kalkulasi 10 baris per halaman
  const totalPages = Math.ceil(locations.length / ITEMS_PER_PAGE) || 1;

  const displayedLocations = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return locations.slice(start, start + ITEMS_PER_PAGE);
  }, [locations, currentPage]);

  const pageNumbers = useMemo(() => {
    const pages = [];
    for (let i = 1; i <= totalPages; i++) {
      pages.push(i);
    }
    return pages;
  }, [totalPages]);

  return (
    <div className="kantor-main-panel">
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

      {/* Header Panel: Judul "Daftar Kantor" & Tombol Biru "Tambah Kantor" */}
      <div className="kantor-card-header">
        <h2 className="kantor-card-title">Daftar Kantor</h2>
        <button
          type="button"
          className="btn-tambah-kantor-modern"
          onClick={() => openModal()}
        >
          Tambah Kantor
        </button>
      </div>

      {/* Kontainer Tabel dengan Dukungan Scroll Horizontal di Mobile */}
      <div className="kantor-table-scroll-wrapper">
        <div className="kantor-table-scroll-content">
          {/* Header Kolom Tabel Berbentuk Baris Abu-Abu Membulat */}
          <div className="kantor-table-header-pill">
            <div className="col-kantor-nama">Kantor</div>
            <div className="col-kantor-radius">Radius Valid</div>
            <div className="col-kantor-status">Status</div>
          </div>

          {/* Daftar Baris Lokasi Kantor */}
          <div className="kantor-table-rows-container">
            {loading ? (
              <div className="kantor-empty-box">Memuat data lokasi kantor...</div>
            ) : displayedLocations.length === 0 ? (
              <div className="kantor-empty-box">Belum ada data lokasi kantor.</div>
            ) : (
              displayedLocations.map((loc) => {
                const isExpanded = expandedRowId === loc.id;

                return (
                  <div
                    key={loc.id}
                    className={`kantor-row-item-wrapper ${
                      isExpanded ? 'is-expanded-card' : ''
                    }`}
                  >
                    {/* Baris Utama Kantor */}
                    <div
                      className="kantor-row-main-line"
                      onClick={() => toggleRowAccordion(loc.id)}
                    >
                      {/* Kolom 1: Kantor dengan Dot Indikator Dropdown */}
                      <div className="cell-kantor-nama">
                        <button
                          type="button"
                          className="btn-kantor-dot-toggle"
                          aria-label="Toggle aksi kantor"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleRowAccordion(loc.id);
                          }}
                        >
                          {isExpanded ? (
                            <IconDotRed size={18} />
                          ) : (
                            <IconDotBlue size={18} />
                          )}
                        </button>
                        <strong className="kantor-nama-text">{loc.name}</strong>
                      </div>

                      {/* Kolom 2: Radius Valid */}
                      <div className="cell-kantor-radius">
                        <span className="kantor-radius-text">
                          {loc.radius_m} meter
                        </span>
                      </div>

                      {/* Kolom 3: Status */}
                      <div className="cell-kantor-status">
                        {isExpanded ? (
                          <span className="kantor-status-text-expanded">
                            {loc.is_active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        ) : (
                          <span
                            className={`kantor-status-badge ${
                              loc.is_active ? 'badge-aktif' : 'badge-nonaktif'
                            }`}
                          >
                            {loc.is_active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Accordion Detail Kantor (Aksi, Latitude, Longitude) saat Baris Dibuka */}
                    {isExpanded && (
                      <div className="kantor-row-accordion-detail">
                        {/* Baris 1: Aksi */}
                        <div className="kantor-accordion-detail-row">
                          <span className="kantor-accordion-label">Aksi</span>
                          <div className="kantor-action-btn-group">
                            <button
                              type="button"
                              className="btn-kantor-edit-blue"
                              onClick={(e) => {
                                e.stopPropagation();
                                openModal(loc);
                              }}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn-kantor-delete-red"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDelete(loc.id, loc.name);
                              }}
                            >
                              Hapus
                            </button>
                          </div>
                        </div>

                        {/* Baris 2: Latitude */}
                        <div className="kantor-accordion-detail-row">
                          <span className="kantor-accordion-label">Latitude</span>
                          <strong className="kantor-coord-val">{loc.latitude}</strong>
                        </div>

                        {/* Baris 3: Longitude */}
                        <div className="kantor-accordion-detail-row">
                          <span className="kantor-accordion-label">Longitude</span>
                          <strong className="kantor-coord-val">{loc.longitude}</strong>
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

      {/* Modal Popup Form Tambah/Edit Lokasi Kantor */}
      {isModalOpen && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div
            className="modal-dialog-divisi"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Modal Banner Biru */}
            <div className="modal-divisi-header">
              <h3 className="modal-divisi-title">
                {editingItem ? 'Edit Lokasi Kantor' : 'Tambah Kantor Baru'}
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
                  <label className="field-label-divisi">Nama Kantor</label>
                  <input
                    type="text"
                    className="field-input-rounded"
                    value={formData.name || ''}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    placeholder="Contoh: Kantor Pusat"
                    required
                  />
                </div>

                <div className="form-group-field">
                  <label className="field-label-divisi">Latitude</label>
                  <input
                    type="number"
                    step="any"
                    className="field-input-rounded"
                    value={formData.latitude || ''}
                    onChange={(e) =>
                      setFormData({ ...formData, latitude: e.target.value })
                    }
                    placeholder="Contoh: -6.944323"
                    required
                  />
                </div>

                <div className="form-group-field">
                  <label className="field-label-divisi">Longitude</label>
                  <input
                    type="number"
                    step="any"
                    className="field-input-rounded"
                    value={formData.longitude || ''}
                    onChange={(e) =>
                      setFormData({ ...formData, longitude: e.target.value })
                    }
                    placeholder="Contoh: 107.663327"
                    required
                  />
                </div>

                <div className="form-group-field">
                  <label className="field-label-divisi">
                    Radius Absensi (meter)
                  </label>
                  <input
                    type="number"
                    min="10"
                    max="5000"
                    className="field-input-rounded"
                    value={formData.radius_m || ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        radius_m: Number(e.target.value),
                      })
                    }
                    placeholder="Contoh: 100"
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

export default LocationTab;

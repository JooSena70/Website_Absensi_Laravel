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

      {/* Banner Abu-Abu Sesuai master_data_kantor_remake_1.png */}
      <div className="kantor-panel-banner">
        <span className="kantor-banner-title">Daftar Kantor</span>
        <button
          type="button"
          className="btn-tambah-kantor-pill"
          onClick={() => openModal()}
        >
          Tambah Kantor
        </button>
      </div>

      {/* Tabel 3 Kolom: Kantor, Radius Valid, Status */}
      <div className="kantor-table-wrapper">
        <table className="remake-kantor-table">
          <thead>
            <tr>
              <th className="th-kantor-nama">Kantor</th>
              <th className="th-kantor-radius">Radius Valid</th>
              <th className="th-kantor-status">Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={3} className="table-empty-cell">
                  Memuat data lokasi kantor...
                </td>
              </tr>
            ) : displayedLocations.length === 0 ? (
              <tr>
                <td colSpan={3} className="table-empty-cell">
                  Belum ada data lokasi kantor.
                </td>
              </tr>
            ) : (
              displayedLocations.map((loc) => {
                const isExpanded = expandedRowId === loc.id;

                return (
                  <tr key={loc.id} className="kantor-row-group">
                    <td colSpan={3} className="kantor-row-td">
                      <div
                        className={`kantor-main-row ${isExpanded ? 'row-expanded' : ''}`}
                        onClick={() => toggleRowAccordion(loc.id)}
                      >
                        {/* Kolom 1: Kantor dengan Indikator Circle */}
                        <div className="cell-kantor-nama">
                          <button
                            type="button"
                            className="btn-row-toggle"
                            aria-label="Toggle aksi kantor"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleRowAccordion(loc.id);
                            }}
                          >
                            {isExpanded ? (
                              <IconCircleRedDown size={16} />
                            ) : (
                              <IconCircleBlue size={16} />
                            )}
                          </button>
                          <span className="kantor-nama-text">{loc.name}</span>
                        </div>

                        {/* Kolom 2: Radius Valid */}
                        <div className="cell-kantor-radius">
                          <span className="kantor-radius-text">
                            {loc.radius_m} meter
                          </span>
                        </div>

                        {/* Kolom 3: Status (Hijau Aktif / Merah Nonaktif) */}
                        <div className="cell-kantor-status">
                          <span
                            className={`badge-status-pill ${
                              loc.is_active ? 'status-aktif' : 'status-nonaktif'
                            }`}
                          >
                            {loc.is_active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </div>
                      </div>

                      {/* Accordion Aksi saat Baris di-klik Sesuai master_data_kantor_remake_1.png */}
                      {isExpanded && (
                        <div className="kantor-accordion-panel">
                          {/* Baris 1: Aksi */}
                          <div className="kantor-accordion-row">
                            <span className="kantor-accordion-label">Aksi</span>
                            <div className="kantor-accordion-buttons">
                              <button
                                type="button"
                                className="btn-divisi-action-edit"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openModal(loc);
                                }}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn-divisi-action-delete"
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
                          <div className="kantor-accordion-row">
                            <span className="kantor-accordion-label">Latitude</span>
                            <span className="kantor-accordion-val">{loc.latitude}</span>
                          </div>

                          {/* Baris 3: Longitude */}
                          <div className="kantor-accordion-row">
                            <span className="kantor-accordion-label">Longitude</span>
                            <span className="kantor-accordion-val">{loc.longitude}</span>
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
      {locations.length > 0 && (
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

      {/* Modal Popup Form Tambah/Edit Lokasi Kantor Sesuai tambah_kantor_remake.png */}
      {isModalOpen && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div
            className="modal-dialog-divisi"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-divisi-header">
              <h4 className="modal-divisi-title">
                {editingItem ? 'Edit Lokasi Kantor' : 'Tambah Kantor Baru'}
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
                  <label className="field-label-divisi">Nama Kantor</label>
                  <input
                    type="text"
                    className="field-input-rounded"
                    value={formData.name || ''}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    placeholder="Contoh: 01, IT"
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

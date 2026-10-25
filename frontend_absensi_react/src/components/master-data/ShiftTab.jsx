import { useState, useEffect, useCallback, useMemo } from 'react';
import adminApi from '../../api/admin';
import {
  IconCircleBlue,
  IconCircleRedDown,
  IconClose,
  IconChevronDown,
  IconShift,
  IconChevronDoubleLeft,
  IconChevronLeft,
  IconChevronRight,
  IconChevronDoubleRight,
} from '../Icons';

const ITEMS_PER_PAGE = 10;

export const ShiftTab = () => {
  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // State Accordion & Pagination
  const [expandedRowId, setExpandedRowId] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);

  // State Modal Form
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({
    name: 'Shift Pagi',
    start_time: '08:00',
    end_time: '17:00',
    late_tolerance_min: 15,
    is_active: true,
  });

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

  const toggleRowAccordion = (id) => {
    setExpandedRowId((prev) => (prev === id ? null : id));
  };

  // Normalisasi nama shift ke format dropdown: Shift Pagi, Shift Siang, Shift Malam
  const normalizeShiftName = (rawName) => {
    if (!rawName) return 'Shift Pagi';
    const lower = rawName.toLowerCase();
    if (lower.includes('siang')) return 'Shift Siang';
    if (lower.includes('malam')) return 'Shift Malam';
    return 'Shift Pagi';
  };

  const openModal = (item = null) => {
    setEditingItem(item);
    if (item) {
      setFormData({
        name: normalizeShiftName(item.name),
        start_time: item.start_time?.slice(0, 5) || '08:00',
        end_time: item.end_time?.slice(0, 5) || '17:00',
        late_tolerance_min: item.late_tolerance_min ?? 15,
        is_active: item.is_active ?? true,
      });
    } else {
      setFormData({
        name: 'Shift Pagi',
        start_time: '08:00',
        end_time: '17:00',
        late_tolerance_min: 15,
        is_active: true,
      });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingItem(null);
    setFormData({
      name: 'Shift Pagi',
      start_time: '08:00',
      end_time: '17:00',
      late_tolerance_min: 15,
      is_active: true,
    });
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

  // Pagination kalkulasi 10 baris per halaman
  const totalPages = Math.ceil(shifts.length / ITEMS_PER_PAGE) || 1;

  const displayedShifts = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return shifts.slice(start, start + ITEMS_PER_PAGE);
  }, [shifts, currentPage]);

  const pageNumbers = useMemo(() => {
    const pages = [];
    for (let i = 1; i <= totalPages; i++) {
      pages.push(i);
    }
    return pages;
  }, [totalPages]);

  return (
    <div className="shift-main-panel">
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

      {/* Banner Abu-Abu Sesuai master_data_shift_remake.png */}
      <div className="shift-panel-banner">
        <span className="shift-banner-title">Daftar Shift</span>
        <button
          type="button"
          className="btn-tambah-shift-pill"
          onClick={() => openModal()}
        >
          Tambah Shift
        </button>
      </div>

      {/* Tabel 5 Kolom: Shift, Mulai, Selesai, Toleransi, Status */}
      <div className="shift-table-wrapper">
        <table className="remake-shift-table">
          <thead>
            <tr>
              <th className="th-shift-nama">Shift</th>
              <th className="th-shift-mulai">Mulai</th>
              <th className="th-shift-selesai">Selesai</th>
              <th className="th-shift-toleransi">Toleransi</th>
              <th className="th-shift-status">Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="table-empty-cell">
                  Memuat data shift...
                </td>
              </tr>
            ) : displayedShifts.length === 0 ? (
              <tr>
                <td colSpan={5} className="table-empty-cell">
                  Belum ada data shift.
                </td>
              </tr>
            ) : (
              displayedShifts.map((s) => {
                const isExpanded = expandedRowId === s.id;
                // Tampilkan label shift ringkas seperti pada gambar (Pagi, Siang, Malam)
                const displayName = s.name.replace(/^Shift\s+/i, '');

                return (
                  <tr key={s.id} className="shift-row-group">
                    <td colSpan={5} className="shift-row-td">
                      <div
                        className={`shift-main-row ${isExpanded ? 'row-expanded' : ''}`}
                        onClick={() => toggleRowAccordion(s.id)}
                      >
                        {/* Kolom 1: Shift dengan Indikator Circle */}
                        <div className="cell-shift-nama">
                          <button
                            type="button"
                            className="btn-row-toggle"
                            aria-label="Toggle aksi shift"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleRowAccordion(s.id);
                            }}
                          >
                            {isExpanded ? (
                              <IconCircleRedDown size={16} />
                            ) : (
                              <IconCircleBlue size={16} />
                            )}
                          </button>
                          <span className="shift-nama-text">{displayName}</span>
                        </div>

                        {/* Kolom 2: Mulai */}
                        <div className="cell-shift-mulai">
                          <span className="shift-time-text">
                            {s.start_time?.slice(0, 5)} WIB
                          </span>
                        </div>

                        {/* Kolom 3: Selesai */}
                        <div className="cell-shift-selesai">
                          <span className="shift-time-text">
                            {s.end_time?.slice(0, 5)} WIB
                          </span>
                        </div>

                        {/* Kolom 4: Toleransi */}
                        <div className="cell-shift-toleransi">
                          <span className="shift-toleransi-text">
                            {s.late_tolerance_min ?? 15} menit
                          </span>
                        </div>

                        {/* Kolom 5: Status (Hijau Aktif / Merah Nonaktif) */}
                        <div className="cell-shift-status">
                          <span
                            className={`badge-status-pill ${
                              s.is_active ? 'status-aktif' : 'status-nonaktif'
                            }`}
                          >
                            {s.is_active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </div>
                      </div>

                      {/* Accordion Aksi saat Baris di-klik Sesuai master_data_shift_remake.png */}
                      {isExpanded && (
                        <div className="shift-accordion-panel">
                          <div className="shift-accordion-row">
                            <span className="shift-accordion-label">Aksi</span>
                            <div className="shift-accordion-buttons">
                              <button
                                type="button"
                                className="btn-divisi-action-edit"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openModal(s);
                                }}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn-divisi-action-delete"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDelete(s.id, s.name);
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
      {shifts.length > 0 && (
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

      {/* Modal Popup Form Tambah/Edit Shift Sesuai create-edit_shift_remake.png */}
      {isModalOpen && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div
            className="modal-dialog-divisi"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-divisi-header">
              <h4 className="modal-divisi-title">
                {editingItem ? 'Edit Shift' : 'Tambah Shift Baru'}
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
                {/* 1. Nama Shift: Dropdown Shift Pagi, Shift Siang, Shift Malam */}
                <div className="form-group-field">
                  <label className="field-label-divisi">Nama Shift</label>
                  <div className="field-select-wrap">
                    <select
                      className="field-input-rounded field-select-dropdown"
                      value={formData.name || 'Shift Pagi'}
                      onChange={(e) =>
                        setFormData({ ...formData, name: e.target.value })
                      }
                      required
                    >
                      <option value="Shift Pagi">Shift Pagi</option>
                      <option value="Shift Siang">Shift Siang</option>
                      <option value="Shift Malam">Shift Malam</option>
                    </select>
                    <IconChevronDown
                      size={14}
                      className="field-select-icon pointer-events-none"
                    />
                  </div>
                </div>

                {/* 2. Mulai (Jam) dengan Ikon Jam */}
                <div className="form-group-field">
                  <label className="field-label-divisi">Mulai</label>
                  <div className="field-time-input-wrap">
                    <input
                      type="time"
                      className="field-input-rounded field-time-input"
                      value={formData.start_time || '08:00'}
                      onChange={(e) =>
                        setFormData({ ...formData, start_time: e.target.value })
                      }
                      required
                    />
                    <IconShift
                      size={16}
                      className="field-time-clock-icon pointer-events-none"
                    />
                  </div>
                </div>

                {/* 3. Selesai (Jam) dengan Ikon Jam */}
                <div className="form-group-field">
                  <label className="field-label-divisi">Selesai</label>
                  <div className="field-time-input-wrap">
                    <input
                      type="time"
                      className="field-input-rounded field-time-input"
                      value={formData.end_time || '17:00'}
                      onChange={(e) =>
                        setFormData({ ...formData, end_time: e.target.value })
                      }
                      required
                    />
                    <IconShift
                      size={16}
                      className="field-time-clock-icon pointer-events-none"
                    />
                  </div>
                </div>

                {/* 4. Toleransi (Menit) */}
                <div className="form-group-field">
                  <label className="field-label-divisi">Toleransi</label>
                  <input
                    type="number"
                    min="0"
                    max="120"
                    className="field-input-rounded"
                    value={formData.late_tolerance_min ?? ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        late_tolerance_min: Number(e.target.value),
                      })
                    }
                    placeholder="Contoh: 15 menit"
                    required
                  />
                </div>

                {/* 5. Checkbox Status Aktif */}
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

export default ShiftTab;

import { useState, useEffect, useCallback, useMemo } from 'react';
import adminApi from '../../api/admin';
import {
  IconCircleBlue,
  IconClose,
  IconCalendarPicker,
  IconChevronDoubleLeft,
  IconChevronLeft,
  IconChevronRight,
  IconChevronDoubleRight,
} from '../Icons';

const ITEMS_PER_PAGE = 10;

export const HolidayTab = () => {
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // State Pagination
  const [currentPage, setCurrentPage] = useState(1);

  // State Modal Form
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({ date: '', name: '' });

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

  // Format tanggal ke DD-MM-YYYY (contoh: 28-10-2026)
  const formatDateDisplay = (dateStr) => {
    if (!dateStr) return '-';
    const cleanDate = dateStr.includes('T')
      ? dateStr.split('T')[0]
      : dateStr.split(' ')[0];
    const parts = cleanDate.split('-');
    if (parts.length === 3) {
      return `${parts[2]}-${parts[1]}-${parts[0]}`;
    }
    return cleanDate;
  };

  const openModal = (item = null) => {
    setEditingItem(item);
    const cleanDate = item?.date
      ? item.date.includes('T')
        ? item.date.split('T')[0]
        : item.date.split(' ')[0]
      : '';
    setFormData(
      item
        ? { date: cleanDate, name: item.name || item.description || '' }
        : { date: '', name: '' }
    );
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingItem(null);
    setFormData({ date: '', name: '' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        date: formData.date,
        name: formData.name,
      };

      if (editingItem) {
        await adminApi.updateHoliday(editingItem.id, payload);
        showNotification('success', 'Hari libur berhasil diperbarui.');
      } else {
        await adminApi.createHoliday(payload);
        showNotification('success', 'Hari libur baru berhasil ditambahkan.');
      }
      closeModal();
      loadHolidays();
    } catch (err) {
      showNotification('error', err.response?.data?.message || 'Gagal menyimpan hari libur.');
    }
  };

  const handleDelete = async (id, holidayName) => {
    const displayName = holidayName || 'Hari Libur';
    if (!window.confirm(`Yakin ingin menghapus Hari Libur "${displayName}"?`)) return;
    try {
      await adminApi.deleteHoliday(id);
      showNotification('success', `Hari libur "${displayName}" berhasil dihapus.`);
      loadHolidays();
    } catch (err) {
      showNotification('error', err.response?.data?.message || 'Gagal menghapus hari libur.');
    }
  };

  // Pagination kalkulasi 10 baris per halaman
  const totalPages = Math.ceil(holidays.length / ITEMS_PER_PAGE) || 1;

  const displayedHolidays = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return holidays.slice(start, start + ITEMS_PER_PAGE);
  }, [holidays, currentPage]);

  const pageNumbers = useMemo(() => {
    const pages = [];
    for (let i = 1; i <= totalPages; i++) {
      pages.push(i);
    }
    return pages;
  }, [totalPages]);

  return (
    <div className="libur-main-panel">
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

      {/* Banner Abu-Abu Sesuai master_data_libur_remake.png */}
      <div className="libur-panel-banner">
        <span className="libur-banner-title">Daftar Hari Libur</span>
        <button
          type="button"
          className="btn-tambah-libur-pill"
          onClick={() => openModal()}
        >
          Tambah Hari
        </button>
      </div>

      {/* Tabel 3 Kolom: Tanggal, Keterangan, Aksi */}
      <div className="libur-table-wrapper">
        <table className="remake-libur-table">
          <thead>
            <tr>
              <th className="th-libur-tanggal">Tanggal</th>
              <th className="th-libur-keterangan">Keterangan</th>
              <th className="th-libur-aksi">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={3} className="table-empty-cell">
                  Memuat data hari libur...
                </td>
              </tr>
            ) : displayedHolidays.length === 0 ? (
              <tr>
                <td colSpan={3} className="table-empty-cell">
                  Belum ada data hari libur.
                </td>
              </tr>
            ) : (
              displayedHolidays.map((h) => (
                <tr key={h.id} className="libur-row-group">
                  {/* Kolom 1: Tanggal dengan Indikator Circle */}
                  <td className="cell-libur-tanggal">
                    <div className="libur-tanggal-wrap">
                      <span className="libur-indicator-dot">
                        <IconCircleBlue size={16} />
                      </span>
                      <span className="libur-tanggal-text">
                        {formatDateDisplay(h.date)}
                      </span>
                    </div>
                  </td>

                  {/* Kolom 2: Keterangan (10 karakter, scrollable ke samping tanpa titik-titik) */}
                  <td className="cell-libur-keterangan">
                    <div
                      className="libur-keterangan-scroll"
                      title={h.name || h.description || '-'}
                    >
                      {h.name || h.description || '-'}
                    </div>
                  </td>

                  {/* Kolom 3: Aksi (Edit & Hapus) */}
                  <td className="cell-libur-aksi">
                    <div className="libur-aksi-buttons">
                      <button
                        type="button"
                        className="btn-libur-action-edit"
                        onClick={() => openModal(h)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn-libur-action-delete"
                        onClick={() =>
                          handleDelete(h.id, h.name || h.description)
                        }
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
      </div>

      {/* Paginasi 10 Baris per Halaman */}
      {holidays.length > 0 && (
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

      {/* Modal Popup Form Tambah/Edit Hari Libur Sesuai create_edit_libur_remake.png */}
      {isModalOpen && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div
            className="modal-dialog-divisi"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-divisi-header">
              <h4 className="modal-divisi-title">
                {editingItem ? 'Edit Hari Libur' : 'Tambah Hari Libur'}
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
                {/* 1. Tanggal Libur dengan Ikon Kalender */}
                <div className="form-group-field">
                  <label className="field-label-divisi">Tanggal Libur</label>
                  <div className="field-date-input-wrap">
                    <input
                      type="date"
                      className="field-input-rounded field-date-input"
                      value={formData.date || ''}
                      onChange={(e) =>
                        setFormData({ ...formData, date: e.target.value })
                      }
                      required
                    />
                    <IconCalendarPicker
                      size={16}
                      className="field-date-calendar-icon pointer-events-none"
                    />
                  </div>
                </div>

                {/* 2. Keterangan Hari Libur */}
                <div className="form-group-field">
                  <label className="field-label-divisi">
                    Keterangan Hari Libur
                  </label>
                  <input
                    type="text"
                    className="field-input-rounded"
                    value={formData.name || ''}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    placeholder="Contoh: Hari kemerdekaan"
                    required
                  />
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

export default HolidayTab;

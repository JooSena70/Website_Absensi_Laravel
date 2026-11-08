import { useState, useEffect, useCallback, useMemo } from 'react';
import adminApi from '../../api/admin';
import {
  IconDotBlue,
  IconDotRed,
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

  // State Accordion & Pagination
  const [expandedRowId, setExpandedRowId] = useState(null);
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

  const toggleRowAccordion = (id) => {
    setExpandedRowId((prev) => (prev === id ? null : id));
  };

  // Format tanggal ke DD-MM-YYYY (contoh: 25-12-2026)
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

      {/* Header Panel: Judul "Daftar Hari Libur" & Tombol Biru "Tambah Hari" */}
      <div className="libur-card-header">
        <h2 className="libur-card-title">Daftar Hari Libur</h2>
        <button
          type="button"
          className="btn-tambah-libur-modern"
          onClick={() => openModal()}
        >
          Tambah Hari
        </button>
      </div>

      {/* Kontainer Tabel dengan Dukungan Scroll Horizontal di Mobile */}
      <div className="libur-table-scroll-wrapper">
        <div className="libur-table-scroll-content">
          {/* Header Kolom Tabel Berbentuk Baris Abu-Abu Membulat */}
          <div className="libur-table-header-pill">
            <div className="col-libur-tanggal">Tanggal</div>
            <div className="col-libur-keterangan">Keterangan</div>
          </div>

          {/* Daftar Baris Hari Libur */}
          <div className="libur-table-rows-container">
            {loading ? (
              <div className="libur-empty-box">Memuat data hari libur...</div>
            ) : displayedHolidays.length === 0 ? (
              <div className="libur-empty-box">Belum ada data hari libur.</div>
            ) : (
              displayedHolidays.map((h) => {
                const isExpanded = expandedRowId === h.id;

                return (
                  <div
                    key={h.id}
                    className={`libur-row-item-wrapper ${
                      isExpanded ? 'is-expanded-card' : ''
                    }`}
                  >
                    {/* Baris Utama Hari Libur */}
                    <div
                      className="libur-row-main-line"
                      onClick={() => toggleRowAccordion(h.id)}
                    >
                      {/* Kolom 1: Tanggal dengan Dot Indikator Dropdown */}
                      <div className="cell-libur-tanggal">
                        <button
                          type="button"
                          className="btn-libur-dot-toggle"
                          aria-label="Toggle aksi hari libur"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleRowAccordion(h.id);
                          }}
                        >
                          {isExpanded ? (
                            <IconDotRed size={18} />
                          ) : (
                            <IconDotBlue size={18} />
                          )}
                        </button>
                        <strong className="libur-tanggal-text">
                          {formatDateDisplay(h.date)}
                        </strong>
                      </div>

                      {/* Kolom 2: Keterangan Hari Libur */}
                      <div className="cell-libur-keterangan">
                        <span className="libur-keterangan-text">
                          {h.name || h.description || '-'}
                        </span>
                      </div>
                    </div>

                    {/* Accordion Detail Hari Libur (Aksi: Edit, Hapus) saat Baris Dibuka */}
                    {isExpanded && (
                      <div className="libur-row-accordion-detail">
                        <span className="libur-accordion-label">Aksi</span>
                        <div className="libur-action-btn-group">
                          <button
                            type="button"
                            className="btn-libur-edit-blue"
                            onClick={(e) => {
                              e.stopPropagation();
                              openModal(h);
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn-libur-delete-red"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(h.id, h.name || h.description);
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

      {/* Modal Popup Form Tambah/Edit Hari Libur */}
      {isModalOpen && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div
            className="modal-dialog-divisi"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Modal Banner Biru */}
            <div className="modal-divisi-header">
              <h3 className="modal-divisi-title">
                {editingItem ? 'Edit Hari Libur' : 'Tambah Hari Libur'}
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
                    placeholder="Contoh: Hari Kemerdekaan"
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

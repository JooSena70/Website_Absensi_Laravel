import { useState, useEffect, useCallback, useMemo } from 'react';
import AppLayout from '../../components/AppLayout';
import adminApi from '../../api/admin';
import {
  IconCalendarPicker,
  IconChevronDown,
  IconSearch,
  IconDotBlue,
  IconDotRed,
  IconChevronDoubleLeft,
  IconChevronLeft,
  IconChevronRight,
  IconChevronDoubleRight,
  IconClose,
} from '../../components/Icons';
import './AdminSchedulePage.css';

const ITEMS_PER_PAGE = 10;

export const AdminSchedulePage = () => {
  // Filter Bulan (Default: Bulan ini YYYY-MM)
  const currentMonthStr = new Date().toISOString().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);
  const [selectedDivision, setSelectedDivision] = useState('');

  // Data State
  const [schedules, setSchedules] = useState([]);
  const [divisions, setDivisions] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Accordion Expand/Collapse baris
  const [expandedRowId, setExpandedRowId] = useState(null);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);

  // Modal State ('single' | 'bulk' | null)
  const [modalMode, setModalMode] = useState(null);

  // Form State: Single Assign
  const [singleSearch, setSingleSearch] = useState('');
  const [isSingleUserSelected, setIsSingleUserSelected] = useState(false);
  const [singleForm, setSingleForm] = useState({
    user_id: '',
    date: new Date().toISOString().slice(0, 10),
    shift_id: '',
  });

  // Form State: Bulk Assign
  const [bulkSearch, setBulkSearch] = useState('');
  const [bulkForm, setBulkForm] = useState({
    shift_id: '',
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date().toISOString().slice(0, 10),
    weekdays_only: true,
    user_ids: [],
  });

  const showNotification = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 5000);
  };

  // Muat Master Data (Divisi, Shift, User)
  const loadMaster = useCallback(async () => {
    try {
      const [divRes, shiftRes, userRes] = await Promise.all([
        adminApi.getDivisions(),
        adminApi.getShifts(),
        adminApi.getUsers({ is_active: true }),
      ]);
      setDivisions(divRes.data?.data || []);
      setShifts(shiftRes.data?.data || []);
      setUsers(userRes.data?.data || []);
    } catch (err) {
      console.error('Gagal memuat master data jadwal:', err);
    }
  }, []);

  // Muat Daftar Jadwal
  const loadSchedules = useCallback(async () => {
    setLoading(true);
    try {
      const params = { month: selectedMonth };
      if (selectedDivision) params.division_id = selectedDivision;

      const res = await adminApi.getSchedules(params);
      setSchedules(res.data?.data || []);
    } catch (err) {
      showNotification(
        'error',
        'Gagal memuat jadwal: ' + (err.response?.data?.message || err.message)
      );
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedDivision]);

  useEffect(() => {
    loadMaster();
  }, [loadMaster]);

  useEffect(() => {
    loadSchedules();
    setCurrentPage(1);
    setExpandedRowId(null);
  }, [loadSchedules]);

  // Format Nama Bulan (Oktober 2026)
  const formatMonthDisplay = (monthStr) => {
    if (!monthStr) return '';
    const [year, month] = monthStr.split('-');
    const monthNames = [
      'Januari',
      'Februari',
      'Maret',
      'April',
      'Mei',
      'Juni',
      'Juli',
      'Agustus',
      'September',
      'Oktober',
      'November',
      'Desember',
    ];
    const idx = parseInt(month, 10) - 1;
    return `${monthNames[idx] || month} ${year}`;
  };

  // Format Tanggal DD-MM-YYYY (20-10-2026)
  const formatScheduleDate = (rawDate) => {
    if (!rawDate) return '-';
    const dateOnly = rawDate.split('T')[0];
    const parts = dateOnly.split('-');
    if (parts.length === 3) {
      return `${parts[2]}-${parts[1]}-${parts[0]}`;
    }
    return rawDate;
  };

  // Status Absen Display
  const getStatusDisplay = (sc) => {
    if (sc.attendance?.status) {
      const s = sc.attendance.status.toLowerCase();
      return s.charAt(0).toUpperCase() + s.slice(1);
    }
    return 'Belum Absen';
  };

  // Status Badge Class
  const getStatusBadgeClass = (sc) => {
    if (!sc.attendance?.status) return 'badge-status-belum';
    const s = sc.attendance.status.toLowerCase();
    if (s.includes('hadir') || s.includes('tepat')) return 'badge-status-hadir';
    if (s.includes('alpa') || s.includes('mangkir')) return 'badge-status-alpa';
    if (s.includes('cuti')) return 'badge-status-cuti';
    if (s.includes('izin')) return 'badge-status-izin';
    if (s.includes('sakit')) return 'badge-status-sakit';
    if (s.includes('telat') || s.includes('lambat')) return 'badge-status-telat';
    return 'badge-status-hadir';
  };

  // Toggle Accordion Baris
  const toggleRowAccordion = (id) => {
    setExpandedRowId((prev) => (prev === id ? null : id));
  };

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(schedules.length / ITEMS_PER_PAGE));
  const displayedSchedules = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return schedules.slice(start, start + ITEMS_PER_PAGE);
  }, [schedules, currentPage]);

  const pageNumbers = useMemo(() => {
    const pages = [];
    for (let i = 1; i <= totalPages; i++) {
      pages.push(i);
    }
    return pages;
  }, [totalPages]);

  // Buka Modal Jadwal Tunggal
  const openSingleModal = () => {
    setSingleSearch('');
    setIsSingleUserSelected(false);
    setSingleForm({
      user_id: '',
      date: new Date().toISOString().slice(0, 10),
      shift_id: shifts[0]?.id || '',
    });
    setModalMode('single');
  };

  // Buka Modal Jadwal Massal
  const openBulkModal = () => {
    setBulkSearch('');
    setBulkForm({
      shift_id: shifts[0]?.id || '',
      start_date: new Date().toISOString().slice(0, 10),
      end_date: new Date().toISOString().slice(0, 10),
      weekdays_only: true,
      user_ids: [],
    });
    setModalMode('bulk');
  };

  // Submit Single Assign
  const handleSingleSubmit = async (e) => {
    e.preventDefault();
    if (!singleForm.user_id) {
      showNotification('error', 'Silakan cari dan pilih karyawan terlebih dahulu.');
      return;
    }
    try {
      await adminApi.createSchedule(singleForm);
      showNotification('success', 'Jadwal shift berhasil ditetapkan.');
      setModalMode(null);
      loadSchedules();
    } catch (err) {
      showNotification(
        'error',
        err.response?.data?.message || 'Gagal menetapkan jadwal.'
      );
    }
  };

  // Submit Bulk Assign
  const handleBulkSubmit = async (e) => {
    e.preventDefault();
    if (bulkForm.user_ids.length === 0) {
      showNotification(
        'error',
        'Pilih minimal satu karyawan untuk penjadwalan massal.'
      );
      return;
    }

    try {
      const res = await adminApi.bulkCreateSchedules(bulkForm);
      showNotification(
        'success',
        res.data?.message || 'Penjadwalan massal berhasil disimpan.'
      );
      setModalMode(null);
      loadSchedules();
    } catch (err) {
      showNotification(
        'error',
        err.response?.data?.message || 'Gagal memproses bulk assign.'
      );
    }
  };

  // Hapus Jadwal
  const handleDeleteSchedule = async (id) => {
    if (!window.confirm('Yakin ingin menghapus jadwal ini?')) return;
    try {
      await adminApi.deleteSchedule(id);
      showNotification('success', 'Jadwal berhasil dihapus.');
      loadSchedules();
    } catch (err) {
      showNotification(
        'error',
        err.response?.data?.message || 'Gagal menghapus jadwal.'
      );
    }
  };

  // Filter Karyawan untuk Jadwal Tunggal
  const singleFilteredUsers = useMemo(() => {
    if (!singleSearch.trim()) return users.slice(0, 8);
    const q = singleSearch.toLowerCase();
    return users.filter(
      (u) =>
        u.name?.toLowerCase().includes(q) ||
        u.employee_id?.toLowerCase().includes(q)
    );
  }, [users, singleSearch]);

  // Toggle checklist user pada Bulk Assign
  const toggleUserInBulk = (userId) => {
    const exists = bulkForm.user_ids.includes(userId);
    if (exists) {
      setBulkForm({
        ...bulkForm,
        user_ids: bulkForm.user_ids.filter((id) => id !== userId),
      });
    } else {
      setBulkForm({
        ...bulkForm,
        user_ids: [...bulkForm.user_ids, userId],
      });
    }
  };

  // Filter Karyawan untuk Bulk Assign
  const bulkFilteredUsers = useMemo(() => {
    const q = bulkSearch.trim().toLowerCase();
    if (!q) {
      const selected = users.filter((u) => bulkForm.user_ids.includes(u.id));
      const unselected = users.filter((u) => !bulkForm.user_ids.includes(u.id));
      return [...selected, ...unselected];
    }
    return users.filter(
      (u) =>
        u.name?.toLowerCase().includes(q) ||
        u.employee_id?.toLowerCase().includes(q)
    );
  }, [users, bulkSearch, bulkForm.user_ids]);

  return (
    <AppLayout>
      <div className="schedule-main-card">
        {/* Judul Halaman Sesuai Penjadwalan shift baru.png */}
        <h1 className="schedule-header-title">Penjadwalan Shift</h1>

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

        {/* 1. Filter Grid: 2 Kotak Bersebelahan (Bulan & Divisi) */}
        <div className="schedule-filters-grid">
          {/* Filter Bulan dengan Icon Kalender di Kiri */}
          <div className="schedule-filter-input-box">
            <IconCalendarPicker
              size={18}
              className="schedule-filter-icon pointer-events-none"
            />
            <span className="schedule-filter-val-text">
              {formatMonthDisplay(selectedMonth)}
            </span>
            <input
              type="month"
              className="schedule-filter-hidden-input"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Filter Bulan"
            />
          </div>

          {/* Filter Divisi dengan Dropdown Chevron di Kanan */}
          <div className="schedule-filter-input-box">
            <select
              className="schedule-filter-select-field"
              value={selectedDivision}
              onChange={(e) => setSelectedDivision(e.target.value)}
              aria-label="Filter Divisi"
            >
              <option value="">Semua Divisi</option>
              {divisions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <IconChevronDown
              size={16}
              className="schedule-filter-chevron pointer-events-none"
            />
          </div>
        </div>

        {/* 2. Setting Shift Section */}
        <div className="schedule-setting-section">
          <h2 className="schedule-setting-title">Setting Shift</h2>
          <div className="schedule-action-buttons-grid">
            <button
              type="button"
              className="btn-sched-action-tunggal"
              onClick={openSingleModal}
            >
              Jadwal Tunggal
            </button>
            <button
              type="button"
              className="btn-sched-action-massal"
              onClick={openBulkModal}
            >
              Jadwal Massal
            </button>
          </div>
        </div>

        {/* 3. Tabel Daftar Jadwal Shift */}
        <div className="schedule-table-scroll-wrapper">
          <div className="schedule-table-scroll-content">
            {/* Header Kolom Tabel */}
            <div className="schedule-table-header-row">
              <div className="col-sched-tanggal">Tanggal</div>
              <div className="col-sched-nama">Nama</div>
              <div className="col-sched-divisi">Divisi</div>
              <div className="col-sched-status">Status</div>
            </div>

            {/* Daftar Baris Jadwal */}
            <div className="schedule-table-rows-container">
              {loading ? (
                <div className="schedule-empty-box">Memuat data jadwal shift...</div>
              ) : displayedSchedules.length === 0 ? (
                <div className="schedule-empty-box">
                  Tidak ada jadwal shift pada filter bulan ini.
                </div>
              ) : (
                displayedSchedules.map((sc) => {
                  const isExpanded = expandedRowId === sc.id;
                  const statusText = getStatusDisplay(sc);
                  const badgeClass = getStatusBadgeClass(sc);

                  return (
                    <div
                      key={sc.id}
                      className={`schedule-row-item-wrapper ${
                        isExpanded ? 'is-expanded-card' : ''
                      }`}
                    >
                      {/* Baris Utama */}
                      <div
                        className="schedule-row-main-line"
                        onClick={() => toggleRowAccordion(sc.id)}
                      >
                        {/* Kolom 1: Tanggal dengan Dot Indikator */}
                        <div className="cell-sched-tanggal">
                          <button
                            type="button"
                            className="btn-sched-dot-toggle"
                            aria-label="Toggle accordion jadwal"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleRowAccordion(sc.id);
                            }}
                          >
                            {isExpanded ? (
                              <IconDotRed size={18} />
                            ) : (
                              <IconDotBlue size={18} />
                            )}
                          </button>
                          <span className="sched-tanggal-text">
                            {formatScheduleDate(sc.date)}
                          </span>
                        </div>

                        {/* Kolom 2: Nama & NIK di Bawahnya */}
                        <div className="cell-sched-nama">
                          <strong className="sched-nama-text">
                            {sc.user?.name || '-'}
                          </strong>
                          {sc.user?.employee_id && (
                            <span className="sched-nik-text">
                              {sc.user.employee_id}
                            </span>
                          )}
                        </div>

                        {/* Kolom 3: Divisi */}
                        <div className="cell-sched-divisi">
                          <span className="sched-divisi-text">
                            {sc.user?.division?.name || '-'}
                          </span>
                        </div>

                        {/* Kolom 4: Status (Badge Pastel) */}
                        <div className="cell-sched-status">
                          <span className={`sched-status-badge ${badgeClass}`}>
                            {statusText}
                          </span>
                        </div>
                      </div>

                      {/* Detail Accordion saat Baris Dibuka Sesuai Desain Baru */}
                      {isExpanded && (
                        <div className="schedule-row-accordion-detail">
                          {/* Baris 1: Shift */}
                          <div className="schedule-accordion-detail-row">
                            <span className="schedule-accordion-label">Shift</span>
                            <strong className="schedule-shift-val">
                              {sc.shift?.name?.replace(/^Shift\s+/i, '') || 'Pagi'}{' '}
                              ({sc.shift?.start_time?.slice(0, 5) || '07:00'} -{' '}
                              {sc.shift?.end_time?.slice(0, 5) || '17:00'})
                            </strong>
                          </div>

                          {/* Baris 2: Aksi */}
                          <div className="schedule-accordion-detail-row">
                            <span className="schedule-accordion-label">Aksi</span>
                            <div className="schedule-action-btn-wrap">
                              {!sc.attendance ? (
                                <button
                                  type="button"
                                  className="btn-sched-delete-red"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteSchedule(sc.id);
                                  }}
                                >
                                  Hapus
                                </button>
                              ) : (
                                <span className="schedule-locked-text">
                                  Terkunci
                                </span>
                              )}
                            </div>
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

        {/* Modal: Jadwal Tunggal */}
        {modalMode === 'single' && (
          <div className="modal-backdrop" onClick={() => setModalMode(null)}>
            <div
              className="modal-dialog-schedule"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-schedule-header">
                <h3 className="modal-schedule-title">Jadwal Tunggal</h3>
                <button
                  type="button"
                  className="btn-modal-close"
                  onClick={() => setModalMode(null)}
                  aria-label="Tutup form"
                >
                  <IconClose size={18} color="#ffffff" />
                </button>
              </div>

              <form onSubmit={handleSingleSubmit}>
                <div className="modal-schedule-body">
                  {/* Field 1: Karyawan */}
                  <div className="form-group-field">
                    <label className="field-label-schedule">Karyawan</label>
                    <div className="schedule-input-search-wrap">
                      <input
                        type="text"
                        className="field-input-rounded pr-icon"
                        placeholder="Cari NIK / Nama"
                        value={singleSearch}
                        onChange={(e) => {
                          setSingleSearch(e.target.value);
                          setIsSingleUserSelected(false);
                          setSingleForm({ ...singleForm, user_id: '' });
                        }}
                        required={!singleForm.user_id}
                      />
                      <IconSearch
                        size={16}
                        className="schedule-field-icon pointer-events-none"
                      />

                      {/* Dropdown Hasil Pencarian Karyawan */}
                      {!isSingleUserSelected && singleFilteredUsers.length > 0 && (
                        <div className="schedule-autocomplete-list">
                          {singleFilteredUsers.map((u) => (
                            <button
                              key={u.id}
                              type="button"
                              className="schedule-autocomplete-item"
                              onClick={() => {
                                setSingleForm({ ...singleForm, user_id: u.id });
                                setSingleSearch(`${u.name} (${u.employee_id})`);
                                setIsSingleUserSelected(true);
                              }}
                            >
                              <span className="autocomplete-name">{u.name}</span>
                              <span className="autocomplete-nik">
                                {u.employee_id}{' '}
                                {u.division?.name ? `• ${u.division.name}` : ''}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Field 2: Tanggal */}
                  <div className="form-group-field">
                    <label className="field-label-schedule">Tanggal</label>
                    <div className="schedule-input-date-wrap">
                      <input
                        type="date"
                        className="field-input-rounded pr-icon"
                        value={singleForm.date}
                        onChange={(e) =>
                          setSingleForm({ ...singleForm, date: e.target.value })
                        }
                        required
                      />
                      <IconCalendarPicker
                        size={16}
                        className="schedule-field-icon pointer-events-none"
                      />
                    </div>
                  </div>

                  {/* Field 3: Shift */}
                  <div className="form-group-field">
                    <label className="field-label-schedule">Shift</label>
                    <div className="schedule-input-select-wrap">
                      <select
                        className="field-input-rounded pr-icon"
                        value={singleForm.shift_id}
                        onChange={(e) =>
                          setSingleForm({
                            ...singleForm,
                            shift_id: e.target.value,
                          })
                        }
                        required
                      >
                        <option value="">-- Pilih Shift --</option>
                        {shifts.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.start_time?.slice(0, 5)}-
                            {s.end_time?.slice(0, 5)})
                          </option>
                        ))}
                      </select>
                      <IconChevronDown
                        size={14}
                        className="schedule-field-icon pointer-events-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="modal-schedule-footer">
                  <button
                    type="button"
                    className="btn-modal-batal"
                    onClick={() => setModalMode(null)}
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

        {/* Modal: Jadwal Massal */}
        {modalMode === 'bulk' && (
          <div className="modal-backdrop" onClick={() => setModalMode(null)}>
            <div
              className="modal-dialog-schedule"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-schedule-header">
                <h3 className="modal-schedule-title">Jadwal Massal</h3>
                <button
                  type="button"
                  className="btn-modal-close"
                  onClick={() => setModalMode(null)}
                  aria-label="Tutup form"
                >
                  <IconClose size={18} color="#ffffff" />
                </button>
              </div>

              <form onSubmit={handleBulkSubmit}>
                <div className="modal-schedule-body">
                  {/* Field 1: Shift */}
                  <div className="form-group-field">
                    <label className="field-label-schedule">Shift</label>
                    <div className="schedule-input-select-wrap">
                      <select
                        className="field-input-rounded pr-icon"
                        value={bulkForm.shift_id}
                        onChange={(e) =>
                          setBulkForm({ ...bulkForm, shift_id: e.target.value })
                        }
                        required
                      >
                        <option value="">-- Pilih Shift --</option>
                        {shifts.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.start_time?.slice(0, 5)}-
                            {s.end_time?.slice(0, 5)})
                          </option>
                        ))}
                      </select>
                      <IconChevronDown
                        size={14}
                        className="schedule-field-icon pointer-events-none"
                      />
                    </div>
                  </div>

                  {/* Field 2: Rentang Tanggal */}
                  <div className="form-group-field">
                    <label className="field-label-schedule">Rentang Tanggal</label>
                    <div className="schedule-date-range-col">
                      <div className="schedule-input-date-wrap">
                        <input
                          type="date"
                          className="field-input-rounded pr-icon"
                          value={bulkForm.start_date}
                          onChange={(e) =>
                            setBulkForm({
                              ...bulkForm,
                              start_date: e.target.value,
                            })
                          }
                          required
                        />
                        <IconCalendarPicker
                          size={16}
                          className="schedule-field-icon pointer-events-none"
                        />
                      </div>
                      <div className="schedule-input-date-wrap">
                        <input
                          type="date"
                          className="field-input-rounded pr-icon"
                          value={bulkForm.end_date}
                          onChange={(e) =>
                            setBulkForm({
                              ...bulkForm,
                              end_date: e.target.value,
                            })
                          }
                          required
                        />
                        <IconCalendarPicker
                          size={16}
                          className="schedule-field-icon pointer-events-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Checkbox: Hanya Hari Kerja */}
                  <label className="schedule-checkbox-label">
                    <input
                      type="checkbox"
                      className="schedule-custom-checkbox"
                      checked={bulkForm.weekdays_only}
                      onChange={(e) =>
                        setBulkForm({
                          ...bulkForm,
                          weekdays_only: e.target.checked,
                        })
                      }
                    />
                    <span className="schedule-checkbox-text">
                      Hanya Hari Kerja (lewati Sabtu & Minggu)
                    </span>
                  </label>

                  {/* Field 3: Cari Karyawan */}
                  <div className="form-group-field">
                    <label className="field-label-schedule">
                      Cari Karyawan ({bulkForm.user_ids.length} Karyawan dipilih)
                    </label>
                    <div className="schedule-input-search-wrap">
                      <input
                        type="text"
                        className="field-input-rounded pr-icon"
                        placeholder="Cari NIK/Nama"
                        value={bulkSearch}
                        onChange={(e) => setBulkSearch(e.target.value)}
                      />
                      <IconSearch
                        size={16}
                        className="schedule-field-icon pointer-events-none"
                      />
                    </div>

                    {/* Daftar Karyawan Ber-Checkbox */}
                    <div className="schedule-bulk-user-list">
                      {bulkFilteredUsers.length === 0 ? (
                        <div className="schedule-user-empty">
                          Tidak ada karyawan yang cocok.
                        </div>
                      ) : (
                        bulkFilteredUsers.map((u) => {
                          const isChecked = bulkForm.user_ids.includes(u.id);
                          return (
                            <label
                              key={u.id}
                              className={`schedule-user-check-item ${
                                isChecked ? 'selected' : ''
                              }`}
                            >
                              <input
                                type="checkbox"
                                className="schedule-custom-checkbox"
                                checked={isChecked}
                                onChange={() => toggleUserInBulk(u.id)}
                              />
                              <div className="schedule-user-info">
                                <span className="schedule-user-name">
                                  {u.name}
                                </span>
                                <span className="schedule-user-sub">
                                  {u.employee_id}{' '}
                                  {u.division?.name ? `• ${u.division.name}` : ''}
                                </span>
                              </div>
                            </label>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>

                <div className="modal-schedule-footer">
                  <button
                    type="button"
                    className="btn-modal-batal"
                    onClick={() => setModalMode(null)}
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
    </AppLayout>
  );
};

export default AdminSchedulePage;

import { useState, useEffect, useCallback, useMemo, Fragment } from 'react';
import AppLayout from '../../components/AppLayout';
import adminApi from '../../api/admin';
import {
  IconSearch,
  IconChevronDown,
  IconDotBlue,
  IconDotRed,
  IconChevronDoubleLeft,
  IconChevronLeft,
  IconChevronRight,
  IconChevronDoubleRight,
  IconClose,
} from '../../components/Icons';
import './AdminUserManagementPage.css';

const ITEMS_PER_PAGE = 10;

export const AdminUserManagementPage = () => {
  // State Data
  const [users, setUsers] = useState([]);
  const [divisions, setDivisions] = useState([]);
  const [supervisors, setSupervisors] = useState([]);
  const [loading, setLoading] = useState(false);

  // Filter & Search
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedDivision, setSelectedDivision] = useState('');
  const [selectedRole, setSelectedRole] = useState('');

  // Accordion Expand/Collapse baris
  const [expandedRowId, setExpandedRowId] = useState(null);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);

  // Notifikasi Feedback
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // State Modal Form (null | 'create' | 'edit')
  const [modalMode, setModalMode] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    division_id: '',
    role: 'karyawan',
    supervisor_id: '',
    join_year: new Date().getFullYear(),
  });

  // State Modal Tampilan Kredensial Baru (Setelah create / reset password)
  const [credentialModal, setCredentialModal] = useState({
    isOpen: false,
    title: '',
    employee_id: '',
    password: '',
    isReset: false,
  });

  const showNotification = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 5000);
  };

  // Muat data master pendukung (Divisi & Daftar Atasan)
  const loadMasterData = useCallback(async () => {
    try {
      const [divRes, supRes] = await Promise.all([
        adminApi.getDivisions(),
        adminApi.getUsers({ role: 'atasan' }),
      ]);
      setDivisions(divRes.data?.data || []);
      setSupervisors(supRes.data?.data || []);
    } catch (err) {
      console.error('Gagal memuat master divisi / atasan:', err);
    }
  }, []);

  // Muat daftar user dengan filter
  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search) params.search = search;
      if (selectedDivision) params.division_id = selectedDivision;
      if (selectedRole) params.role = selectedRole;
      if (selectedStatus !== '') params.is_active = selectedStatus === '1';

      const res = await adminApi.getUsers(params);
      setUsers(res.data?.data || []);
    } catch (err) {
      showNotification(
        'error',
        err.response?.data?.message || 'Gagal memuat data user.'
      );
    } finally {
      setLoading(false);
    }
  }, [search, selectedDivision, selectedRole, selectedStatus]);

  useEffect(() => {
    loadMasterData();
  }, [loadMasterData]);

  useEffect(() => {
    loadUsers();
    setCurrentPage(1);
    setExpandedRowId(null);
  }, [loadUsers]);

  // Toggle Accordion Baris
  const toggleRowAccordion = (id) => {
    setExpandedRowId((prev) => (prev === id ? null : id));
  };

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(users.length / ITEMS_PER_PAGE));
  const displayedUsers = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return users.slice(start, start + ITEMS_PER_PAGE);
  }, [users, currentPage]);

  const pageNumbers = useMemo(() => {
    const pages = [];
    for (let i = 1; i <= totalPages; i++) {
      pages.push(i);
    }
    return pages;
  }, [totalPages]);

  // Handler Buka Modal Tambah User
  const handleOpenCreateModal = () => {
    setEditingUser(null);
    setFormData({
      name: '',
      email: '',
      division_id: divisions[0]?.id || '',
      role: 'karyawan',
      supervisor_id: '',
      join_year: new Date().getFullYear(),
    });
    setModalMode('create');
  };

  // Handler Buka Modal Edit User
  const handleOpenEditModal = (user) => {
    setEditingUser(user);
    setFormData({
      name: user.name,
      email: user.email || '',
      division_id: user.division_id || '',
      role: user.role || 'karyawan',
      supervisor_id: user.supervisor_id || '',
      join_year: user.join_year || new Date().getFullYear(),
    });
    setModalMode('edit');
  };

  const closeModal = () => {
    setModalMode(null);
    setEditingUser(null);
  };

  // Submit Simpan (Create / Update)
  const handleFormSubmit = async (e) => {
    e.preventDefault();
    try {
      if (modalMode === 'edit' && editingUser) {
        // Update user (5 inputs)
        await adminApi.updateUser(editingUser.id, {
          name: formData.name,
          email: formData.email ? formData.email.trim() : null,
          division_id: formData.division_id,
          role: formData.role,
          supervisor_id: formData.supervisor_id || null,
        });

        showNotification(
          'success',
          `Data user ${formData.name} berhasil diperbarui.`
        );
        closeModal();
        loadUsers();
      } else {
        // Buat user baru (6 inputs)
        const res = await adminApi.createUser({
          name: formData.name,
          email: formData.email ? formData.email.trim() : null,
          division_id: formData.division_id,
          role: formData.role,
          supervisor_id: formData.supervisor_id || null,
          join_year: Number(formData.join_year),
        });

        const createdUser = res.data?.data;
        const initialPassword = res.data?.initial_password;

        closeModal();
        loadUsers();

        // Tampilkan kredensial satu kali kepada admin
        setCredentialModal({
          isOpen: true,
          title: 'Akun Karyawan Berhasil Dibuat!',
          employee_id: createdUser.employee_id,
          password: initialPassword,
          isReset: false,
        });
      }
    } catch (err) {
      showNotification(
        'error',
        err.response?.data?.message || 'Gagal menyimpan data karyawan.'
      );
    }
  };

  // Handler Reset Password
  const handleResetPassword = async (user) => {
    if (
      !window.confirm(`Yakin ingin mereset password user ${user.name}?`)
    )
      return;

    try {
      const res = await adminApi.resetUserPassword(user.id);
      const newPassword = res.data?.new_password;

      setCredentialModal({
        isOpen: true,
        title: `Password Baru: ${user.name}`,
        employee_id: user.employee_id,
        password: newPassword,
        isReset: true,
      });

      showNotification('success', `Password untuk ${user.name} berhasil di-reset.`);
    } catch (err) {
      showNotification(
        'error',
        err.response?.data?.message || 'Gagal mereset password.'
      );
    }
  };

  // Handler Aktivasi / Nonaktifkan User
  const handleToggleActive = async (user) => {
    const action = user.is_active ? 'menonaktifkan' : 'mengaktifkan';
    if (!window.confirm(`Yakin ingin ${action} akun ${user.name}?`)) return;

    try {
      await adminApi.toggleUserActive(user.id, !user.is_active);
      showNotification(
        'success',
        `Akun ${user.name} berhasil di${
          user.is_active ? 'nonaktifkan' : 'aktifkan'
        }.`
      );
      loadUsers();
    } catch (err) {
      showNotification(
        'error',
        err.response?.data?.message || 'Gagal mengubah status akun.'
      );
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    alert('Kredensial berhasil disalin ke papan klip!');
  };

  return (
    <AppLayout>
      <div className="users-main-card">
        {/* Judul Halaman Sesuai Manajemen user baru.png */}
        <h1 className="users-header-title">Manajemen User</h1>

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

        {/* 1. Filter Section: 4 Kotak Bersebelahan 2x2 Grid Sesuai Desain Baru */}
        <div className="user-filters-grid">
          {/* Filter 1: Cari Nama/NIK dengan IconSearch di Kiri */}
          <div className="user-filter-item">
            <IconSearch
              size={16}
              className="user-filter-icon-left pointer-events-none"
            />
            <input
              type="text"
              className="user-filter-input"
              placeholder="Cari Nama/NIK"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {/* Filter 2: Semua Status dengan Dropdown Chevron */}
          <div className="user-filter-item">
            <select
              className="user-filter-select"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              aria-label="Filter Status"
            >
              <option value="">Semua Status</option>
              <option value="1">Aktif</option>
              <option value="0">Nonaktif</option>
            </select>
            <IconChevronDown
              size={14}
              className="user-filter-icon-right pointer-events-none"
            />
          </div>

          {/* Filter 3: Semua Divisi dengan Dropdown Chevron */}
          <div className="user-filter-item">
            <select
              className="user-filter-select"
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
              size={14}
              className="user-filter-icon-right pointer-events-none"
            />
          </div>

          {/* Filter 4: Semua Role dengan Dropdown Chevron */}
          <div className="user-filter-item">
            <select
              className="user-filter-select"
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
              aria-label="Filter Role"
            >
              <option value="">Semua Role</option>
              <option value="karyawan">Karyawan</option>
              <option value="atasan">Atasan</option>
              <option value="admin">Admin</option>
            </select>
            <IconChevronDown
              size={14}
              className="user-filter-icon-right pointer-events-none"
            />
          </div>
        </div>

        {/* 2. Section Header: Judul Manajemen Pengguna & Tombol Tambah Karyawan */}
        <div className="user-section-header">
          <h2 className="user-section-title">Manajemen Pengguna</h2>
          <button
            type="button"
            className="btn-tambah-user"
            onClick={handleOpenCreateModal}
          >
            Tambah Karyawan
          </button>
        </div>

        {/* 3. Panel Tabel Manajemen Pengguna */}
        <div className="user-table-scroll-wrapper">
          <div className="user-table-scroll-content">
            {/* Header Kolom Tabel */}
            <div className="user-table-header-row">
              <div className="col-user-nik">NIK</div>
              <div className="col-user-nama">Nama</div>
              <div className="col-user-divisi">Divisi</div>
              <div className="col-user-role">Role</div>
            </div>

            {/* Daftar Baris Pengguna */}
            <div className="user-table-rows-container">
              {loading ? (
                <div className="user-empty-box">Memuat data pengguna...</div>
              ) : displayedUsers.length === 0 ? (
                <div className="user-empty-box">
                  Tidak ada data karyawan yang cocok dengan filter.
                </div>
              ) : (
                displayedUsers.map((u) => {
                  const isExpanded = expandedRowId === u.id;

                  return (
                    <div
                      key={u.id}
                      className={`user-row-item-wrapper ${
                        isExpanded ? 'is-expanded-card' : ''
                      }`}
                    >
                      {/* Baris Utama */}
                      <div
                        className="user-row-main-line"
                        onClick={() => toggleRowAccordion(u.id)}
                      >
                        {/* Kolom 1: NIK dengan Dot Indikator */}
                        <div className="cell-user-nik">
                          <button
                            type="button"
                            className="btn-user-dot-toggle"
                            aria-label="Toggle accordion karyawan"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleRowAccordion(u.id);
                            }}
                          >
                            {isExpanded ? (
                              <IconDotRed size={18} />
                            ) : (
                              <IconDotBlue size={18} />
                            )}
                          </button>
                          <span className="user-nik-text">
                            {u.employee_id}
                          </span>
                        </div>

                        {/* Kolom 2: Nama & Email */}
                        <div className="cell-user-nama">
                          <strong className="user-nama-text">
                            {u.name}
                          </strong>
                          <span className="user-email-text">
                            {u.email || '-'}
                          </span>
                        </div>

                        {/* Kolom 3: Divisi */}
                        <div className="cell-user-divisi">
                          <span className="user-divisi-text">
                            {u.division?.name || '-'}
                          </span>
                        </div>

                        {/* Kolom 4: Role (Badge Pastel) */}
                        <div className="cell-user-role">
                          <span
                            className={`user-role-badge role-${u.role?.toLowerCase()}`}
                          >
                            {u.role === 'karyawan'
                              ? 'Karyawan'
                              : u.role === 'admin'
                              ? 'Admin'
                              : 'Atasan'}
                          </span>
                        </div>
                      </div>

                      {/* Detail Accordion saat Baris Diklik */}
                      {isExpanded && (
                        <div className="user-expanded-detail">
                          {/* Status */}
                          <div className="user-expanded-info-row">
                            <span className="user-expanded-label">Status</span>
                            <span
                              className={`user-expanded-status-val ${
                                u.is_active ? 'active' : 'inactive'
                              }`}
                            >
                              {u.is_active ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </div>

                          {/* Atasan */}
                          <div className="user-expanded-info-row">
                            <span className="user-expanded-label">Atasan</span>
                            <span className="user-expanded-supervisor-val">
                              {u.supervisor
                                ? `${u.supervisor.name} · ${u.supervisor.employee_id}`
                                : '-'}
                            </span>
                          </div>

                          {/* Aksi & 3 Tombol Pill */}
                          <div className="user-expanded-actions-container">
                            <span className="user-expanded-label">Aksi</span>
                            <div className="user-expanded-buttons-row">
                              <button
                                type="button"
                                className="btn-user-pill-edit"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenEditModal(u);
                                }}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn-user-pill-reset"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleResetPassword(u);
                                }}
                              >
                                Reset Password
                              </button>
                              <button
                                type="button"
                                className={`btn-user-pill-toggle ${
                                  u.is_active ? 'deactivate' : 'activate'
                                }`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleActive(u);
                                }}
                              >
                                {u.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                              </button>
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

        {/* Modal: Tambah Karyawan Baru (6 Input) & Edit Karyawan (5 Input) */}
        {(modalMode === 'create' || modalMode === 'edit') && (
          <div className="modal-backdrop" onClick={closeModal}>
            <div
              className="modal-dialog-user"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-user-header">
                <h4 className="modal-user-title">
                  {modalMode === 'edit'
                    ? 'Edit Karyawan'
                    : 'Tambah Karyawan Baru'}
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

              <form onSubmit={handleFormSubmit}>
                <div className="modal-user-body">
                  {/* 1. Nama Lengkap */}
                  <div className="form-group-field">
                    <label className="field-label-user">Nama Lengkap</label>
                    <input
                      type="text"
                      className="field-input-rounded"
                      placeholder="Nama Lengkap Karyawan"
                      value={formData.name}
                      onChange={(e) =>
                        setFormData({ ...formData, name: e.target.value })
                      }
                      required
                    />
                  </div>

                  {/* 2. Email */}
                  <div className="form-group-field">
                    <label className="field-label-user">Email</label>
                    <input
                      type="email"
                      className="field-input-rounded"
                      placeholder="email@example.com"
                      value={formData.email}
                      onChange={(e) =>
                        setFormData({ ...formData, email: e.target.value })
                      }
                    />
                  </div>

                  {/* 3. Divisi (Dropdown) */}
                  <div className="form-group-field">
                    <label className="field-label-user">Divisi</label>
                    <div className="user-input-select-wrap">
                      <select
                        className="field-input-rounded pr-icon"
                        value={formData.division_id}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            division_id: e.target.value,
                          })
                        }
                        required
                      >
                        <option value="">-- Pilih Divisi --</option>
                        {divisions.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name} ({d.code})
                          </option>
                        ))}
                      </select>
                      <IconChevronDown
                        size={14}
                        className="user-field-icon pointer-events-none"
                      />
                    </div>
                  </div>

                  {/* 4. Tahun Masuk (HANYA saat Tambah Karyawan Baru - 6 Input) */}
                  {modalMode === 'create' && (
                    <div className="form-group-field">
                      <label className="field-label-user">Tahun Masuk</label>
                      <input
                        type="number"
                        min="2000"
                        max={new Date().getFullYear() + 1}
                        className="field-input-rounded"
                        value={formData.join_year}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            join_year: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                  )}

                  {/* 5. Role (Dropdown) */}
                  <div className="form-group-field">
                    <label className="field-label-user">Role</label>
                    <div className="user-input-select-wrap">
                      <select
                        className="field-input-rounded pr-icon"
                        value={formData.role}
                        onChange={(e) =>
                          setFormData({ ...formData, role: e.target.value })
                        }
                        required
                      >
                        <option value="karyawan">Karyawan</option>
                        <option value="atasan">Atasan</option>
                        <option value="admin">Admin</option>
                      </select>
                      <IconChevronDown
                        size={14}
                        className="user-field-icon pointer-events-none"
                      />
                    </div>
                  </div>

                  {/* 6. Atasan/Supervisor (Dropdown) */}
                  <div className="form-group-field">
                    <label className="field-label-user">
                      Atasan/Supervisor
                    </label>
                    <div className="user-input-select-wrap">
                      <select
                        className="field-input-rounded pr-icon"
                        value={formData.supervisor_id}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            supervisor_id: e.target.value,
                          })
                        }
                      >
                        <option value="">Tidak Memiliki Atasan</option>
                        {supervisors
                          .filter(
                            (sup) =>
                              !editingUser || sup.id !== editingUser.id
                          )
                          .map((sup) => (
                            <option key={sup.id} value={sup.id}>
                              {sup.name} ({sup.employee_id})
                            </option>
                          ))}
                      </select>
                      <IconChevronDown
                        size={14}
                        className="user-field-icon pointer-events-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="modal-user-footer">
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

        {/* Modal Tampilan Kredensial Baru */}
        {credentialModal.isOpen && (
          <div className="modal-backdrop">
            <div className="modal-dialog-user">
              <div className="modal-user-header">
                <h4 className="modal-user-title">{credentialModal.title}</h4>
              </div>

              <div className="modal-user-body">
                <p className="cred-instruction-text">
                  {credentialModal.isReset
                    ? 'Password pengguna telah berhasil di-reset dan kredensial baru telah dikirimkan ke email yang terdaftar:'
                    : 'Akun telah berhasil didaftarkan dan informasi login juga telah dikirimkan otomatis ke email karyawan:'}
                </p>

                <div className="credential-display-card">
                  <div className="credential-row">
                    <span>Nomor Karyawan (NIK):</span>
                    <span className="cred-val">
                      {credentialModal.employee_id}
                    </span>
                  </div>
                  <div className="credential-row">
                    <span>Password Sementara:</span>
                    <span className="cred-val">
                      {credentialModal.password}
                    </span>
                  </div>
                </div>

                <div className="credential-warning-box">
                  ⚠️ <strong>PENTING:</strong> Kredensial ini hanya ditampilkan{' '}
                  <strong>satu kali</strong> demi keamanan. Pengguna diwajibkan
                  mengganti password saat login pertama kali.
                </div>
              </div>

              <div className="modal-user-footer">
                <button
                  type="button"
                  className="btn-modal-batal"
                  onClick={() =>
                    copyToClipboard(
                      `Nomor Karyawan: ${credentialModal.employee_id}\nPassword: ${credentialModal.password}`
                    )
                  }
                >
                  Salin
                </button>
                <button
                  type="button"
                  className="btn-modal-simpan"
                  onClick={() =>
                    setCredentialModal({ ...credentialModal, isOpen: false })
                  }
                >
                  Selesai
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
};

export default AdminUserManagementPage;

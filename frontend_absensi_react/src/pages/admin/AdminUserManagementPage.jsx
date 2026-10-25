import { useState, useEffect, useCallback, useMemo, Fragment } from 'react';
import AppLayout from '../../components/AppLayout';
import adminApi from '../../api/admin';
import {
  IconSearch,
  IconChevronDown,
  IconCircleBlue,
  IconCircleRedDown,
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
        {/* Judul Halaman Sesuai manajemen_user_remake_1.png */}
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

        {/* 1. Filter Box: 4 Button Berukuran Sama Simetris */}
        <div className="users-filter-box">
          {/* Button 1: Cari Nama/NIK dengan Magnifying Glass */}
          <div className="users-filter-pill-wrap">
            <input
              type="text"
              className="users-filter-pill-input pr-icon"
              placeholder="Cari Nama/NIK"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <IconSearch
              size={16}
              className="users-filter-pill-icon pointer-events-none"
            />
          </div>

          {/* Button 2: Semua Status dengan Dropdown */}
          <div className="users-filter-pill-wrap">
            <select
              className="users-filter-pill-select"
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
              className="users-filter-pill-icon pointer-events-none"
            />
          </div>

          {/* Button 3: Semua Divisi dengan Dropdown */}
          <div className="users-filter-pill-wrap">
            <select
              className="users-filter-pill-select"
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
              className="users-filter-pill-icon pointer-events-none"
            />
          </div>

          {/* Button 4: Semua Role dengan Dropdown */}
          <div className="users-filter-pill-wrap">
            <select
              className="users-filter-pill-select"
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
              className="users-filter-pill-icon pointer-events-none"
            />
          </div>
        </div>

        {/* 2. Panel Tabel Manajemen Pengguna */}
        <div className="users-table-card">
          {/* Top Banner: Judul & Tombol Tambah Karyawan */}
          <div className="users-panel-banner">
            <span className="users-banner-title">Manajemen Pengguna</span>
            <button
              type="button"
              className="btn-tambah-user-pill"
              onClick={handleOpenCreateModal}
            >
              Tambah Karyawan
            </button>
          </div>

          {/* Tabel 4 Kolom: NIK, Nama & Email, Divisi, Role */}
          <div className="users-table-wrap">
            <table className="remake-users-table">
              <thead>
                <tr>
                  <th className="th-user-nik">NIK</th>
                  <th className="th-user-nama">Nama & Email</th>
                  <th className="th-user-divisi">Divisi</th>
                  <th className="th-user-role">Role</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={4} className="table-empty-cell">
                      Memuat data pengguna...
                    </td>
                  </tr>
                ) : displayedUsers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="table-empty-cell">
                      Tidak ada data karyawan yang cocok dengan filter.
                    </td>
                  </tr>
                ) : (
                  displayedUsers.map((u) => {
                    const isExpanded = expandedRowId === u.id;
                    return (
                      <Fragment key={u.id}>
                        {/* Baris Utama */}
                        <tr
                          className={`user-main-tr ${
                            isExpanded ? 'row-expanded' : ''
                          }`}
                          onClick={() => toggleRowAccordion(u.id)}
                        >
                          {/* Kolom 1: NIK dengan Indikator Circle */}
                          <td className="cell-user-nik">
                            <div className="user-nik-content">
                              <button
                                type="button"
                                className="btn-row-toggle"
                                aria-label="Toggle accordion karyawan"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleRowAccordion(u.id);
                                }}
                              >
                                {isExpanded ? (
                                  <IconCircleRedDown size={16} />
                                ) : (
                                  <IconCircleBlue size={16} />
                                )}
                              </button>
                              <span className="user-nik-text">
                                {u.employee_id}
                              </span>
                            </div>
                          </td>

                          {/* Kolom 2: Nama (Max 10 Char, Scrollable) & Email di Bawah */}
                          <td className="cell-user-nama">
                            <div className="user-nama-content">
                              <div className="user-nama-scroll" title={u.name}>
                                {u.name}
                              </div>
                              <span className="user-email-subtext">
                                {u.email || '-'}
                              </span>
                            </div>
                          </td>

                          {/* Kolom 3: Divisi */}
                          <td className="cell-user-divisi">
                            <span className="user-divisi-text">
                              {u.division?.name || '-'}
                            </span>
                          </td>

                          {/* Kolom 4: Role (Karyawan biru, Admin ungu, Atasan oranye) */}
                          <td className="cell-user-role">
                            <span
                              className={`role-badge-pill role-${u.role?.toLowerCase()}`}
                            >
                              {u.role === 'karyawan'
                                ? 'Karyawan'
                                : u.role === 'admin'
                                ? 'Admin'
                                : 'Atasan'}
                            </span>
                          </td>
                        </tr>

                        {/* Accordion Detail saat Baris Diklik */}
                        {isExpanded && (
                          <tr className="user-accordion-tr">
                            <td colSpan={4} className="user-accordion-td">
                              <div className="user-accordion-panel">
                                {/* Status: Aktif (Hijau) / Nonaktif (Merah) */}
                                <div className="user-accordion-row">
                                  <span className="user-accordion-label">
                                    Status
                                  </span>
                                  <span
                                    className={`user-status-pill ${
                                      u.is_active
                                        ? 'status-aktif'
                                        : 'status-nonaktif'
                                    }`}
                                  >
                                    {u.is_active ? 'Aktif' : 'Nonaktif'}
                                  </span>
                                </div>

                                {/* Atasan: Nama dan NIK di Bawah Nama */}
                                <div className="user-accordion-row">
                                  <span className="user-accordion-label">
                                    Atasan
                                  </span>
                                  <div className="user-supervisor-info">
                                    {u.supervisor ? (
                                      <>
                                        <span className="user-supervisor-name">
                                          {u.supervisor.name}
                                        </span>
                                        <span className="user-supervisor-nik">
                                          {u.supervisor.employee_id}
                                        </span>
                                      </>
                                    ) : (
                                      <span className="user-supervisor-none">
                                        -
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {/* Aksi: Edit, Reset Password, Nonaktifkan */}
                                <div className="user-accordion-row user-actions-row">
                                  <span className="user-accordion-label">
                                    Aksi
                                  </span>
                                  <div className="user-accordion-actions-list">
                                    <button
                                      type="button"
                                      className="btn-user-action-edit"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleOpenEditModal(u);
                                      }}
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      className="btn-user-action-reset"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleResetPassword(u);
                                      }}
                                    >
                                      Reset Password
                                    </button>
                                    <button
                                      type="button"
                                      className={`btn-user-action-toggle ${
                                        u.is_active ? 'off' : 'on'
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
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Paginasi 10 Baris per Halaman */}
          {users.length > 0 && (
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
        </div>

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

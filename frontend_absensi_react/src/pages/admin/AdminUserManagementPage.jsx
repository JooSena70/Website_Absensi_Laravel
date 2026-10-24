import { useState, useEffect, useCallback } from 'react';
import AppLayout from '../../components/AppLayout';
import adminApi from '../../api/admin';
import './AdminUserManagementPage.css';

export const AdminUserManagementPage = () => {
  // State Data
  const [users, setUsers] = useState([]);
  const [divisions, setDivisions] = useState([]);
  const [supervisors, setSupervisors] = useState([]);
  const [loading, setLoading] = useState(false);

  // Filter & Search
  const [search, setSearch] = useState('');
  const [selectedDivision, setSelectedDivision] = useState('');
  const [selectedRole, setSelectedRole] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');

  // Notifikasi Feedback
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // State Modal Form (Create / Edit)
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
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
      showNotification('error', err.response?.data?.message || 'Gagal memuat data user.');
    } finally {
      setLoading(false);
    }
  }, [search, selectedDivision, selectedRole, selectedStatus]);

  useEffect(() => {
    loadMasterData();
  }, [loadMasterData]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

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
    setIsFormModalOpen(true);
  };

  // Handler Buka Modal Edit User
  const handleOpenEditModal = (user) => {
    setEditingUser(user);
    setFormData({
      name: user.name,
      email: user.email || '',
      division_id: user.division_id,
      role: user.role,
      supervisor_id: user.supervisor_id || '',
      join_year: user.join_year,
    });
    setIsFormModalOpen(true);
  };

  // Submit Simpan (Create / Update)
  const handleFormSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingUser) {
        // Update user
        await adminApi.updateUser(editingUser.id, {
          name: formData.name,
          email: formData.email ? formData.email.trim() : null,
          division_id: formData.division_id,
          role: formData.role,
          supervisor_id: formData.supervisor_id || null,
        });

        showNotification('success', `Data user ${formData.name} berhasil diperbarui.`);
        setIsFormModalOpen(false);
        loadUsers();
      } else {
        // Buat user baru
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

        setIsFormModalOpen(false);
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
      showNotification('error', err.response?.data?.message || 'Gagal menyimpan data karyawan.');
    }
  };

  // Handler Reset Password
  const handleResetPassword = async (user) => {
    if (!window.confirm(`Yakin ingin mereset password user ${user.name}?`)) return;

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
      showNotification('error', err.response?.data?.message || 'Gagal mereset password.');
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
        `Akun ${user.name} berhasil di${user.is_active ? 'nonaktifkan' : 'aktifkan'}.`
      );
      loadUsers();
    } catch (err) {
      showNotification('error', err.response?.data?.message || 'Gagal mengubah status akun.');
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    alert('Kredensial berhasil disalin ke papan klip!');
  };

  return (
    <AppLayout title="Manajemen Pengguna & Karyawan">
      <div className="admin-users-container">
        {/* Toolbar Pencarian & Filter */}
        <div className="users-toolbar-card">
          <div className="filters-group">
            <input
              type="text"
              className="user-search-input"
              placeholder="Cari nama atau NIK..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <select
              className="filter-select"
              value={selectedDivision}
              onChange={(e) => setSelectedDivision(e.target.value)}
            >
              <option value="">Semua Divisi</option>
              {divisions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.code})
                </option>
              ))}
            </select>

            <select
              className="filter-select"
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
            >
              <option value="">Semua Role</option>
              <option value="karyawan">Karyawan</option>
              <option value="atasan">Atasan</option>
              <option value="admin">Administrator</option>
            </select>

            <select
              className="filter-select"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
            >
              <option value="">Semua Status</option>
              <option value="1">Aktif</option>
              <option value="0">Nonaktif</option>
            </select>
          </div>

          <button
            type="button"
            className="btn-create-user"
            onClick={handleOpenCreateModal}
          >
            + Tambah Karyawan
          </button>
        </div>

        {/* Notifikasi Feedback */}
        {feedback.message && (
          <div className={`user-alert-feedback ${feedback.type}`}>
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

        {/* Tabel Data Karyawan */}
        <div className="users-table-card">
          <div className="table-responsive-wrapper">
            {loading ? (
              <div className="table-empty-msg">Memuat data pengguna...</div>
            ) : users.length === 0 ? (
              <div className="table-empty-msg">
                Tidak ada data karyawan yang cocok dengan filter.
              </div>
            ) : (
              <table className="users-table">
                <thead>
                  <tr>
                    <th>NIK</th>
                    <th>Nama & Email</th>
                    <th>Divisi</th>
                    <th>Role</th>
                    <th>Atasan Langsung</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <span className="user-emp-badge">{u.employee_id}</span>
                      </td>
                      <td>
                        <div className="user-cell-name">{u.name}</div>
                        <div className="user-cell-email">{u.email || '-'}</div>
                      </td>
                      <td>{u.division?.name || '-'}</td>
                      <td>
                        <span className={`role-badge ${u.role}`}>{u.role}</span>
                      </td>
                      <td>
                        {u.supervisor ? (
                          <div>
                            <strong>{u.supervisor.name}</strong>
                            <div style={{ fontSize: '11px', color: '#64748b' }}>
                              {u.supervisor.employee_id}
                            </div>
                          </div>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>-</span>
                        )}
                      </td>
                      <td>
                        <span className={`status-pill ${u.is_active ? 'active' : 'inactive'}`}>
                          {u.is_active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td>
                        <div className="user-actions">
                          <button
                            type="button"
                            className="btn-act edit"
                            onClick={() => handleOpenEditModal(u)}
                            title="Edit Profil"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn-act reset"
                            onClick={() => handleResetPassword(u)}
                            title="Reset Password"
                          >
                            Reset Password
                          </button>
                          <button
                            type="button"
                            className={`btn-act ${u.is_active ? 'toggle-off' : 'toggle-on'}`}
                            onClick={() => handleToggleActive(u)}
                            title={u.is_active ? 'Nonaktifkan Akun' : 'Aktifkan Akun'}
                          >
                            {u.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Modal Form Tambah / Edit Karyawan */}
        {isFormModalOpen && (
          <div className="user-modal-overlay" onClick={() => setIsFormModalOpen(false)}>
            <div className="user-modal-box" onClick={(e) => e.stopPropagation()}>
              <div className="user-modal-header">
                <h4 className="user-modal-title">
                  {editingUser ? 'Edit Data Karyawan' : 'Tambah Karyawan Baru'}
                </h4>
                <button
                  type="button"
                  className="user-modal-close"
                  onClick={() => setIsFormModalOpen(false)}
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handleFormSubmit}>
                <div className="user-modal-body">
                  {editingUser && (
                    <div className="user-form-group">
                      <label className="user-form-label">Nomor Karyawan (NIK Permanen)</label>
                      <input
                        type="text"
                        className="user-form-input"
                        value={editingUser.employee_id}
                        disabled
                      />
                    </div>
                  )}

                  <div className="user-form-group">
                    <label className="user-form-label">Nama Lengkap</label>
                    <input
                      type="text"
                      className="user-form-input"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Nama lengkap karyawan"
                      required
                    />
                  </div>

                  <div className="user-form-group">
                    <label className="user-form-label">Alamat Email (Opsional)</label>
                    <input
                      type="email"
                      className="user-form-input"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="nama@perusahaan.com"
                    />
                    <div className="user-field-hint">
                      Jika diisi, kredensial akun dan link reset password akan dikirim ke email ini.
                    </div>
                  </div>

                  <div className="user-form-group">
                    <label className="user-form-label">Divisi</label>
                    <select
                      className="user-form-input"
                      value={formData.division_id}
                      onChange={(e) => setFormData({ ...formData, division_id: e.target.value })}
                      required
                    >
                      <option value="">-- Pilih Divisi --</option>
                      {divisions.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  {!editingUser && (
                    <div className="user-form-group">
                      <label className="user-form-label">Tahun Masuk (Join Year)</label>
                      <input
                        type="number"
                        min="2000"
                        max={new Date().getFullYear() + 1}
                        className="user-form-input"
                        value={formData.join_year}
                        onChange={(e) => setFormData({ ...formData, join_year: e.target.value })}
                        required
                      />
                      <div className="user-field-hint">
                        Dipakai untuk penomoran otomatis NIK (KodeDivisi + Tahun + NoUrut).
                      </div>
                    </div>
                  )}

                  <div className="user-form-group">
                    <label className="user-form-label">Role Pengguna</label>
                    <select
                      className="user-form-input"
                      value={formData.role}
                      onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                      required
                    >
                      <option value="karyawan">Karyawan</option>
                      <option value="atasan">Atasan</option>
                      <option value="admin">Administrator</option>
                    </select>
                  </div>

                  {formData.role !== 'admin' && (
                    <div className="user-form-group">
                      <label className="user-form-label">Atasan Langsung (Supervisor)</label>
                      <select
                        className="user-form-input"
                        value={formData.supervisor_id}
                        onChange={(e) => setFormData({ ...formData, supervisor_id: e.target.value })}
                      >
                        <option value="">-- Tidak Memiliki Atasan --</option>
                        {supervisors
                          .filter((sup) => !editingUser || sup.id !== editingUser.id)
                          .map((sup) => (
                            <option key={sup.id} value={sup.id}>
                              {sup.name} ({sup.employee_id})
                            </option>
                          ))}
                      </select>
                    </div>
                  )}
                </div>

                <div className="user-modal-footer">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setIsFormModalOpen(false)}
                  >
                    Batal
                  </button>
                  <button type="submit" className="btn-primary">
                    Simpan
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal Tampilan Kredensial Baru (Tampil Sekali) */}
        {credentialModal.isOpen && (
          <div className="user-modal-overlay">
            <div className="user-modal-box">
              <div className="user-modal-header">
                <h4 className="user-modal-title">{credentialModal.title}</h4>
              </div>

              <div className="user-modal-body">
                <p style={{ margin: '0 0 12px 0', fontSize: '14px', color: '#334155' }}>
                  {credentialModal.isReset
                    ? 'Password pengguna telah berhasil di-reset. Berikan password baru berikut kepada yang bersangkutan:'
                    : 'Akun telah berhasil didaftarkan. Harap serahkan informasi login berikut kepada karyawan:'}
                </p>

                <div className="credential-display-box">
                  <div className="credential-row">
                    <span>Nomor Karyawan (NIK):</span>
                    <span className="cred-val">{credentialModal.employee_id}</span>
                  </div>
                  <div className="credential-row">
                    <span>Password Sementara:</span>
                    <span className="cred-val">{credentialModal.password}</span>
                  </div>
                </div>

                <div className="important-warning">
                  ⚠️ <strong>PENTING:</strong> Kredensial ini hanya ditampilkan <strong>satu kali</strong> demi keamanan. Pengguna diwajibkan mengganti password saat login pertama kali.
                </div>
              </div>

              <div className="user-modal-footer">
                <button
                  type="button"
                  className="btn-copy-cred"
                  onClick={() =>
                    copyToClipboard(
                      `Nomor Karyawan: ${credentialModal.employee_id}\nPassword: ${credentialModal.password}`
                    )
                  }
                >
                  📋 Salin Kredensial
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() =>
                    setCredentialModal({ ...credentialModal, isOpen: false })
                  }
                >
                  Selesai & Tutup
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

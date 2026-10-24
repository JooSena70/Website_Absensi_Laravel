import { useState, useEffect, useCallback } from 'react';
import AppLayout from '../../components/AppLayout';
import adminApi from '../../api/admin';
import './AdminSchedulePage.css';

export const AdminSchedulePage = () => {
  // Filter Bulan (Default: Bulan ini YYYY-MM)
  const currentMonthStr = new Date().toISOString().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);
  const [selectedDivision, setSelectedDivision] = useState('');
  const [selectedUserFilter, setSelectedUserFilter] = useState('');

  // Data State
  const [schedules, setSchedules] = useState([]);
  const [divisions, setDivisions] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState('');

  // Modal State
  const [modalMode, setModalMode] = useState(null); // 'single' | 'bulk'

  // Form State: Single Assign
  const [singleForm, setSingleForm] = useState({
    user_id: '',
    date: new Date().toISOString().slice(0, 10),
    shift_id: '',
  });

  // Form State: Bulk Assign
  const [bulkForm, setBulkForm] = useState({
    shift_id: '',
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date().toISOString().slice(0, 10),
    weekdays_only: true,
    user_ids: [],
  });

  const showMsg = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 5000);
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
      if (selectedUserFilter) params.user_id = selectedUserFilter;

      const res = await adminApi.getSchedules(params);
      setSchedules(res.data?.data || []);
    } catch (err) {
      showMsg('Gagal memuat daftar jadwal: ' + (err.response?.data?.message || err.message));
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedDivision, selectedUserFilter]);

  useEffect(() => {
    loadMaster();
  }, [loadMaster]);

  useEffect(() => {
    loadSchedules();
  }, [loadSchedules]);

  // Submit Single Assign
  const handleSingleSubmit = async (e) => {
    e.preventDefault();
    try {
      await adminApi.createSchedule(singleForm);
      showMsg('Jadwal berhasil ditetapkan.');
      setModalMode(null);
      loadSchedules();
    } catch (err) {
      showMsg(err.response?.data?.message || 'Gagal menetapkan jadwal.');
    }
  };

  // Submit Bulk Assign
  const handleBulkSubmit = async (e) => {
    e.preventDefault();
    if (bulkForm.user_ids.length === 0) {
      alert('Pilih minimal satu karyawan.');
      return;
    }

    try {
      const res = await adminApi.bulkCreateSchedules(bulkForm);
      showMsg(res.data?.message || 'Penjadwalan massal berhasil disimpan.');
      setModalMode(null);
      loadSchedules();
    } catch (err) {
      showMsg(err.response?.data?.message || 'Gagal memproses bulk assign.');
    }
  };

  // Hapus Jadwal
  const handleDeleteSchedule = async (id) => {
    if (!window.confirm('Yakin ingin menghapus jadwal ini?')) return;
    try {
      await adminApi.deleteSchedule(id);
      showMsg('Jadwal berhasil dihapus.');
      loadSchedules();
    } catch (err) {
      showMsg(err.response?.data?.message || 'Gagal menghapus jadwal.');
    }
  };

  // Checklist helper untuk Bulk Assign
  const toggleSelectAllUsers = (checked) => {
    if (checked) {
      setBulkForm({ ...bulkForm, user_ids: users.map((u) => u.id) });
    } else {
      setBulkForm({ ...bulkForm, user_ids: [] });
    }
  };

  const toggleUserInBulk = (userId) => {
    const exists = bulkForm.user_ids.includes(userId);
    if (exists) {
      setBulkForm({
        ...bulkForm,
        user_ids: bulkForm.user_ids.filter((id) => id !== userId),
      });
    } else {
      setBulkForm({ ...bulkForm, user_ids: [...bulkForm.user_ids, userId] });
    }
  };

  return (
    <AppLayout title="Penjadwalan Shift Karyawan">
      <div className="schedule-container">
        {/* Toolbar & Filter */}
        <div className="schedule-toolbar">
          <div className="schedule-filters">
            <label className="schedule-label">Bulan:</label>
            <input
              type="month"
              className="schedule-input"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
            />

            <select
              className="schedule-select"
              value={selectedDivision}
              onChange={(e) => setSelectedDivision(e.target.value)}
            >
              <option value="">Semua Divisi</option>
              {divisions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>

            <select
              className="schedule-select"
              value={selectedUserFilter}
              onChange={(e) => setSelectedUserFilter(e.target.value)}
            >
              <option value="">Semua Karyawan</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.employee_id})
                </option>
              ))}
            </select>
          </div>

          <div className="schedule-actions">
            <button
              type="button"
              className="schedule-btn"
              onClick={() => {
                setSingleForm({
                  user_id: users[0]?.id || '',
                  date: new Date().toISOString().slice(0, 10),
                  shift_id: shifts[0]?.id || '',
                });
                setModalMode('single');
              }}
            >
              + Jadwal Tunggal
            </button>
            <button
              type="button"
              className="schedule-btn primary"
              onClick={() => {
                setBulkForm({
                  shift_id: shifts[0]?.id || '',
                  start_date: new Date().toISOString().slice(0, 10),
                  end_date: new Date().toISOString().slice(0, 10),
                  weekdays_only: true,
                  user_ids: users.map((u) => u.id),
                });
                setModalMode('bulk');
              }}
            >
              + Bulk Assign (Massal)
            </button>
          </div>
        </div>

        {/* Notifikasi */}
        {feedback && <div className="schedule-alert">{feedback}</div>}

        {/* Tabel Jadwal */}
        <div className="schedule-table-wrap">
          {loading ? (
            <div style={{ padding: '20px', textAlign: 'center' }}>Memuat data jadwal...</div>
          ) : schedules.length === 0 ? (
            <div style={{ padding: '20px', textAlign: 'center' }}>
              Tidak ada jadwal shift pada filter bulan ini.
            </div>
          ) : (
            <table className="schedule-table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>NIK</th>
                  <th>Nama Karyawan</th>
                  <th>Divisi</th>
                  <th>Shift Kerja</th>
                  <th>Jam Kerja</th>
                  <th>Status Absen</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {schedules.map((sc) => (
                  <tr key={sc.id}>
                    <td><strong>{sc.date}</strong></td>
                    <td>{sc.user?.employee_id}</td>
                    <td>{sc.user?.name}</td>
                    <td>{sc.user?.division?.name || '-'}</td>
                    <td><strong>{sc.shift?.name}</strong></td>
                    <td>
                      {sc.shift?.start_time?.slice(0, 5)} - {sc.shift?.end_time?.slice(0, 5)}
                    </td>
                    <td>
                      {sc.attendance ? (
                        <span>Sudah Absen ({sc.attendance.status})</span>
                      ) : (
                        <span>Belum Absen</span>
                      )}
                    </td>
                    <td>
                      {!sc.attendance ? (
                        <button
                          type="button"
                          className="schedule-btn danger"
                          onClick={() => handleDeleteSchedule(sc.id)}
                        >
                          Hapus
                        </button>
                      ) : (
                        <span style={{ fontSize: '11px', color: '#999' }}>Terkunci</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Modal: Jadwal Tunggal */}
        {modalMode === 'single' && (
          <div className="schedule-modal-overlay" onClick={() => setModalMode(null)}>
            <div className="schedule-modal" onClick={(e) => e.stopPropagation()}>
              <div className="schedule-modal-header">
                <strong>Penetapan Jadwal Tunggal</strong>
                <button type="button" className="schedule-btn" onClick={() => setModalMode(null)}>
                  X
                </button>
              </div>

              <form onSubmit={handleSingleSubmit}>
                <div className="schedule-form-group">
                  <label className="schedule-label">Karyawan:</label>
                  <select
                    className="schedule-select"
                    style={{ width: '100%' }}
                    value={singleForm.user_id}
                    onChange={(e) => setSingleForm({ ...singleForm, user_id: e.target.value })}
                    required
                  >
                    <option value="">-- Pilih Karyawan --</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.employee_id})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="schedule-form-group">
                  <label className="schedule-label">Tanggal:</label>
                  <input
                    type="date"
                    className="schedule-input"
                    style={{ width: '100%', boxSizing: 'border-box' }}
                    value={singleForm.date}
                    onChange={(e) => setSingleForm({ ...singleForm, date: e.target.value })}
                    required
                  />
                </div>

                <div className="schedule-form-group">
                  <label className="schedule-label">Shift:</label>
                  <select
                    className="schedule-select"
                    style={{ width: '100%' }}
                    value={singleForm.shift_id}
                    onChange={(e) => setSingleForm({ ...singleForm, shift_id: e.target.value })}
                    required
                  >
                    <option value="">-- Pilih Shift --</option>
                    {shifts.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.start_time?.slice(0, 5)} - {s.end_time?.slice(0, 5)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="schedule-modal-footer">
                  <button type="button" className="schedule-btn" onClick={() => setModalMode(null)}>
                    Batal
                  </button>
                  <button type="submit" className="schedule-btn primary">
                    Simpan Jadwal
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: Bulk Assign (Massal) */}
        {modalMode === 'bulk' && (
          <div className="schedule-modal-overlay" onClick={() => setModalMode(null)}>
            <div className="schedule-modal" onClick={(e) => e.stopPropagation()}>
              <div className="schedule-modal-header">
                <strong>Bulk Assign Jadwal Massal</strong>
                <button type="button" className="schedule-btn" onClick={() => setModalMode(null)}>
                  X
                </button>
              </div>

              <form onSubmit={handleBulkSubmit}>
                <div className="schedule-form-group">
                  <label className="schedule-label">Shift Kerja:</label>
                  <select
                    className="schedule-select"
                    style={{ width: '100%' }}
                    value={bulkForm.shift_id}
                    onChange={(e) => setBulkForm({ ...bulkForm, shift_id: e.target.value })}
                    required
                  >
                    <option value="">-- Pilih Shift --</option>
                    {shifts.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.start_time?.slice(0, 5)} - {s.end_time?.slice(0, 5)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="schedule-form-group">
                  <label className="schedule-label">Rentang Tanggal:</label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="date"
                      className="schedule-input"
                      style={{ width: '50%' }}
                      value={bulkForm.start_date}
                      onChange={(e) => setBulkForm({ ...bulkForm, start_date: e.target.value })}
                      required
                    />
                    <input
                      type="date"
                      className="schedule-input"
                      style={{ width: '50%' }}
                      value={bulkForm.end_date}
                      onChange={(e) => setBulkForm({ ...bulkForm, end_date: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="schedule-form-group">
                  <label className="schedule-checkbox-row">
                    <input
                      type="checkbox"
                      checked={bulkForm.weekdays_only}
                      onChange={(e) => setBulkForm({ ...bulkForm, weekdays_only: e.target.checked })}
                    />
                    Hanya Hari Kerja (Senin - Jumat, lewati Sabtu & Minggu)
                  </label>
                </div>

                <div className="schedule-form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <label className="schedule-label">Pilih Karyawan ({bulkForm.user_ids.length} dipilih):</label>
                    <label className="schedule-checkbox-row">
                      <input
                        type="checkbox"
                        checked={bulkForm.user_ids.length === users.length && users.length > 0}
                        onChange={(e) => toggleSelectAllUsers(e.target.checked)}
                      />
                      Pilih Semua
                    </label>
                  </div>

                  <div className="schedule-user-checklist">
                    {users.map((u) => (
                      <label key={u.id} className="schedule-checkbox-row">
                        <input
                          type="checkbox"
                          checked={bulkForm.user_ids.includes(u.id)}
                          onChange={() => toggleUserInBulk(u.id)}
                        />
                        {u.name} ({u.employee_id}) - {u.division?.name || 'No Divisi'}
                      </label>
                    ))}
                  </div>
                </div>

                <div className="schedule-modal-footer">
                  <button type="button" className="schedule-btn" onClick={() => setModalMode(null)}>
                    Batal
                  </button>
                  <button type="submit" className="schedule-btn primary">
                    Terapkan Jadwal Massal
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

import { useState } from 'react';
import adminApi from '../api/admin';

export const AttendanceCorrectionModal = ({ item, onClose, onSuccess }) => {
  const [newStatus, setNewStatus] = useState(item?.status || 'hadir');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!item) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      setErrorMsg('Alasan koreksi status wajib diisi.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      await adminApi.correctAttendance(item.id, {
        status: newStatus,
        reason: reason.trim(),
        note: note.trim() || undefined,
      });

      onSuccess(`Status absensi ${item.user?.name} berhasil dikoreksi.`);
      onClose();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Gagal menyimpan koreksi absensi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content-medium" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header-row">
          <h3 className="modal-title">Koreksi Absensi Karyawan</h3>
          <button type="button" className="btn-close-modal" onClick={onClose}>
            Tutup [X]
          </button>
        </div>

        <form onSubmit={handleSubmit} className="correction-form">
          <div className="correction-info-box">
            <div>Karyawan: <strong>{item.user?.name} ({item.user?.employee_id})</strong></div>
            <div>Tanggal: <strong>{item.date}</strong></div>
            <div>Status Saat Ini: <strong className="status-text-highlight">{item.status}</strong></div>
          </div>

          {errorMsg && <div className="alert-box-error">{errorMsg}</div>}

          <div className="form-group-field">
            <label className="form-label-bold">Status Baru *</label>
            <select
              className="filter-select"
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
            >
              <option value="hadir">Hadir Tepat Waktu</option>
              <option value="telat">Telat</option>
              <option value="alpa">Alpa</option>
              <option value="izin">Izin</option>
              <option value="sakit">Sakit</option>
              <option value="cuti">Cuti</option>
            </select>
          </div>

          <div className="form-group-field">
            <label className="form-label-bold">Alasan Koreksi (Wajib) *</label>
            <textarea
              className="filter-input"
              rows="3"
              placeholder="Contoh: Ada surat dokter, dinas luar kota..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
            />
          </div>

          <div className="form-group-field">
            <label className="form-label-bold">Catatan Tambahan (Opsional)</label>
            <input
              type="text"
              className="filter-input"
              placeholder="Catatan internal..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="modal-action-footer">
            <button type="button" className="btn-action-small" onClick={onClose}>
              Batal
            </button>
            <button type="submit" className="btn-filter-action" disabled={submitting}>
              {submitting ? 'Menyimpan...' : 'Simpan Koreksi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AttendanceCorrectionModal;

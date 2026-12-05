import { useState } from 'react';
import adminApi from '../api/admin';
import { IconCircleClose, IconChevronDown } from './Icons';

export const AttendanceCorrectionModal = ({ item, onClose, onSuccess }) => {
  const [newStatus, setNewStatus] = useState(item?.status || 'hadir');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!item) return null;

  const formatDisplayDate = (d) => {
    if (!d) return '-';
    try {
      const raw = d.includes('T') ? d.split('T')[0] : d;
      const [year, month, day] = raw.split('-');
      if (year && month && day) return `${day}-${month}-${year}`;
      return raw;
    } catch {
      return d;
    }
  };

  const formatStatusDisplay = (status) => {
    if (!status) return '-';
    const map = {
      hadir: 'Tepat Waktu',
      telat: 'Telat',
      belum_absen: 'Belum Absen',
      alpha: 'Alpha',
      alpa: 'Alpa',
      izin: 'Izin',
      sakit: 'Sakit',
      cuti: 'Cuti',
    };
    return map[status.toLowerCase()] || status;
  };

  const isCurrentLate = item.late_minutes > 0 || item.status === 'telat';
  const isCurrentOnTime = item.status === 'hadir' && (!item.late_minutes || item.late_minutes === 0);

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
    <div className="correction-backdrop-overlay" onClick={onClose}>
      <div className="correction-modal-card" onClick={(e) => e.stopPropagation()}>
        {/* Header Modal */}
        <div className="correction-modal-header">
          <div className="correction-header-left">
            <h3 className="correction-modal-title">Koreksi Presensi</h3>
            <span className="correction-modal-subtitle">{item.user?.name || '-'}</span>
          </div>
          <button
            type="button"
            className="btn-modal-close"
            onClick={onClose}
            aria-label="Tutup formulir koreksi"
          >
            <IconCircleClose size={18} />
          </button>
        </div>

        {/* Card 1: Ringkasan Informasi Presensi Saat Ini (Pastel Blue) */}
        <div className="correction-info-card">
          <div className="correction-info-title">Informasi Presensi Saat Ini</div>
          <div className="correction-info-grid">
            {/* Tanggal & Status Saat Ini */}
            <div className="correction-grid-item">
              <span className="correction-item-label">Tanggal</span>
              <strong className="correction-item-val">{formatDisplayDate(item.date)}</strong>
            </div>
            <div className="correction-grid-item item-right">
              <span className="correction-item-label">Status Saat Ini</span>
              <strong
                className={`correction-item-val ${
                  isCurrentLate
                    ? 'val-status-late'
                    : isCurrentOnTime
                    ? 'val-status-ontime'
                    : ''
                }`}
              >
                {formatStatusDisplay(item.status)}
              </strong>
            </div>

            {/* Karyawan & NIP */}
            <div className="correction-grid-item">
              <span className="correction-item-label">Karyawan</span>
              <strong className="correction-item-val">{item.user?.name || '-'}</strong>
            </div>
            <div className="correction-grid-item item-right">
              <span className="correction-item-label">NIP / NIK</span>
              <strong className="correction-item-val">{item.user?.employee_id || '-'}</strong>
            </div>
          </div>
        </div>

        {/* Card 2: Formulir Koreksi Status */}
        <form onSubmit={handleSubmit} className="correction-form-card">
          <div className="correction-form-title">Formulir Perubahan</div>

          {errorMsg && <div className="form-alert-error">{errorMsg}</div>}

          {/* Field Status Baru */}
          <div className="form-group-item">
            <label className="form-field-label">
              Status Baru <span className="form-required-asterisk">*</span>
            </label>
            <div className="form-input-control-wrap">
              <select
                className="form-select-control"
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
              >
                <option value="hadir">Tepat Waktu</option>
                <option value="telat">Telat</option>
                <option value="alpa">Alpa</option>
                <option value="izin">Izin</option>
                <option value="sakit">Sakit</option>
                <option value="cuti">Cuti</option>
              </select>
              <IconChevronDown size={14} className="form-select-icon pointer-events-none" />
            </div>
          </div>

          {/* Field Alasan Koreksi */}
          <div className="form-group-item">
            <label className="form-field-label">
              Alasan Koreksi <span className="form-required-asterisk">*</span>
            </label>
            <input
              type="text"
              className="form-text-control"
              placeholder="Contoh: Ada kendala teknis perangkat"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
            />
          </div>

          {/* Field Catatan Tambahan */}
          <div className="form-group-item">
            <label className="form-field-label">Catatan Tambahan (Opsional)</label>
            <input
              type="text"
              className="form-text-control"
              placeholder="Tambahkan rincian bila diperlukan"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          {/* Tombol Aksi Bawah Simetris */}
          <div className="correction-action-row">
            <button
              type="button"
              className="btn-cancel-action"
              onClick={onClose}
              disabled={submitting}
            >
              Batal
            </button>
            <button
              type="submit"
              className="btn-submit-action"
              disabled={submitting}
            >
              {submitting ? 'Menyimpan...' : 'Simpan Koreksi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AttendanceCorrectionModal;

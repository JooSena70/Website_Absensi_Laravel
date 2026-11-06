import { useState } from 'react';
import adminApi from '../api/admin';
import { IconClose, IconChevronDown } from './Icons';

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
      alpa: 'Alpa',
      izin: 'Izin',
      sakit: 'Sakit',
      cuti: 'Cuti',
    };
    return map[status.toLowerCase()] || status;
  };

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
        {/* Banner Header Biru */}
        <div className="modal-header-blue">
          <h3 className="modal-title-white">Koreksi Presensi Karyawan</h3>
          <button
            type="button"
            className="btn-close-white"
            onClick={onClose}
            aria-label="Tutup modal"
          >
            <IconClose size={20} />
          </button>
        </div>

        {/* Konten Form */}
        <div className="correction-modal-body">
          {/* Kotak Ringkasan Info Karyawan */}
          <div className="correction-info-card">
            <div className="correction-info-line">
              <span>Karyawan: </span>
              <strong>{item.user?.name} ({item.user?.employee_id})</strong>
            </div>
            <div className="correction-info-line">
              <span>Tanggal: </span>
              <strong>{formatDisplayDate(item.date)}</strong>
            </div>
            <div className="correction-info-line">
              <span>Status Saat Ini: </span>
              <strong>{formatStatusDisplay(item.status)}</strong>
            </div>
          </div>

          {errorMsg && <div className="alert-box-error">{errorMsg}</div>}

          <form onSubmit={handleSubmit} className="correction-form-fields">
            {/* Field Status Baru */}
            <div className="form-field-group">
              <label className="form-label-bold">Status Baru</label>
              <div className="form-input-pill-wrap">
                <select
                  className="form-input-rounded"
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
                <IconChevronDown size={14} className="form-icon-select pointer-events-none" />
              </div>
            </div>

            {/* Field Alasan Koreksi */}
            <div className="form-field-group">
              <label className="form-label-bold">Alasan Koreksi</label>
              <input
                type="text"
                className="form-input-rounded"
                placeholder=""
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              />
            </div>

            {/* Field Catatan Tambahan */}
            <div className="form-field-group">
              <label className="form-label-bold">Catatan Tambahan</label>
              <input
                type="text"
                className="form-input-rounded"
                placeholder=""
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            {/* Tombol Aksi Bawah */}
            <div className="correction-buttons-row">
              <button
                type="button"
                className="btn-pill-cancel"
                onClick={onClose}
              >
                Batal
              </button>
              <button
                type="submit"
                className="btn-pill-save"
                disabled={submitting}
              >
                {submitting ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default AttendanceCorrectionModal;

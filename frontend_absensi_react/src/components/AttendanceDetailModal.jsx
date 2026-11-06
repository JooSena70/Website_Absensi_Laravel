import { useState, useEffect } from 'react';
import attendanceApi from '../api/attendance';
import LocationMap from './LocationMap';
import { IconClose } from './Icons';

export const AttendanceDetailModal = ({ item, onClose }) => {
  const [photoBlobUrl, setPhotoBlobUrl] = useState(null);
  const [loadingPhoto, setLoadingPhoto] = useState(false);

  // Ambil blob foto selfie
  useEffect(() => {
    let active = true;
    if (!item || !item.id || ['alpa', 'izin', 'sakit', 'cuti'].includes(item.status)) {
      return;
    }

    setLoadingPhoto(true);
    attendanceApi
      .getPhotoBlob(item.id)
      .then((res) => {
        if (active) {
          const url = URL.createObjectURL(res.data);
          setPhotoBlobUrl(url);
        }
      })
      .catch((err) => {
        console.error('Gagal mengambil foto selfie:', err);
        if (active) setPhotoBlobUrl(null);
      })
      .finally(() => {
        if (active) setLoadingPhoto(false);
      });

    return () => {
      active = false;
      if (photoBlobUrl) {
        URL.revokeObjectURL(photoBlobUrl);
      }
    };
  }, [item]);

  if (!item) return null;

  const officeLoc = item.office_location || item.officeLocation;
  const distanceVal = item.distance_m ?? item.distance_meters;
  const accuracyVal = item.accuracy_m ?? item.gps_accuracy;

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

  const isLate = item.late_minutes > 0 || item.status === 'telat';
  const statusDisplay = item.status === 'hadir'
    ? (item.late_minutes > 0 ? `Telat (${item.late_minutes} menit)` : 'Tepat Waktu')
    : item.status === 'telat'
    ? `Telat (${item.late_minutes || 0} menit)`
    : (item.status ? item.status.toUpperCase() : '-');

  const checkInFormatted = item.checked_in_at
    ? new Date(item.checked_in_at).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }).replace(/\./g, ':')
    : '-';

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content-large" onClick={(e) => e.stopPropagation()}>
        {/* Banner Header Biru */}
        <div className="modal-header-blue">
          <h3 className="modal-title-white">
            Detail Presensi : {item.user?.name || '-'}
          </h3>
          <button
            type="button"
            className="btn-close-white"
            onClick={onClose}
            aria-label="Tutup modal"
          >
            <IconClose size={20} />
          </button>
        </div>

        {/* Konten Scrollable */}
        <div className="modal-detail-body">
          <div className="modal-detail-grid">
            {/* Kolom Kiri: Informasi Presensi & Foto Selfie */}
            <div className="modal-detail-col-left">
              {/* Kartu Informasi Presensi */}
              <div className="detail-card-soft-blue">
                <div className="detail-card-title">Informasi Presensi</div>
                <div className="detail-card-divider" />
                <div className="detail-info-list">
                  <div className="detail-info-row">
                    <span className="info-label">Tanggal :</span>
                    <strong className="info-value">{formatDisplayDate(item.date)}</strong>
                  </div>
                  <div className="detail-info-row">
                    <span className="info-label">Waktu Check In :</span>
                    <strong className="info-value">{checkInFormatted}</strong>
                  </div>
                  <div className="detail-info-row">
                    <span className="info-label">Shift :</span>
                    <strong className="info-value">{item.schedule?.shift?.name || '-'}</strong>
                  </div>
                  <div className="detail-info-row">
                    <span className="info-label">Status :</span>
                    <strong className={`info-value ${isLate ? 'text-status-late' : 'text-status-ontime'}`}>
                      {statusDisplay}
                    </strong>
                  </div>
                  <div className="detail-info-row">
                    <span className="info-label">Jarak :</span>
                    <strong className="info-value">
                      {distanceVal != null ? `${Math.round(distanceVal)} Meter` : '-'}
                    </strong>
                  </div>
                  <div className="detail-info-row">
                    <span className="info-label">Akurasi GPS :</span>
                    <strong className="info-value">
                      {accuracyVal != null ? `\u00B1${Math.round(accuracyVal)} m` : '-'}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Kartu Foto Selfie Verifikasi */}
              <div className="detail-card-soft-blue">
                <div className="detail-card-title">Foto Selfie Verifikasi</div>
                <div className="detail-card-divider" />
                <div className="detail-photo-frame">
                  {loadingPhoto ? (
                    <div className="photo-placeholder-text">Memuat foto selfie...</div>
                  ) : photoBlobUrl ? (
                    <img
                      src={photoBlobUrl}
                      alt="Selfie Absensi"
                      className="selfie-modal-image"
                    />
                  ) : (
                    <div className="photo-placeholder-text">Tidak ada foto selfie tersimpan.</div>
                  )}
                </div>
              </div>
            </div>

            {/* Kolom Kanan: Titik GPS (Di desktop di kanan, di mobile di bawah) */}
            <div className="modal-detail-col-right">
              <div className="detail-card-soft-gray">
                <div className="detail-card-title">Titik GPS:</div>
                <div className="detail-card-divider" />
                <LocationMap
                  attendanceLat={item.latitude}
                  attendanceLng={item.longitude}
                  employeeName={item.user?.name}
                  officeLat={officeLoc?.latitude}
                  officeLng={officeLoc?.longitude}
                  officeName={officeLoc?.name}
                  officeRadius={officeLoc?.radius_m || 50}
                  distanceMeters={distanceVal}
                  accuracy={accuracyVal}
                />
              </div>

              {/* Audit Trail Koreksi Manual (Bila Ada) */}
              {item.corrections && item.corrections.length > 0 && (
                <div className="detail-card-soft-gray mt-12">
                  <div className="detail-card-title">Audit Trail Koreksi Admin</div>
                  <div className="detail-card-divider" />
                  {item.corrections.map((corr) => (
                    <div key={corr.id} className="correction-audit-item">
                      <strong>{corr.admin?.name || 'Admin'}</strong> mengubah status dari{' '}
                      <em>{corr.old_status || corr.previous_status || 'Awal'}</em> ke <em>{corr.new_status}</em>.
                      <br />
                      Alasan: &ldquo;{corr.reason}&rdquo;
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AttendanceDetailModal;

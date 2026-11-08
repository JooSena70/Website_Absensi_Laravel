import { useState, useEffect } from 'react';
import attendanceApi from '../api/attendance';
import LocationMap from './LocationMap';
import { IconCircleClose, IconCamera, IconLocationPinOutline } from './Icons';
import './AttendanceDetailModal.css';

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

  const hasAttendanceCoord = item.latitude !== null && item.latitude !== undefined && item.longitude !== null && item.longitude !== undefined;
  const hasOfficeCoord = officeLoc?.latitude !== null && officeLoc?.latitude !== undefined && officeLoc?.longitude !== null && officeLoc?.longitude !== undefined;

  const googleMapsUrl = hasAttendanceCoord
    ? `https://www.google.com/maps?q=${item.latitude},${item.longitude}`
    : hasOfficeCoord
    ? `https://www.google.com/maps?q=${officeLoc.latitude},${officeLoc.longitude}`
    : '#';

  return (
    <div className="modal-backdrop-overlay" onClick={onClose}>
      <div className="detail-modal-card" onClick={(e) => e.stopPropagation()}>
        {/* Header Modal */}
        <div className="detail-modal-header">
          <div className="detail-header-left">
            <h3 className="detail-modal-title">Detail Presensi</h3>
            <span className="detail-modal-subtitle">{item.user?.name || '-'}</span>
          </div>
          <button
            type="button"
            className="btn-modal-close"
            onClick={onClose}
            aria-label="Tutup detail presensi"
          >
            <IconCircleClose size={18} />
          </button>
        </div>

        {/* Card 1: Informasi Presensi (Pastel Blue) */}
        <div className="detail-info-card">
          <div className="detail-info-title">Informasi Presensi</div>
          <div className="detail-info-grid">
            {/* Tanggal & Shift */}
            <div className="detail-grid-item">
              <span className="detail-item-label">Tanggal</span>
              <strong className="detail-item-val">{formatDisplayDate(item.date)}</strong>
            </div>
            <div className="detail-grid-item item-right">
              <span className="detail-item-label">Shift</span>
              <strong className="detail-item-val">{item.schedule?.shift?.name || '-'}</strong>
            </div>

            {/* Check In & Status */}
            <div className="detail-grid-item">
              <span className="detail-item-label">Check In</span>
              <strong className="detail-item-val">{checkInFormatted}</strong>
            </div>
            <div className="detail-grid-item item-right">
              <span className="detail-item-label">Status</span>
              <strong className={`detail-item-val ${isLate ? 'val-status-late' : 'val-status-ontime'}`}>
                {statusDisplay}
              </strong>
            </div>

            {/* Jarak & Akurasi GPS */}
            <div className="detail-grid-item">
              <span className="detail-item-label">Jarak</span>
              <strong className="detail-item-val">
                {distanceVal != null ? `${Math.round(distanceVal)} Meter` : '-'}
              </strong>
            </div>
            <div className="detail-grid-item item-right">
              <span className="detail-item-label">Akurasi GPS</span>
              <strong className="detail-item-val">
                {accuracyVal != null ? `\u00B1${Math.round(accuracyVal)} m` : '-'}
              </strong>
            </div>
          </div>
        </div>

        {/* Card 2: Foto Selfie Verifikasi */}
        <div className="detail-section-card">
          <div className="detail-section-title">Foto Selfie Verifikasi</div>
          <div className="detail-media-frame">
            {loadingPhoto ? (
              <div className="placeholder-loading-text">Memuat foto selfie...</div>
            ) : photoBlobUrl ? (
              <img
                src={photoBlobUrl}
                alt="Selfie Absensi"
                className="detail-selfie-image"
              />
            ) : (
              <div className="detail-media-placeholder">
                <IconCamera size={36} color="#64748b" />
              </div>
            )}
          </div>
        </div>

        {/* Card 3: Titik GPS */}
        <div className="detail-section-card">
          <div className="detail-section-title">Titik GPS</div>
          <div className="detail-gps-frame">
            {hasAttendanceCoord || hasOfficeCoord ? (
              <LocationMap
                attendanceLat={item.latitude}
                attendanceLng={item.longitude}
                employeeName={item.user?.name}
                officeLat={officeLoc?.latitude}
                officeLng={officeLoc?.longitude}
                officeName={officeLoc?.name}
                officeRadius={officeLoc?.radius_m || 150}
                distanceMeters={distanceVal}
                accuracy={accuracyVal}
                hideLegend={true}
              />
            ) : (
              <div className="detail-media-placeholder">
                <IconLocationPinOutline size={36} color="#64748b" />
              </div>
            )}
          </div>

          <div className="gps-radius-text">
            Kantor radius ({officeLoc?.radius_m || 150}m)
          </div>

          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-open-google-maps"
          >
            Buka Google Maps
          </a>
        </div>

        {/* Card 4: Audit Trail Koreksi Manual (Bila Ada) */}
        {item.corrections && item.corrections.length > 0 && (
          <div className="detail-audit-card">
            <div className="detail-section-title">Audit Trail Koreksi Admin</div>
            {item.corrections.map((corr) => (
              <div key={corr.id} className="correction-audit-entry">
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
  );
};

export default AttendanceDetailModal;

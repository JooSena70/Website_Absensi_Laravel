import { useState, useEffect } from 'react';
import attendanceApi from '../api/attendance';
import LocationMap from './LocationMap';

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

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content-large" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header-row">
          <h3 className="modal-title">
            Detail Presensi: {item.user?.name} ({item.user?.employee_id})
          </h3>
          <button type="button" className="btn-close-modal" onClick={onClose}>
            Tutup [X]
          </button>
        </div>

        <div className="modal-body-grid">
          {/* Kolom Kiri: Informasi Presensi & Foto Selfie */}
          <div className="modal-detail-col-left">
            <div className="detail-section-box">
              <div className="detail-section-title">Informasi Presensi</div>
              <div className="detail-item-row">
                <span>Tanggal:</span>
                <strong>{item.date}</strong>
              </div>
              <div className="detail-item-row">
                <span>Waktu Check-In:</span>
                <strong>
                  {item.checked_in_at
                    ? new Date(item.checked_in_at).toLocaleTimeString('id-ID')
                    : '-'}
                </strong>
              </div>
              <div className="detail-item-row">
                <span>Shift:</span>
                <strong>{item.schedule?.shift?.name || '-'}</strong>
              </div>
              <div className="detail-item-row">
                <span>Status:</span>
                <span className={`badge badge-${item.status}`}>{item.status}</span>
              </div>
              {item.late_minutes > 0 && (
                <div className="detail-item-row">
                  <span>Keterlambatan:</span>
                  <strong>{item.late_minutes} Menit</strong>
                </div>
              )}
              <div className="detail-item-row">
                <span>Jarak ke Kantor:</span>
                <strong>
                  {distanceVal != null ? `${Math.round(distanceVal)} Meter` : '-'}
                </strong>
              </div>
              <div className="detail-item-row">
                <span>Akurasi GPS:</span>
                <strong>
                  {accuracyVal != null ? `\u00B1${Math.round(accuracyVal)} Meter` : '-'}
                </strong>
              </div>
            </div>

            {/* Foto Selfie */}
            <div className="detail-section-box">
              <div className="detail-section-title">Foto Selfie Verifikasi</div>
              {loadingPhoto ? (
                <div className="no-photo-box">Memuat foto selfie...</div>
              ) : photoBlobUrl ? (
                <img
                  src={photoBlobUrl}
                  alt="Selfie Absensi"
                  className="selfie-image-preview"
                />
              ) : (
                <div className="no-photo-box">Tidak ada foto selfie tersimpan.</div>
              )}
            </div>
          </div>

          {/* Kolom Kanan: Peta GPS (Tahap F10) */}
          <div className="detail-section-box">
            <div className="detail-section-title">Peta Titik Lokasi Presensi</div>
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
        </div>

        {/* Audit Trail Koreksi Manual (Bila Ada) */}
        {item.corrections && item.corrections.length > 0 && (
          <div className="detail-section-box">
            <div className="detail-section-title">Audit Trail Koreksi Admin</div>
            {item.corrections.map((corr) => (
              <div key={corr.id} className="correction-log-item">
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

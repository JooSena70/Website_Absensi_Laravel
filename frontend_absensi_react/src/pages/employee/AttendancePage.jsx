import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useServerClock } from '../../hooks/useServerClock';
import { useGeolocation } from '../../hooks/useGeolocation';
import CameraCapture from '../../components/CameraCapture';
import attendanceApi from '../../api/attendance';
import AppLayout from '../../components/AppLayout';
import {
  IconCalendar,
  IconClockBig,
  IconClock,
  IconBullseye,
  IconCamera,
  IconNote,
  IconCheckCircle,
  IconDotRedDown,
  IconDotBlue,
} from '../../components/Icons';
import './AttendancePage.css';

export const AttendancePage = () => {
  const { user } = useAuth();
  const { serverTime, formattedTime, formattedDate } = useServerClock();
  const { location, error: gpsError, loading: gpsLoading, getLocation } = useGeolocation();

  const [todayData, setTodayData] = useState(null);
  const [loadingSchedule, setLoadingSchedule] = useState(true);
  const [photoBlob, setPhotoBlob] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [submitSuccess, setSubmitSuccess] = useState(null);
  const [isShiftExpanded, setIsShiftExpanded] = useState(false);

  // Ambil data status hari ini dari server
  const loadTodayStatus = useCallback(async () => {
    setLoadingSchedule(true);
    try {
      const response = await attendanceApi.getTodayStatus();
      setTodayData(response.data);
    } catch (err) {
      console.error('Gagal mengambil status jadwal hari ini:', err);
    } finally {
      setLoadingSchedule(false);
    }
  }, []);

  useEffect(() => {
    loadTodayStatus();
    getLocation();
  }, [loadTodayStatus, getLocation]);

  // Handle pengiriman presensi
  const handleSubmitAttendance = async () => {
    if (!location) {
      setSubmitError('Lokasi GPS belum didapatkan.');
      return;
    }
    if (!photoBlob) {
      setSubmitError('Foto selfie wajib diambil.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(null);

    const formData = new FormData();
    formData.append('latitude', location.latitude);
    formData.append('longitude', location.longitude);
    formData.append('accuracy', location.accuracy);
    formData.append('photo', photoBlob, 'selfie.jpg');

    try {
      const response = await attendanceApi.checkIn(formData);
      setSubmitSuccess(response.data?.message || 'Presensi berhasil dicatat!');
      setPhotoBlob(null);
      await loadTodayStatus();
    } catch (err) {
      if (err.response?.data?.message) {
        setSubmitError(err.response.data.message);
      } else {
        setSubmitError('Gagal mengirim absensi ke server. Silakan coba lagi.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Format tanggal: "Minggu 25 Oktober"
  const displayDate = serverTime
    ? serverTime
        .toLocaleDateString('id-ID', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        })
        .replace(',', '')
    : formattedDate;

  // Format waktu: "17:40 WIB"
  const displayTime = serverTime
    ? serverTime
        .toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        })
        .replace('.', ':') + ' WIB'
    : formattedTime;

  // Badge status jendela shift
  const renderShiftBadge = () => {
    if (!todayData) return null;
    if (todayData.is_holiday) {
      return <span className="shift-badge-pill badge-holiday">Hari Libur</span>;
    }

    const status = todayData.window?.status;
    if (status === 'active') {
      return <span className="shift-badge-pill badge-active">Sudah Dibuka</span>;
    }
    if (status === 'not_yet_open') {
      return <span className="shift-badge-pill badge-waiting">Belum Dibuka</span>;
    }
    if (status === 'closed') {
      return <span className="shift-badge-pill badge-closed">Sudah Ditutup</span>;
    }
    return <span className="shift-badge-pill badge-none">Tidak Ada Jadwal</span>;
  };

  // Keterangan shift
  const getKeteranganText = () => {
    if (!todayData) return '-';
    if (todayData.window?.window_start) {
      const startTimeStr = todayData.window.window_start.slice(11, 16);
      return `Dibuka ${startTimeStr} WIB`;
    }
    if (todayData.window?.message) {
      return todayData.window.message.replace('.', '');
    }
    return 'Dibuka sesuai jam kerja';
  };

  // Teks Akurasi GPS (tanpa koordinat lat/long)
  let gpsAccuracyDisplay = 'Mencari sinyal...';
  if (gpsError) {
    gpsAccuracyDisplay = 'Lokasi tidak aktif';
  } else if (location?.accuracy != null) {
    gpsAccuracyDisplay = `${Math.round(location.accuracy)} Meter`;
  }

  // Apakah tombol submit siap ditekan
  const canSubmit = Boolean(location && photoBlob && todayData?.can_check_in);

  return (
    <AppLayout>
      <div className="attendance-page-wrapper">
        <div className="attendance-page-card">
          {/* Judul Halaman */}
          <h1 className="attendance-page-heading">Presensi Karyawan</h1>

          {/* Banner Jam Real-Time */}
          <div className="attendance-clock-banner">
            <div className="attendance-clock-icon-wrap">
              <IconClockBig size={46} color="#1e293b" />
            </div>
            <div className="attendance-clock-text-wrap">
              <div className="attendance-clock-date">{displayDate}</div>
              <div className="attendance-clock-time">{displayTime}</div>
            </div>
          </div>

          {/* Kartu Jadwal Shift Hari Ini */}
          <div className="attendance-card-shift">
            <div className="shift-card-header">
              <div className="shift-header-left">
                <IconCalendar size={20} color="#6C95FE" />
                <span className="shift-card-title">Jadwal Shift Hari Ini</span>
              </div>
              {renderShiftBadge()}
            </div>

            {loadingSchedule ? (
              <div className="shift-loading-text">Memuat jadwal...</div>
            ) : todayData?.schedule && todayData?.shift ? (
              <div className="shift-details-container">
                {/* Baris Utama Shift (Klik untuk toggle dropdown) */}
                <div
                  className="shift-toggle-row"
                  onClick={() => setIsShiftExpanded((prev) => !prev)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      setIsShiftExpanded((prev) => !prev);
                    }
                  }}
                >
                  <div className="shift-dot-indicator">
                    {isShiftExpanded ? (
                      <IconDotRedDown size={18} />
                    ) : (
                      <IconDotBlue size={18} />
                    )}
                  </div>
                  <IconCalendar size={18} color="#6C95FE" />
                  <span className="shift-name-text">{todayData.shift.name}</span>
                  <span className="shift-time-range">
                    ({todayData.shift.start_time?.slice(0, 5)}-{todayData.shift.end_time?.slice(0, 5)} WIB)
                  </span>
                </div>

                {/* Informasi Tambahan Dropdown */}
                {isShiftExpanded && (
                  <div className="shift-expanded-content">
                    <div className="shift-divider-line" />

                    <div className="shift-sub-row">
                      <div className="shift-sub-spacer" />
                      <IconClock size={18} color="#6C95FE" />
                      <span className="shift-sub-label">Toleransi</span>
                      <span className="shift-sub-value">
                        {todayData.shift.late_tolerance_min ?? 15} Menit
                      </span>
                    </div>

                    <div className="shift-divider-line" />

                    <div className="shift-sub-row">
                      <div className="shift-sub-spacer" />
                      <IconNote size={18} color="#6C95FE" />
                      <span className="shift-sub-label">Keterangan</span>
                      <span className="shift-sub-value">{getKeteranganText()}</span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="shift-empty-text">
                {todayData?.is_holiday
                  ? `Hari ini libur: ${todayData.holiday?.name || 'Libur Nasional'}.`
                  : 'Tidak ada jadwal shift kerja untuk Anda hari ini.'}
              </div>
            )}
          </div>

          {/* Tampilan Jika Sudah Absen Hari Ini */}
          {todayData?.attendance ? (
            <div className="attendance-card-already">
              <div className="already-attended-header">
                <span className="already-check-icon">✓</span>
                <span className="already-title-text">Anda Sudah Absen Hari Ini</span>
              </div>
              <div className="already-status-pill">
                STATUS: {todayData.attendance.status?.toUpperCase()}
                {todayData.attendance.late_minutes > 0
                  ? ` (Telat ${todayData.attendance.late_minutes} Menit)`
                  : ''}
              </div>
              <div className="already-info-grid">
                <div className="already-info-item">
                  <span className="already-item-label">Waktu Check-in:</span>
                  <span className="already-item-value">
                    {todayData.attendance.checked_in_at?.slice(11, 19)} WIB
                  </span>
                </div>
                <div className="already-info-item">
                  <span className="already-item-label">Lokasi Kantor:</span>
                  <span className="already-item-value">
                    {todayData.attendance.office_location?.name || 'Kantor Pusat'}
                  </span>
                </div>
                <div className="already-info-item">
                  <span className="already-item-label">Jarak ke Kantor:</span>
                  <span className="already-item-value">
                    {todayData.attendance.distance_m} Meter
                  </span>
                </div>
                <div className="already-info-item">
                  <span className="already-item-label">Akurasi GPS:</span>
                  <span className="already-item-value">
                    ±{todayData.attendance.accuracy_m} Meter
                  </span>
                </div>
              </div>
            </div>
          ) : (
            /* Form Absen Jika Belum Absen */
            <>
              {/* Notifikasi Pesan Sukses / Error */}
              {submitError && <div className="attendance-alert-box alert-error">{submitError}</div>}
              {submitSuccess && <div className="attendance-alert-box alert-success">{submitSuccess}</div>}

              {/* Kartu GPS */}
              <div className="attendance-card-gps">
                <div className="gps-info-row">
                  <IconBullseye size={22} color="#6C95FE" />
                  <span className="gps-title-label">GPS :</span>
                  <span className="gps-accuracy-val">{gpsAccuracyDisplay}</span>
                </div>
                <button
                  type="button"
                  onClick={getLocation}
                  disabled={gpsLoading}
                  className="btn-refresh-gps-pill"
                >
                  {gpsLoading ? 'Mencari...' : 'Perbarui GPS'}
                </button>
              </div>

              {/* Kartu Swafoto Kehadiran */}
              <div className="attendance-card-selfie">
                <div className="selfie-card-header">
                  <IconCamera size={20} color="#6C95FE" />
                  <span className="selfie-card-title">Swafoto Kehadiran</span>
                </div>
                <CameraCapture
                  onPhotoCaptured={(blob) => setPhotoBlob(blob)}
                  onPhotoReset={() => setPhotoBlob(null)}
                />
              </div>

              {/* Tombol Kirim Presensi */}
              <div className="attendance-submit-wrap">
                <button
                  type="button"
                  onClick={handleSubmitAttendance}
                  disabled={!canSubmit || submitting}
                  className={`btn-kirim-presensi ${canSubmit ? 'ready' : 'disabled'}`}
                >
                  {canSubmit && <IconCheckCircle size={18} className="btn-kirim-check-icon" />}
                  <span>{submitting ? 'MEMVERIFIKASI...' : 'KIRIM PRESENSI'}</span>
                </button>

                {/* Keterangan bantuan status tombol */}
                {!todayData?.can_check_in && todayData?.window?.message && (
                  <p className="attendance-submit-hint">{todayData.window.message}</p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </AppLayout>
  );
};

export default AttendancePage;

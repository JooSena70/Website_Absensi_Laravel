import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useServerClock } from '../../hooks/useServerClock';
import { useGeolocation } from '../../hooks/useGeolocation';
import CameraCapture from '../../components/CameraCapture';
import attendanceApi from '../../api/attendance';
import AppLayout from '../../components/AppLayout';
import {
  IconCalendar,
  IconClock,
  IconBullseye,
  IconCamera,
  IconNote,
  IconCheckCircle,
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
        <div className="attendance-page-container">
          {/* Judul Halaman Sesuai Presensi karyawan baru.png */}
          <h1 className="attendance-page-heading">Presensi Karyawan</h1>

          {/* Banner Jam Real-Time */}
          <div className="attendance-clock-banner">
            <div className="attendance-clock-icon-box">
              <IconClock size={24} color="#2563eb" />
            </div>
            <div className="attendance-clock-text-wrap">
              <div className="attendance-clock-time">{displayTime}</div>
              <div className="attendance-clock-date">{displayDate}</div>
            </div>
          </div>

          {/* Kartu Utama Berlatar Putih */}
          <div className="attendance-main-card">
            {/* Judul Seksi */}
            <h2 className="attendance-section-title">Jadwal Shift Hari Ini</h2>

            {/* Notifikasi Pesan Sukses / Error */}
            {submitError && (
              <div className="attendance-alert-box alert-error">
                {submitError}
              </div>
            )}
            {submitSuccess && (
              <div className="attendance-alert-box alert-success">
                {submitSuccess}
              </div>
            )}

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
              <>
                {/* Daftar 5 Kartu Info Presensi */}
                <div className="attendance-cards-list">
                  {/* Card 1: Shift Info (atau jika kosong/libur) */}
                  {loadingSchedule ? (
                    <div className="attendance-info-card">
                      <div className="attendance-card-main-line">
                        <div className="attendance-card-left">
                          <div className="attendance-card-icon-box">
                            <IconCalendar size={20} color="#2563eb" />
                          </div>
                          <div className="attendance-card-text-block">
                            <span className="attendance-card-title">Jadwal Shift</span>
                            <span className="attendance-card-desc">Memuat data jadwal...</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : todayData?.schedule && todayData?.shift ? (
                    <>
                      {/* 1. Shift */}
                      <div className="attendance-info-card">
                        <div className="attendance-card-main-line">
                          <div className="attendance-card-left">
                            <div className="attendance-card-icon-box">
                              <IconCalendar size={20} color="#2563eb" />
                            </div>
                            <div className="attendance-card-text-block">
                              <span className="attendance-card-title">
                                {todayData.shift.name}
                              </span>
                              <span className="attendance-card-desc">
                                ({todayData.shift.start_time?.slice(0, 5)}–{todayData.shift.end_time?.slice(0, 5)} WIB)
                              </span>
                            </div>
                          </div>
                          <div className="attendance-card-right">
                            {renderShiftBadge()}
                          </div>
                        </div>
                      </div>

                      {/* 2. Toleransi */}
                      <div className="attendance-info-card">
                        <div className="attendance-card-main-line">
                          <div className="attendance-card-left">
                            <div className="attendance-card-icon-box">
                              <IconClock size={20} color="#2563eb" />
                            </div>
                            <div className="attendance-card-text-block">
                              <span className="attendance-card-title">Toleransi</span>
                              <span className="attendance-card-desc">
                                {todayData.shift.late_tolerance_min ?? 15} Menit
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* 3. Keterangan */}
                      <div className="attendance-info-card">
                        <div className="attendance-card-main-line">
                          <div className="attendance-card-left">
                            <div className="attendance-card-icon-box">
                              <IconNote size={20} color="#2563eb" />
                            </div>
                            <div className="attendance-card-text-block">
                              <span className="attendance-card-title">Keterangan</span>
                              <span className="attendance-card-desc">
                                {getKeteranganText()}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="attendance-info-card">
                      <div className="attendance-card-main-line">
                        <div className="attendance-card-left">
                          <div className="attendance-card-icon-box">
                            <IconCalendar size={20} color="#2563eb" />
                          </div>
                          <div className="attendance-card-text-block">
                            <span className="attendance-card-title">Jadwal Shift Hari Ini</span>
                            <span className="attendance-card-desc">
                              {todayData?.is_holiday
                                ? `Hari ini libur: ${todayData.holiday?.name || 'Libur Nasional'}.`
                                : 'Tidak ada jadwal shift kerja untuk Anda hari ini.'}
                            </span>
                          </div>
                        </div>
                        <div className="attendance-card-right">
                          {renderShiftBadge()}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 4. GPS */}
                  <div className="attendance-info-card">
                    <div className="attendance-card-main-line">
                      <div className="attendance-card-left">
                        <div className="attendance-card-icon-box">
                          <IconBullseye size={22} color="#2563eb" />
                        </div>
                        <div className="attendance-card-text-block">
                          <span className="attendance-card-title">GPS</span>
                          <span className="attendance-card-desc">{gpsAccuracyDisplay}</span>
                        </div>
                      </div>
                      <div className="attendance-card-right">
                        <button
                          type="button"
                          onClick={getLocation}
                          disabled={gpsLoading}
                          className="btn-card-action-pill"
                        >
                          {gpsLoading ? 'Mencari...' : 'Perbarui GPS'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* 5. Swafoto Kehadiran */}
                  <div className="attendance-info-card card-selfie">
                    <CameraCapture
                      onPhotoCaptured={(blob) => setPhotoBlob(blob)}
                      onPhotoReset={() => setPhotoBlob(null)}
                      renderHeader={({ isOpen, isCameraActive, hasPreview, startCamera, handleCancel }) => (
                        <div className="attendance-card-main-line">
                          <div className="attendance-card-left">
                            <div className="attendance-card-icon-box">
                              <IconCamera size={20} color="#2563eb" />
                            </div>
                            <div className="attendance-card-text-block">
                              <span className="attendance-card-title">Swafoto Kehadiran</span>
                              <span className="attendance-card-desc">
                                {hasPreview
                                  ? 'Foto selfie siap dikirim'
                                  : isCameraActive
                                  ? 'Posisikan wajah Anda di kamera'
                                  : 'Ambil foto selfie untuk verifikasi'}
                              </span>
                            </div>
                          </div>
                          <div className="attendance-card-right">
                            {isOpen ? (
                              <button
                                type="button"
                                onClick={handleCancel}
                                className="btn-card-action-pill btn-cancel-camera"
                              >
                                Tutup
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={startCamera}
                                className="btn-card-action-pill"
                              >
                                Buka Kamera
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    />
                  </div>
                </div>

                {/* Tombol Kirim Presensi */}
                <div className="attendance-submit-wrap">
                  <button
                    type="button"
                    onClick={handleSubmitAttendance}
                    disabled={!canSubmit || submitting}
                    className={`btn-kirim-presensi ${canSubmit ? 'ready' : 'disabled'}`}
                  >
                    {canSubmit && (
                      <IconCheckCircle size={18} className="btn-kirim-check-icon" />
                    )}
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
      </div>
    </AppLayout>
  );
};

export default AttendancePage;

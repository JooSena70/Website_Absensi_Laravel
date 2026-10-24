import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useServerClock } from '../../hooks/useServerClock';
import { useGeolocation } from '../../hooks/useGeolocation';
import CameraCapture from '../../components/CameraCapture';
import attendanceApi from '../../api/attendance';
import AppLayout from '../../components/AppLayout';
import './AttendancePage.css';

export const AttendancePage = () => {
  const { user } = useAuth();
  const { formattedTime, formattedDate } = useServerClock();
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
    // Otomatis meminta izin dan mengambil posisi GPS saat halaman dibuka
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
      setSubmitSuccess(response.data?.message || 'Absen berhasil dicatat!');
      setPhotoBlob(null);

      // Muat ulang status agar langsung berubah ke kartu "Sudah Absen"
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

  // Tentukan teks dan status badge jendela absen
  const getWindowBadge = () => {
    if (!todayData) return null;
    if (todayData.is_holiday) return <span className="schedule-badge badge-closed">HARI LIBUR</span>;

    const status = todayData.window?.status;
    if (status === 'active') return <span className="schedule-badge badge-active">Jendela Dibuka</span>;
    if (status === 'not_yet_open') return <span className="schedule-badge badge-waiting">Belum Dibuka</span>;
    if (status === 'closed') return <span className="schedule-badge badge-closed">Sudah Ditutup</span>;
    return <span className="schedule-badge badge-none">Tidak Ada Jadwal</span>;
  };

  return (
    <AppLayout title="Presensi Online Karyawan">
      <div className="attendance-layout-container">
        {/* 1. Jam Server Real-Time */}
        <div className="server-clock-card">
          <div className="server-clock-time">{formattedTime}</div>
          <div className="server-clock-date">{formattedDate}</div>
        </div>

        {/* 2. Informasi Jadwal Shift Hari Ini */}
        <div className="schedule-card">
          <div className="schedule-header">
            <span className="schedule-title">Jadwal Shift Hari Ini</span>
            {getWindowBadge()}
          </div>

          {loadingSchedule ? (
            <p className="schedule-details">Memuat data jadwal...</p>
          ) : todayData?.schedule ? (
            <div className="schedule-details">
              <p><strong>Shift:</strong> {todayData.shift?.name} ({todayData.shift?.start_time?.slice(0, 5)} - {todayData.shift?.end_time?.slice(0, 5)} WIB)</p>
              <p><strong>Toleransi Keterlambatan:</strong> {todayData.shift?.late_tolerance_min} menit</p>
              <p><strong>Keterangan:</strong> {todayData.window?.message}</p>
            </div>
          ) : (
            <p className="schedule-details">
              {todayData?.is_holiday
                ? `Hari ini libur: ${todayData.holiday?.name || 'Libur Nasional'}.`
                : 'Tidak ada jadwal shift kerja untuk Anda hari ini.'}
            </p>
          )}
        </div>

        {/* 3. Tampilan Jika Sudah Absen Hari Ini */}
        {todayData?.attendance ? (
          <div className="already-attended-card">
            <h3 className="attended-title">✓ Anda Sudah Absen Hari Ini</h3>
            <span className={`attended-status-badge status-${todayData.attendance.status}`}>
              STATUS: {todayData.attendance.status?.toUpperCase()}
              {todayData.attendance.late_minutes > 0 ? ` (Telat ${todayData.attendance.late_minutes} Menit)` : ''}
            </span>

            <div className="attended-info-grid">
              <div>
                <strong>Waktu Check-in:</strong><br />
                {todayData.attendance.checked_in_at?.slice(11, 19)} WIB
              </div>
              <div>
                <strong>Lokasi Kantor:</strong><br />
                {todayData.attendance.office_location?.name || 'Kantor Pusat'}
              </div>
              <div>
                <strong>Jarak ke Kantor:</strong><br />
                {todayData.attendance.distance_m} meter
              </div>
              <div>
                <strong>Akurasi GPS:</strong><br />
                ±{todayData.attendance.accuracy_m} meter
              </div>
            </div>
          </div>
        ) : (
          /* 4. Form Absen Jika Belum Absen */
          <>
            {submitError && <div className="alert-box alert-box-error">{submitError}</div>}
            {submitSuccess && <div className="alert-box alert-box-success">{submitSuccess}</div>}

            {/* A. Lokasi GPS */}
            <div className="section-box">
              <div className="section-box-header">
                <span className="section-box-title">1. Titik Koordinat GPS</span>
                <button
                  type="button"
                  onClick={getLocation}
                  disabled={gpsLoading}
                  className="gps-btn-refresh"
                >
                  {gpsLoading ? 'Mencari...' : '🔄 Perbarui GPS'}
                </button>
              </div>

              {gpsError ? (
                <div className="alert-box alert-box-error">{gpsError}</div>
              ) : location ? (
                <div className="gps-info-box">
                  <p><strong>Latitude :</strong> {location.latitude}</p>
                  <p><strong>Longitude:</strong> {location.longitude}</p>
                  <p>
                    <strong>Akurasi GPS:</strong> ±{location.accuracy} meter
                    {location.accuracy > 200 && (
                      <span style={{ color: '#b91c1c', display: 'block', fontWeight: 'bold' }}>
                        ⚠️ Akurasi lemah (&gt;200m). Dekati jendela atau area terbuka agar absensi tidak ditolak server.
                      </span>
                    )}
                  </p>
                </div>
              ) : (
                <div className="gps-info-box">Sedang mengambil sinyal GPS satelit...</div>
              )}
            </div>

            {/* B. Foto Selfie */}
            <div className="section-box">
              <div className="section-box-header">
                <span className="section-box-title">2. Swafoto (Selfie) Kehadiran</span>
              </div>
              <CameraCapture
                onPhotoCaptured={(blob) => setPhotoBlob(blob)}
                onPhotoReset={() => setPhotoBlob(null)}
              />
            </div>

            {/* C. Tombol Aksi Check-in */}
            <div>
              <button
                type="button"
                onClick={handleSubmitAttendance}
                disabled={submitting || !location || !photoBlob || !todayData?.can_check_in}
                className="btn-submit-attendance"
              >
                {submitting
                  ? 'Sedang Memverifikasi Absen...'
                  : 'KIRIM ABSENSI SEKARANG'}
              </button>

              {!todayData?.can_check_in ? (
                <p className="submit-hint-text">
                  Tombol nonaktif: {todayData?.window?.message || 'Absen belum dapat dilakukan.'}
                </p>
              ) : (!location || !photoBlob) && (
                <p className="submit-hint-text">
                  Tombol akan aktif otomatis setelah titik GPS ditemukan dan foto selfie diambil.
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
};

export default AttendancePage;

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { presenceService } from '../../../api/presenceService';

export default function PresenceCameraTab({
  userData,
  todayData,
  onClose,
  onSuccessPresence,
  onOpenManualModal,
}) {
  const user = userData || {};
  const office = user?.office_location || {
    name: 'Kantor Pusat Jakarta',
    latitude: -6.1754,
    longitude: 106.8271,
    radius_m: 100,
  };

  const attendance = todayData?.attendance || null;
  const isCheckOutMode = Boolean(attendance?.checked_in_at) && attendance?.checkout_status !== 'sudah';

  // State Kamera
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [stream, setStream] = useState(null);
  const [cameraError, setCameraError] = useState(null);
  const [capturedImage, setCapturedImage] = useState(null);
  const [capturedBlob, setCapturedBlob] = useState(null);

  // State Geolocation (GPS)
  const [coords, setCoords] = useState(null);
  const [accuracy, setAccuracy] = useState(null);
  const [distance, setDistance] = useState(null);
  const [isWithinRadius, setIsWithinRadius] = useState(false);
  const [gpsError, setGpsError] = useState(null);
  const [gpsLoading, setGpsLoading] = useState(true);

  // State Pengiriman
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [successToast, setSuccessToast] = useState(null);

  // Hitung Jarak Haversine (meter)
  const calculateDistance = useCallback((lat1, lon1, lat2, lon2) => {
    const R = 6371e3;
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) *
        Math.cos(lat2 * (Math.PI / 180)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c);
  }, []);

  // 1. Inisialisasi Kamera Depan
  useEffect(() => {
    let localStream = null;

    const startCamera = async () => {
      try {
        setCameraError(null);
        localStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 640 },
            height: { ideal: 640 },
          },
          audio: false,
        });

        setStream(localStream);
        if (videoRef.current) {
          videoRef.current.srcObject = localStream;
        }
      } catch (err) {
        console.error('Gagal mengakses kamera:', err);
        setCameraError('Izin akses kamera ditolak atau kamera tidak ditemukan.');
      }
    };

    if (!capturedImage) {
      startCamera();
    }

    return () => {
      if (localStream) {
        localStream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [capturedImage]);

  // 2. Inisialisasi GPS Geolocation Realtime
  useEffect(() => {
    if (!navigator.geolocation) {
      setGpsError('Peramban (browser) tidak mendukung fitur GPS.');
      setGpsLoading(false);
      return;
    }

    setGpsLoading(true);
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy: acc } = pos.coords;
        setCoords({ latitude, longitude });
        setAccuracy(Math.round(acc));
        setGpsLoading(false);
        setGpsError(null);

        if (office?.latitude && office?.longitude) {
          const dist = calculateDistance(
            latitude,
            longitude,
            parseFloat(office.latitude),
            parseFloat(office.longitude)
          );
          setDistance(dist);
          setIsWithinRadius(dist <= (office.radius_m || 100));
        }
      },
      (err) => {
        console.warn('Gagal membaca GPS:', err);
        setGpsLoading(false);
        setGpsError('Gagal mendeteksi lokasi GPS. Pastikan izin lokasi aktif.');
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [office, calculateDistance]);

  // 3. Jepret Foto Swafoto (Capture Shutter)
  const handleCaptureSnapshot = () => {
    if (!videoRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current || document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 640;

    const ctx = canvas.getContext('2d');
    // Mirroring horizontal agar hasil foto seperti cermin selfie
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setCapturedImage(dataUrl);

    canvas.toBlob(
      (blob) => {
        setCapturedBlob(blob);
      },
      'image/jpeg',
      0.85
    );

    // Hentikan stream kamera saat sedang preview
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }
  };

  // 4. Ambil Ulang Foto (Retake)
  const handleRetake = () => {
    setCapturedImage(null);
    setCapturedBlob(null);
    setSubmitError(null);
  };

  // 5. Kirim Absensi Masuk / Pulang ke Server
  const handleSubmitAttendance = async () => {
    if (!coords) {
      setSubmitError('Lokasi GPS belum didapatkan. Pastikan izin lokasi aktif.');
      return;
    }

    if (!isWithinRadius) {
      setSubmitError(`Anda berada di luar radius kantor (${distance}m, batas aman: ${office.radius_m}m).`);
      return;
    }

    if (!capturedBlob) {
      setSubmitError('Foto swafoto wajib diambil.');
      return;
    }

    try {
      setSubmitting(true);
      setSubmitError(null);

      const formData = new FormData();
      formData.append('latitude', coords.latitude);
      formData.append('longitude', coords.longitude);
      formData.append('accuracy', accuracy || 10);
      formData.append('photo', capturedBlob, 'selfie.jpg');

      let res;
      if (isCheckOutMode) {
        res = await presenceService.checkOut(formData);
      } else {
        res = await presenceService.checkIn(formData);
      }

      if (res.status === 'success') {
        setSuccessToast(isCheckOutMode ? 'Presensi Pulang Berhasil Dicatat!' : 'Presensi Masuk Berhasil Dicatat!');
        setTimeout(() => {
          onSuccessPresence();
        }, 1500);
      } else {
        setSubmitError(res.message || 'Gagal menyimpan presensi.');
      }
    } catch (err) {
      console.error('Presensi submit error:', err);
      const msg = err.response?.data?.message || 'Terjadi kendala saat mengirim presensi ke server.';
      setSubmitError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#020617] text-white p-4 pb-6 min-h-screen relative animate-in fade-in duration-200">
      {/* Toast Notifikasi Berhasil */}
      {successToast && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-emerald-600 text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-2xl flex items-center gap-2 border border-emerald-400 animate-in fade-in slide-in-from-top">
          <span className="w-2 h-2 rounded-full bg-white animate-ping" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Header Kamera Mobile */}
      <div className="flex items-center justify-between mb-3">
        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-sm font-bold text-white transition-colors"
          title="Kembali ke Beranda"
        >
          ←
        </button>

        <h1 className="text-sm font-bold tracking-tight text-slate-100">
          {isCheckOutMode ? 'Presensi Swafoto Pulang' : 'Presensi Swafoto Masuk'}
        </h1>

        <div className="flex items-center gap-1.5 bg-sky-950/80 border border-sky-400/30 px-2 py-0.5 rounded-full">
          <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
          <span className="text-[10px] font-extrabold text-sky-400 tracking-wider">LIVE</span>
        </div>
      </div>

      {/* Viewfinder Kamera Selfie dengan Panduan Wajah Oval */}
      <div className="relative w-full h-[330px] rounded-2xl overflow-hidden bg-slate-900 border-2 border-white/15 flex items-center justify-center shadow-2xl">
        {capturedImage ? (
          // Preview Foto yang Dijepret
          <div className="w-full h-full relative">
            <img
              src={capturedImage}
              alt="Hasil Swafoto"
              className="w-full h-full object-cover"
            />
            <div className="absolute top-3 right-3 bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-full text-[10.5px] font-semibold text-emerald-400 flex items-center gap-1.5 border border-emerald-500/40">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Foto Siap</span>
            </div>
          </div>
        ) : cameraError ? (
          // Error Akses Kamera
          <div className="p-6 text-center text-xs text-rose-300 space-y-2">
            <div className="w-12 h-12 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center mx-auto text-xl">
              📷
            </div>
            <p className="font-semibold">{cameraError}</p>
            <p className="text-[11px] text-slate-400">
              Pastikan browser memiliki izin mengakses kamera Anda.
            </p>
            <button
              type="button"
              onClick={onOpenManualModal}
              className="mt-2 text-xs font-bold text-amber-400 underline"
            >
              Ajukan Presensi Manual Saja →
            </button>
          </div>
        ) : (
          // Stream Video Aktif
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover -scale-x-100"
            />

            {/* Masking Oval Panduan Wajah & Animasi Scanner */}
            <div className="absolute w-[180px] h-[230px] border-2 border-dashed border-white/80 rounded-full flex flex-col items-center justify-end pb-3 pointer-events-none shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]">
              {/* Garis Scan Bergerak */}
              <div className="absolute w-[150px] h-0.5 bg-sky-400 shadow-[0_0_8px_#38bdf8] top-1/3 animate-bounce opacity-80" />
              <span className="text-[10px] font-bold text-white bg-black/60 px-2 py-0.5 rounded-full backdrop-blur-xs border border-white/20">
                Posisikan Wajah di Sini
              </span>
            </div>
          </>
        )}
      </div>

      {/* Kartu Radar Validasi GPS & Radius Kantor */}
      <div className="bg-slate-900/85 border border-white/15 backdrop-blur-md rounded-2xl p-3.5 mt-3 text-xs shadow-lg">
        <div className="flex items-center justify-between mb-1.5">
          <div className="flex items-center gap-2">
            {gpsLoading ? (
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping" />
            ) : isWithinRadius ? (
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
            ) : (
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            )}
            <span
              className={`text-xs font-bold ${
                gpsLoading
                  ? 'text-amber-400'
                  : isWithinRadius
                  ? 'text-emerald-400'
                  : 'text-rose-400'
              }`}
            >
              {gpsLoading
                ? 'Mendeteksi Koordinat GPS...'
                : isWithinRadius
                ? 'GPS Terkunci (Radius Valid)'
                : 'Di Luar Radius Kantor'}
            </span>
          </div>

          <span className="text-[10px] text-slate-400 font-medium">
            {office?.name || 'Kantor Pusat'}
          </span>
        </div>

        {gpsError ? (
          <p className="text-[11px] text-rose-300 font-medium mt-1">{gpsError}</p>
        ) : (
          <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] text-slate-300 mt-2 pt-2 border-t border-white/10">
            <div>
              Jarak: <strong className="text-white">{distance !== null ? `${distance} meter` : '-'}</strong>{' '}
              <span className="text-[10px] text-slate-400">(Maks: {office?.radius_m || 100}m)</span>
            </div>
            <div>
              Akurasi: <strong className="text-white">±{accuracy || 5} meter</strong>
            </div>
            <div>
              Lat: <strong className="text-white">{coords ? coords.latitude.toFixed(4) : '-'}</strong>
            </div>
            <div>
              Long: <strong className="text-white">{coords ? coords.longitude.toFixed(4) : '-'}</strong>
            </div>
          </div>
        )}
      </div>

      {/* Error Submission Alert */}
      {submitError && (
        <div className="mt-2.5 p-2.5 bg-rose-950/80 border border-rose-500/40 rounded-xl text-rose-200 text-xs text-center font-medium">
          {submitError}
        </div>
      )}

      {/* Kontrol Bawah: Tombol Shutter / Tombol Konfirmasi */}
      <div className="mt-auto pt-4 flex flex-col items-center">
        {capturedImage ? (
          // Tombol Konfirmasi Kirim
          <div className="w-full space-y-2">
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmitAttendance}
              className="w-full py-3.5 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 active:scale-[0.99] text-white font-bold rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-blue-500/30 text-sm transition-all disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Mengirim Presensi...</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                  </svg>
                  <span>Kirim Presensi Sekarang</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={handleRetake}
              className="w-full py-2.5 bg-white/10 hover:bg-white/15 text-slate-300 font-semibold rounded-2xl text-xs transition-colors"
            >
              Ambil Ulang Foto
            </button>
          </div>
        ) : (
          // Tombol Shutter Kamera
          <div className="flex flex-col items-center">
            <p className="text-[11px] text-slate-400 mb-2">
              Pastikan pencahayaan cukup dan wajah berada di dalam garis oval
            </p>

            <button
              type="button"
              onClick={handleCaptureSnapshot}
              disabled={Boolean(cameraError)}
              className="w-16 h-16 rounded-full bg-white border-4 border-blue-500 flex items-center justify-center shadow-[0_0_20px_rgba(59,130,246,0.5)] active:scale-95 transition-transform disabled:opacity-40"
              title="Ambil Foto"
            >
              <div className="w-11 h-11 rounded-full bg-blue-600" />
            </button>
          </div>
        )}

        {/* Tautan Jalur Darurat (Opsi A) */}
        <div className="mt-3">
          <button
            type="button"
            onClick={onOpenManualModal}
            className="text-[11px] text-slate-400 hover:text-white font-medium inline-flex items-center gap-1.5 transition-colors"
          >
            <span className="text-amber-400">⚠️</span>
            <span>Kendala kamera atau GPS?</span>
            <span className="font-semibold underline text-amber-400">Ajukan Presensi Manual</span>
          </button>
        </div>
      </div>
    </div>
  );
}

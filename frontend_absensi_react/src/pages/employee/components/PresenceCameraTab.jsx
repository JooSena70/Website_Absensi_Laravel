import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { presenceService } from '../../../api/presenceService';

const officePinIcon = L.divIcon({
  className: 'bg-transparent border-0',
  html: `
    <div style="width:28px;height:34px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 3px 5px rgba(15,23,42,0.35));">
      <svg width="26" height="32" viewBox="0 0 24 30" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 0C5.373 0 0 5.373 0 12C0 20.25 12 30 12 30C12 30 24 20.25 24 12C24 5.373 18.627 0 12 0Z" fill="#1d4ed8"/>
        <circle cx="12" cy="11.5" r="4.5" fill="#ffffff"/>
      </svg>
    </div>
  `,
  iconSize: [28, 34],
  iconAnchor: [14, 32],
});

const createUserDotIcon = (isValid) =>
  L.divIcon({
    className: 'bg-transparent border-0',
    html: `
      <div style="width:20px;height:20px;border-radius:9999px;background:${isValid ? 'rgba(16,185,129,0.25)' : 'rgba(244,63,94,0.25)'};display:flex;align-items:center;justify-content:center;">
        <div style="width:12px;height:12px;border-radius:9999px;background:${isValid ? '#059669' : '#e11d48'};border:2.5px solid #ffffff;box-shadow:0 1px 4px rgba(0,0,0,0.3);"></div>
      </div>
    `,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });

function MapViewportSync({ officeLat, officeLng, userLat, userLng }) {
  const map = useMap();

  useEffect(() => {
    const timer = setTimeout(() => map.invalidateSize(), 150);

    if (userLat != null && userLng != null && officeLat != null && officeLng != null) {
      const bounds = L.latLngBounds([
        [officeLat, officeLng],
        [userLat, userLng],
      ]);
      map.fitBounds(bounds.pad(0.35), { maxZoom: 17, animate: true });
    } else if (officeLat != null && officeLng != null) {
      map.setView([officeLat, officeLng], 17);
    }

    return () => clearTimeout(timer);
  }, [map, officeLat, officeLng, userLat, userLng]);

  return null;
}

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

  const officeLat = parseFloat(office.latitude);
  const officeLng = parseFloat(office.longitude);
  const officeRadius = Number(office.radius_m || 100);

  const attendance = todayData?.attendance || null;
  const isCheckOutMode = Boolean(attendance?.checked_in_at) && attendance?.checkout_status !== 'sudah';

  // Tahap presensi: 'gps' (Tahap 1: Validasi Peta & Radius) -> 'selfie' (Tahap 2: Kamera Depan)
  const [step, setStep] = useState('gps');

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
  const [gpsRetryKey, setGpsRetryKey] = useState(0);

  // State Pengiriman
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [successToast, setSuccessToast] = useState(null);

  const userDotIcon = useMemo(() => createUserDotIcon(isWithinRadius), [isWithinRadius]);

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

  // 1. Inisialisasi GPS Geolocation Realtime (dimulai dari Tahap 1)
  useEffect(() => {
    if (!navigator.geolocation) {
      setGpsError('Peramban (browser) tidak mendukung fitur GPS.');
      setGpsLoading(false);
      return;
    }

    setGpsLoading(true);
    setGpsError(null);

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy: acc } = pos.coords;
        setCoords({ latitude, longitude });
        setAccuracy(Math.round(acc));
        setGpsLoading(false);
        setGpsError(null);

        if (!Number.isNaN(officeLat) && !Number.isNaN(officeLng)) {
          const dist = calculateDistance(latitude, longitude, officeLat, officeLng);
          setDistance(dist);
          setIsWithinRadius(dist <= officeRadius);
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
  }, [officeLat, officeLng, officeRadius, calculateDistance, gpsRetryKey]);

  // 2. Inisialisasi Kamera Depan HANYA saat berada di Tahap 2 (Swafoto)
  useEffect(() => {
    if (step !== 'selfie' || capturedImage) {
      return undefined;
    }

    let localStream = null;
    let cancelled = false;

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

        if (cancelled) {
          localStream.getTracks().forEach((track) => track.stop());
          return;
        }

        setStream(localStream);
        if (videoRef.current) {
          videoRef.current.srcObject = localStream;
        }
      } catch (err) {
        console.error('Gagal mengakses kamera:', err);
        if (!cancelled) {
          setCameraError('Izin akses kamera ditolak atau kamera tidak ditemukan.');
        }
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      if (localStream) {
        localStream.getTracks().forEach((track) => track.stop());
      }
      setStream(null);
    };
  }, [step, capturedImage]);

  // Pindah ke Tahap 2 (Swafoto)
  const handleProceedToSelfie = () => {
    if (gpsLoading || !coords || !isWithinRadius) return;
    setSubmitError(null);
    setStep('selfie');
  };

  // Kembali ke Tahap 1 (Validasi GPS) & bersihkan state foto
  const handleBackToGps = () => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }
    setCapturedImage(null);
    setCapturedBlob(null);
    setSubmitError(null);
    setCameraError(null);
    setStep('gps');
  };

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
      setSubmitError(`Anda berada di luar radius kantor (${distance}m, batas aman: ${officeRadius}m).`);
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

      const res = isCheckOutMode
        ? await presenceService.checkOut(formData)
        : await presenceService.checkIn(formData);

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

  const canProceedToSelfie = !gpsLoading && !gpsError && Boolean(coords) && isWithinRadius;
  const radiusColor = gpsLoading || isWithinRadius ? '#10b981' : '#f43f5e';
  const radiusFill = gpsLoading || isWithinRadius ? '#14b8a6' : '#f43f5e';

  return (
    <div className="flex-1 flex flex-col bg-[#020617] text-white p-4 pb-6 min-h-screen relative animate-in fade-in duration-200">
      {/* Toast Notifikasi Berhasil */}
      {successToast && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-emerald-600 text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-2xl flex items-center gap-2 border border-emerald-400 animate-in fade-in slide-in-from-top">
          <span className="w-2 h-2 rounded-full bg-white animate-ping" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Header Tahapan */}
      <div className="flex items-center justify-between mb-3">
        <button
          type="button"
          onClick={step === 'selfie' ? handleBackToGps : onClose}
          className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-sm font-bold text-white transition-colors cursor-pointer"
          title={step === 'selfie' ? 'Kembali ke Validasi GPS' : 'Kembali ke Beranda'}
        >
          ←
        </button>

        <h1 className="text-sm font-bold tracking-tight text-slate-100">
          {step === 'gps'
            ? isCheckOutMode
              ? 'Validasi GPS Pulang'
              : 'Validasi GPS Masuk'
            : isCheckOutMode
            ? 'Presensi Swafoto Pulang'
            : 'Presensi Swafoto Masuk'}
        </h1>

        {step === 'gps' ? (
          <div className="flex items-center gap-1.5 bg-slate-800/90 border border-white/15 px-2.5 py-0.5 rounded-full">
            <span className="text-[10px] font-bold text-slate-300 tracking-wide">1 / 2</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 bg-sky-950/80 border border-sky-400/30 px-2 py-0.5 rounded-full">
            <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
            <span className="text-[10px] font-extrabold text-sky-400 tracking-wider">LIVE</span>
          </div>
        )}
      </div>

      {step === 'gps' ? (
        /* ========================================================= */
        /* TAHAP 1: VALIDASI GPS + PETA RADIUS KANTOR                */
        /* ========================================================= */
        <div className="flex-1 flex flex-col">
          {/* Tampilan Maps dengan Pin Kantor, Lingkaran Radius Putus-putus & Titik Pegawai */}
          <div className="relative w-full h-[300px] rounded-2xl overflow-hidden bg-slate-900 border-2 border-white/15 shadow-2xl isolate">
            {!Number.isNaN(officeLat) && !Number.isNaN(officeLng) ? (
              <MapContainer
                center={[officeLat, officeLng]}
                zoom={17}
                zoomControl={false}
                attributionControl={false}
                scrollWheelZoom={false}
                style={{ height: '100%', width: '100%' }}
                className="z-0"
              >
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

                <MapViewportSync
                  officeLat={officeLat}
                  officeLng={officeLng}
                  userLat={coords?.latitude ?? null}
                  userLng={coords?.longitude ?? null}
                />

                <Circle
                  center={[officeLat, officeLng]}
                  radius={officeRadius}
                  pathOptions={{
                    color: radiusColor,
                    fillColor: radiusFill,
                    fillOpacity: 0.16,
                    weight: 2.5,
                    dashArray: '6 6',
                  }}
                />

                <Marker position={[officeLat, officeLng]} icon={officePinIcon} />

                {coords && (
                  <Marker position={[coords.latitude, coords.longitude]} icon={userDotIcon} />
                )}
              </MapContainer>
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-slate-400 p-4 text-center">
                Koordinat kantor belum dikonfigurasi.
              </div>
            )}

            {/* Tombol Segarkan GPS di Sudut Peta */}
            <button
              type="button"
              onClick={() => setGpsRetryKey((k) => k + 1)}
              className="absolute bottom-3 right-3 z-[450] bg-slate-900/90 hover:bg-slate-800 border border-white/20 text-white text-[11px] font-semibold px-3 py-1.5 rounded-full shadow-lg flex items-center gap-1.5 backdrop-blur-xs cursor-pointer"
            >
              <svg className="w-3.5 h-3.5 text-sky-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>Perbarui GPS</span>
            </button>
          </div>

          {/* Kartu Radar Validasi GPS & Lokasi Kantor (Hanya di Tahap 1) */}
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
                  <span className="text-[10px] text-slate-400">(Maks: {officeRadius}m)</span>
                </div>
                <div>
                  Akurasi: <strong className="text-white">{accuracy !== null ? `±${accuracy} meter` : '-'}</strong>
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

          {/* Kontrol Bawah Tahap 1 */}
          <div className="mt-auto pt-4 flex flex-col items-center space-y-2">
            {!gpsLoading && !gpsError && coords && !isWithinRadius && (
              <p className="text-[11px] text-rose-300 text-center">
                Posisi Anda masih di luar radius aman ({distance}m / maks {officeRadius}m). Dekati area kantor untuk melanjutkan swafoto.
              </p>
            )}

            <button
              type="button"
              disabled={!canProceedToSelfie}
              onClick={handleProceedToSelfie}
              className="w-full py-3.5 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 active:scale-[0.99] text-white font-bold rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-blue-500/25 text-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span>{gpsLoading ? 'Memvalidasi Lokasi GPS...' : 'Lanjut ke Swafoto'}</span>
            </button>

            <div className="pt-1">
              <button
                type="button"
                onClick={onOpenManualModal}
                className="text-[11px] text-slate-400 hover:text-white font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>Kendala pada Perangkat?</span>
                <span className="font-semibold underline text-amber-400">Ajukan Presensi Manual</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* ========================================================= */
        /* TAHAP 2: SWAFOTO KAMERA DEPAN SAJA                        */
        /* ========================================================= */
        <div className="flex-1 flex flex-col">
          {/* Viewfinder Kamera Selfie */}
          <div className="relative w-full h-[390px] rounded-2xl overflow-hidden bg-slate-900 border-2 border-white/15 flex items-center justify-center shadow-2xl">
            {capturedImage ? (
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
              <div className="p-6 text-center text-xs text-rose-300 space-y-2">
                <div className="w-12 h-12 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center mx-auto text-xl">
                  📷
                </div>
                <p className="font-semibold">{cameraError}</p>
                <p className="text-[11px] text-slate-400">
                  Pastikan browser memiliki izin mengakses kamera depan Anda.
                </p>
                <button
                  type="button"
                  onClick={onOpenManualModal}
                  className="mt-2 text-xs font-bold text-amber-400 underline cursor-pointer"
                >
                  Ajukan Presensi Manual Saja →
                </button>
              </div>
            ) : (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover -scale-x-100"
              />
            )}
          </div>

          {submitError && (
            <div className="mt-3 p-2.5 bg-rose-950/80 border border-rose-500/40 rounded-xl text-rose-200 text-xs text-center font-medium">
              {submitError}
            </div>
          )}

          {/* Kontrol Bawah Tahap 2: Tombol Shutter / Konfirmasi Kirim */}
          <div className="mt-auto pt-4 flex flex-col items-center">
            {capturedImage ? (
              <div className="w-full space-y-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmitAttendance}
                  className="w-full py-3.5 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 active:scale-[0.99] text-white font-bold rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-blue-500/30 text-sm transition-all disabled:opacity-50 cursor-pointer"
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
                  className="w-full py-2.5 bg-white/10 hover:bg-white/15 text-slate-300 font-semibold rounded-2xl text-xs transition-colors cursor-pointer"
                >
                  Ambil Ulang Foto
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <p className="text-[11px] text-slate-400 mb-2">
                  Pastikan pencahayaan cukup dan wajah terlihat jelas
                </p>

                <button
                  type="button"
                  onClick={handleCaptureSnapshot}
                  disabled={Boolean(cameraError)}
                  className="w-16 h-16 rounded-full bg-white border-4 border-blue-500 flex items-center justify-center shadow-[0_0_20px_rgba(59,130,246,0.5)] active:scale-95 transition-transform disabled:opacity-40 cursor-pointer"
                  title="Ambil Foto"
                >
                  <div className="w-11 h-11 rounded-full bg-blue-600" />
                </button>
              </div>
            )}

            <div className="mt-3">
              <button
                type="button"
                onClick={onOpenManualModal}
                className="text-[11px] text-slate-400 hover:text-white font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>Kendala pada Perangkat?</span>
                <span className="font-semibold underline text-amber-400">Ajukan Presensi Manual</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

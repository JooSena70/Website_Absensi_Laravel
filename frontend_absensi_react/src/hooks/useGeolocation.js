import { useState, useCallback } from 'react';

export const useGeolocation = () => {
  const [location, setLocation] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const getLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setError('Browser Anda tidak mendukung fitur lokasi GPS.');
      return;
    }

    setLoading(true);
    setError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: Math.round(position.coords.accuracy * 10) / 10, // 1 desimal meter
        });
        setLoading(false);
      },
      (err) => {
        let msg = 'Gagal mengambil lokasi GPS.';
        if (err.code === err.PERMISSION_DENIED) {
          msg = 'Izin akses lokasi ditolak. Harap izinkan akses lokasi di browser Anda.';
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          msg = 'Sinyal lokasi tidak tersedia. Coba aktifkan GPS perangkat Anda.';
        } else if (err.code === err.TIMEOUT) {
          msg = 'Waktu permintaan lokasi habis. Coba klik tombol perbarui lokasi.';
        }
        setError(msg);
        setLoading(false);
      },
      {
        enableHighAccuracy: true, // Paksa penggunaan satelit GPS akurasi tinggi
        timeout: 15000,          // Batas tunggu 15 detik
        maximumAge: 0,           // Selalu ambil posisi teranyar (bukan cache)
      }
    );
  }, []);

  return { location, error, loading, getLocation };
};

export default useGeolocation;

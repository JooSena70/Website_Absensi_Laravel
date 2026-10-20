import { useState, useEffect } from 'react';
import authApi from '../api/auth';

export const useServerClock = () => {
  const [serverTime, setServerTime] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let timer = null;

    const syncClock = async () => {
      try {
        const response = await authApi.getServerTime();
        // Hitung selisih (offset) antara jam server dengan jam perangkat lokal
        const serverDate = new Date(response.data.iso || response.data.server_time);
        const localDate = new Date();
        const offset = serverDate.getTime() - localDate.getTime();

        // Update jam lokal tersinkronisasi setiap 1 detik
        timer = setInterval(() => {
          setServerTime(new Date(Date.now() + offset));
        }, 1000);

        setServerTime(serverDate);
      } catch (error) {
        console.error('Gagal sinkronisasi waktu server:', error);
        // Fallback jika server gagal dihubungi
        setServerTime(new Date());
      } finally {
        setLoading(false);
      }
    };

    syncClock();

    return () => {
      if (timer) clearInterval(timer);
    };
  }, []);

  // Format jam: HH:mm:ss WIB
  const formattedTime = serverTime
    ? serverTime.toLocaleTimeString('id-ID', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }) + ' WIB'
    : '--:--:-- WIB';

  // Format tanggal: Hari, DD MMMM YYYY
  const formattedDate = serverTime
    ? serverTime.toLocaleDateString('id-ID', {
        timeZone: 'Asia/Jakarta',
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : 'Memuat tanggal...';

  return { serverTime, formattedTime, formattedDate, loading };
};

export default useServerClock;

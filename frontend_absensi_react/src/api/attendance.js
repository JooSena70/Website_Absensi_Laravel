import client from './client';

export const attendanceApi = {
  // Mendapatkan status jadwal, jendela absen, dan riwayat absen hari ini
  getTodayStatus: () => client.get('/attendance/today'),

  // Mengirim check-in presensi (multipart/form-data: latitude, longitude, accuracy, photo)
  checkIn: (formData) => client.post('/attendance/check-in', formData),

  // Riwayat absensi bulanan karyawan sendiri (filter bulan: YYYY-MM)
  getHistory: (month) => client.get('/attendance/history', { params: { month } }),

  // Data kalender pribadi bulanan (seluruh tanggal, shift, libur, & status absensi)
  getMyCalendar: (month) => client.get('/calendar/me', { params: { month } }),

  // Mengambil gambar foto selfie (blob)
  getPhotoBlob: (attendanceId) =>
    client.get(`/attendances/${attendanceId}/photo`, { responseType: 'blob' }),
};

export default attendanceApi;

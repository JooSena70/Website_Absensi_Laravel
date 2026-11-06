import client from './client';

export const attendanceApi = {
  // Mendapatkan status jadwal, jendela absen, dan riwayat absen hari ini
  getTodayStatus: () => client.get('/attendance/today'),

  // Mengirim check-in presensi (multipart/form-data: latitude, longitude, accuracy, photo)
  checkIn: (formData) => client.post('/attendance/check-in', formData),

  // Riwayat absensi bulanan karyawan sendiri (filter bulan: YYYY-MM)
  getHistory: (month, params = {}) =>
    client.get('/attendance/history', { params: { month, per_page: 50, ...params } }),

  // Data kalender pribadi bulanan (seluruh tanggal, shift, libur, & status absensi)
  getMyCalendar: (month) => client.get('/calendar/me', { params: { month } }),

  // Ringkasan angka dashboard sesuai role (filter tanggal: YYYY-MM-DD)
  getDashboardSummary: (date) => client.get('/dashboard/summary', { params: { date } }),

  // Daftar absensi tim/seluruh karyawan dengan filter tanggal, status, divisi, search
  getAttendances: (params) => client.get('/attendances', { params }),

  // Detail absensi lengkap
  getAttendanceDetail: (id) => client.get(`/attendances/${id}`),

  // Mengambil gambar foto selfie (blob)
  getPhotoBlob: (attendanceId) =>
    client.get(`/attendances/${attendanceId}/photo`, { responseType: 'blob' }),

  // Ringkasan kalender tim/perusahaan per bulan (GET /api/calendar/summary?month=YYYY-MM)
  getCalendarSummary: (month) => client.get('/calendar/summary', { params: { month } }),

  // Kalender spesifik satu karyawan (GET /api/calendar/users/{userId}?month=YYYY-MM)
  getUserCalendar: (userId, month) => client.get(`/calendar/users/${userId}`, { params: { month } }),
};

export default attendanceApi;

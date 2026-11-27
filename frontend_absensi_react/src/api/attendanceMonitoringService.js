import client from './client';

export const attendanceMonitoringService = {
  // 1. Ambil daftar kehadiran harian dengan filter & summary counters
  getDailyAttendances: (params) => client.get('/attendances', { params }),

  // 2. Ambil detail absensi (koordinat GPS, lokasi kantor, shift, foto, log koreksi)
  getAttendanceDetail: (id) => client.get(`/attendances/${id}`),

  // 3. Koreksi / Usulan Koreksi Kehadiran
  correctAttendance: (id, data) => client.put(`/admin/attendances/${id}`, data),
  getCorrectionRequests: (params) => client.get('/attendance-corrections', { params }),
  approveOrRejectCorrection: (id, data) => client.patch(`/attendance-corrections/${id}/approval`, data),
  cancelCorrectionRequest: (id) => client.delete(`/attendance-corrections/${id}`),

  // 4. Rekap kehadiran bulanan
  getMonthlyReport: (params) => client.get('/reports/monthly', { params }),

  // 5. Data riwayat kalender bulanan per karyawan
  getUserMonthlyCalendar: (userId, month) =>
    client.get(`/calendar/users/${userId}`, { params: { month } }),

  // 6. Ekspor CSV Harian
  exportDailyCsv: (params) =>
    client.get('/attendances/export', { params, responseType: 'blob' }),

  // 7. Ekspor CSV Bulanan
  exportMonthlyCsv: (params) =>
    client.get('/reports/monthly/export', { params, responseType: 'blob' }),

  // 8. Referensi Divisi
  getDivisions: () => client.get('/divisions'),
};

export default attendanceMonitoringService;

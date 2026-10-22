import client from './client';

export const adminApi = {
  // === 1. DIVISI ===
  getDivisions: () => client.get('/divisions'),
  createDivision: (data) => client.post('/divisions', data),
  updateDivision: (id, data) => client.put(`/divisions/${id}`, data),
  deleteDivision: (id) => client.delete(`/divisions/${id}`),

  // === 2. LOKASI KANTOR ===
  getLocations: () => client.get('/locations'),
  createLocation: (data) => client.post('/locations', data),
  updateLocation: (id, data) => client.put(`/locations/${id}`, data),
  deleteLocation: (id) => client.delete(`/locations/${id}`),

  // === 3. SHIFT KERJA ===
  getShifts: () => client.get('/shifts'),
  createShift: (data) => client.post('/shifts', data),
  updateShift: (id, data) => client.put(`/shifts/${id}`, data),
  deleteShift: (id) => client.delete(`/shifts/${id}`),

  // === 4. HARI LIBUR ===
  getHolidays: (params) => client.get('/holidays', { params }),
  createHoliday: (data) => client.post('/holidays', data),
  updateHoliday: (id, data) => client.put(`/holidays/${id}`, data),
  deleteHoliday: (id) => client.delete(`/holidays/${id}`),

  // === 5. PENGATURAN SISTEM ===
  getSettings: () => client.get('/settings'),
  updateSettings: (data) => client.put('/settings', data),

  // === 6. MANAJEMEN USER / KARYAWAN ===
  getUsers: (params) => client.get('/users', { params }),
  createUser: (data) => client.post('/users', data),
  getUserDetail: (id) => client.get(`/users/${id}`),
  updateUser: (id, data) => client.put(`/users/${id}`, data),
  toggleUserActive: (id, isActive) => client.patch(`/users/${id}/active`, { is_active: isActive }),
  resetUserPassword: (id) => client.post(`/users/${id}/reset-password`),

  // === 7. JADWAL SHIFT ===
  getSchedules: (params) => client.get('/schedules', { params }),
  createSchedule: (data) => client.post('/schedules', data),
  bulkCreateSchedules: (data) => client.post('/schedules/bulk', data),
  deleteSchedule: (id) => client.delete(`/schedules/${id}`),

};

export default adminApi;

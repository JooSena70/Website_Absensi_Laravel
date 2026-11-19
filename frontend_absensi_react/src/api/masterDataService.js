import client from './client';

export const masterDataService = {
  // 1. Divisi
  getDivisions: () => client.get('/divisions'),
  createDivision: (data) => client.post('/divisions', data),
  updateDivision: (id, data) => client.put(`/divisions/${id}`, data),
  deleteDivision: (id) => client.delete(`/divisions/${id}`),

  // 2. Lokasi Kantor
  getLocations: () => client.get('/locations'),
  createLocation: (data) => client.post('/locations', data),
  updateLocation: (id, data) => client.put(`/locations/${id}`, data),
  deleteLocation: (id) => client.delete(`/locations/${id}`),

  // 3. Shift Kerja
  getShifts: () => client.get('/shifts'),
  createShift: (data) => client.post('/shifts', data),
  updateShift: (id, data) => client.put(`/shifts/${id}`, data),
  deleteShift: (id) => client.delete(`/shifts/${id}`),

  // 4. Hari Libur
  getHolidays: (params) => client.get('/holidays', { params }),
  createHoliday: (data) => client.post('/holidays', data),
  updateHoliday: (id, data) => client.put(`/holidays/${id}`, data),
  deleteHoliday: (id) => client.delete(`/holidays/${id}`),

  // 5. Dashboard User & Kandidat Kepala Divisi
  getDashboardUsers: (params) => client.get('/dashboard-users', { params }),
  getLeaders: () => client.get('/dashboard-users/leaders'),
  createDashboardUser: (data) => client.post('/dashboard-users', data),
  updateDashboardUser: (id, data) => client.put(`/dashboard-users/${id}`, data),
  deleteDashboardUser: (id) => client.delete(`/dashboard-users/${id}`),
};

export default masterDataService;

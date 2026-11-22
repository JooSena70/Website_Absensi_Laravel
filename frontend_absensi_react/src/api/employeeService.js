import client from './client';

export const employeeService = {
  // Daftar karyawan & summary
  getEmployees: (params) => client.get('/users', { params: { role: 'karyawan', ...params } }),

  // Detail karyawan + perhitungan cuti
  getEmployeeDetail: (id) => client.get(`/users/${id}`),

  // Pratinjau NIK 9 digit saat input divisi & tanggal
  generateNikPreview: (divisionId, joinDate) =>
    client.get('/users/generate-nik', { params: { division_id: divisionId, join_date: joinDate } }),

  // Tambah karyawan baru
  createEmployee: (data) => client.post('/users', { role: 'karyawan', ...data }),

  // Update data karyawan
  updateEmployee: (id, data) => client.put(`/users/${id}`, data),

  // Hapus karyawan
  deleteEmployee: (id) => client.delete(`/users/${id}`),

  // Toggle status aktif/nonaktif
  toggleEmployeeActive: (id, isActive) => client.patch(`/users/${id}/active`, { is_active: isActive }),

  // Ekspor CSV
  exportEmployeesCsv: () => client.get('/users/export', { responseType: 'blob' }),

  // Unduh Template Impor CSV
  downloadImportTemplate: () => client.get('/users/import-template', { responseType: 'blob' }),

  // Impor CSV
  importEmployeesCsv: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return client.post('/users/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  // Referensi dropdown
  getDivisions: () => client.get('/divisions'),
  getLocations: () => client.get('/locations'),
  getSupervisors: (params) => client.get('/dashboard-users/leaders', { params: { role: 'atasan', ...params } }),
};

export default employeeService;

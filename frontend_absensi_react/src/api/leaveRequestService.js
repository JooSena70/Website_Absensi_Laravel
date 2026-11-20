import client from './client';

export const leaveRequestService = {
  // Ambil daftar pengajuan dengan filter (type, status, division_id, search, page)
  getLeaveRequests: (params) => client.get('/leave-requests', { params }),

  // Detail pengajuan
  getLeaveRequestDetail: (id) => client.get(`/leave-requests/${id}`),

  // Ajukan perizinan baru (multipart/form-data)
  createLeaveRequest: (formData) =>
    client.post('/leave-requests', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),

  // Persetujuan / Penolakan (Approval flow)
  approveOrRejectLeaveRequest: (id, data) =>
    client.patch(`/leave-requests/${id}/approval`, data),

  // Unduh Berkas Lampiran
  downloadAttachment: (id) =>
    client.get(`/leave-requests/${id}/attachment`, { responseType: 'blob' }),

  // Ekspor CSV
  exportLeaveRequestsCsv: (params) =>
    client.get('/leave-requests/export', { params, responseType: 'blob' }),

  // Daftar pegawai untuk pilihan dropdown saat admin/atasan membuat pengajuan
  getEmployees: () => client.get('/users', { params: { role: 'karyawan', per_page: 100 } }),

  // Daftar divisi untuk filter dropdown
  getDivisions: () => client.get('/divisions'),
};

export default leaveRequestService;

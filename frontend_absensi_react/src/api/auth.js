import client from './client';

export const authApi = {
  // Login dengan nomor karyawan dan password
  login: (credentials) => client.post('/auth/login', credentials),

  // Logout dari sesi saat ini
  logout: () => client.post('/auth/logout'),

  // Mendapatkan profil user yang sedang login
  getMe: () => client.get('/auth/me'),

  // Ganti password (wajib bagi user baru atau berkala)
  changePassword: (data) => client.post('/auth/change-password', data),

  // Permohonan tautan reset password ke email
  forgotPassword: (data) => client.post('/auth/forgot-password', data),

  // Eksekusi reset password menggunakan token dari email
  resetPassword: (data) => client.post('/auth/reset-password', data),

  // Waktu server terkini (Asia/Jakarta)
  getServerTime: () => client.get('/server-time'),
};

export default authApi;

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

  // Waktu server terkini (Asia/Jakarta)
  getServerTime: () => client.get('/server-time'),
};

export default authApi;

import client from './client';

export const authService = {
  // Login dengan NIK dan password
  login: async (credentials) => {
    const res = await client.post('/auth/login', credentials);
    return res.data;
  },

  // Logout dari sesi saat ini
  logout: async () => {
    const res = await client.post('/auth/logout');
    return res.data;
  },

  // Mendapatkan profil user yang sedang login
  getMe: async () => {
    const res = await client.get('/auth/me');
    return res.data;
  },

  // Ganti password (wajib bagi user baru atau berkala)
  changePassword: async (data) => {
    const res = await client.post('/auth/change-password', data);
    return res.data;
  },

  // Permohonan tautan reset password ke email
  forgotPassword: async (data) => {
    const res = await client.post('/auth/forgot-password', data);
    return res.data;
  },

  // Eksekusi reset password menggunakan token dari email
  resetPassword: async (data) => {
    const res = await client.post('/auth/reset-password', data);
    return res.data;
  },

  // Waktu server terkini (Asia/Jakarta)
  getServerTime: async () => {
    const res = await client.get('/server-time');
    return res.data;
  },
};

export const authApi = authService;
export default authService;

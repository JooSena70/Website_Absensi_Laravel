import client from './client';

export const authService = {
  // Login Portal Presensi (Semua Role)
  login: async (credentials) => {
    const res = await client.post('/auth/login', credentials, { portal: 'presence' });
    return res.data;
  },

  // Login Portal Admin Dashboard (Super Admin, Admin, Atasan)
  adminLogin: async (credentials) => {
    const res = await client.post('/auth/admin/login', credentials, { portal: 'admin' });
    return res.data;
  },

  // Logout dari sesi portal tertentu
  logout: async (portal = 'presence') => {
    const res = await client.post('/auth/logout', {}, { portal });
    return res.data;
  },

  // Mendapatkan profil user pada portal tertentu
  getMe: async (portal = 'presence', config = {}) => {
    const res = await client.get('/auth/me', { portal, ...config });
    return res.data;
  },

  // Ganti password (wajib bagi user baru atau berkala)
  changePassword: async (data, portal) => {
    const res = await client.post('/auth/change-password', data, portal ? { portal } : undefined);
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

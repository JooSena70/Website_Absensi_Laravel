import client from './client';

export const dashboardService = {
  /**
   * Mengambil agregasi data ringkasan beranda dashboard
   * @param {Object} params - { date: 'YYYY-MM-DD', division_id: number|null }
   */
  getSummary: async (params = {}) => {
    const res = await client.get('/dashboard/summary', { params });
    return res.data;
  },

  /**
   * Mengambil daftar divisi untuk dropdown filter
   */
  getDivisions: async () => {
    const res = await client.get('/divisions');
    return res.data;
  },
};

export default dashboardService;

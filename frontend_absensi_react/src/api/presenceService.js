import client from './client';

export const presenceService = {
  getTodayData: async () => {
    const response = await client.get('/presence/today');
    return response.data;
  },

  getMySchedules: async (month) => {
    const params = month ? { month } : {};
    const response = await client.get('/presence/schedules', { params });
    return response.data;
  },

  getMonthlyHistory: async (month, year) => {
    const params = {};
    if (month) params.month = month;
    if (year) params.year = year;
    const response = await client.get('/presence/history', { params });
    return response.data;
  },

  checkIn: async (formData) => {
    const response = await client.post('/presence/check-in', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  checkOut: async (formData) => {
    const response = await client.post('/presence/check-out', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  submitManual: async (payload) => {
    const response = await client.post('/presence/manual', payload);
    return response.data;
  },

  getMyLeaveRequests: async (params = {}) => {
    const response = await client.get('/leave-requests', {
      params: {
        my_only: 1,
        ...params,
      },
    });
    return response.data;
  },

  createLeaveRequest: async (formData) => {
    const response = await client.post('/leave-requests', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },
};

export default presenceService;

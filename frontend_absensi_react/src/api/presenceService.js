import client from './client';

export const presenceService = {
  getTodayData: async () => {
    const response = await client.get('/presence/today');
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
};

export default presenceService;

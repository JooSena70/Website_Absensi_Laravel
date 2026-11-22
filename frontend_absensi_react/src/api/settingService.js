import client from './client';

export const settingService = {
  getSettings: () => client.get('/settings'),
  updateSettings: (data) => client.put('/settings', data),
  changePassword: (data) => client.post('/auth/change-password', data),
};

export default settingService;

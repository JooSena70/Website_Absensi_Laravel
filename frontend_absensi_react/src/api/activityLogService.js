import client from './client';

export const activityLogService = {
  getActivityLogs: (params) => client.get('/activity-logs', { params }),
};

export default activityLogService;

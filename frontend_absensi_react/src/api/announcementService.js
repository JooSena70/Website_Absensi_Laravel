import client from './client';

export const announcementService = {
  getAnnouncements: () => client.get('/announcements'),
  createAnnouncement: (data) => client.post('/announcements', data),
  deleteAnnouncement: (id) => client.delete(`/announcements/${id}`),
};

export default announcementService;

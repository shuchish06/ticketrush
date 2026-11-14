import { apiClient } from './apiClient';

export const bookingService = {
  async create(tripId, seats) {
    return apiClient.post('/bookings', { trip_id: tripId, seats }, true);
  },

  async listMine({ status, page = 1, limit = 20 } = {}) {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    params.set('page', String(page));
    params.set('limit', String(limit));
    return apiClient.get(`/bookings/me?${params.toString()}`, true);
  },

  async get(bookingId) {
    return apiClient.get(`/bookings/${bookingId}`, true);
  },

  async cancel(bookingId) {
    return apiClient.delete(`/bookings/${bookingId}`, true);
  },
};

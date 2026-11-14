import { apiClient } from './apiClient';

export const tripService = {
  async getTrips(filters = {}) {
    const params = new URLSearchParams();

    if (filters.origin) params.append('origin', filters.origin);
    if (filters.destination) params.append('destination', filters.destination);
    if (filters.date) params.append('date', filters.date);
    if (filters.mode) params.append('mode', filters.mode);
    if (filters.min_price !== '' && filters.min_price != null) {
      params.append('min_price', filters.min_price);
    }
    if (filters.max_price !== '' && filters.max_price != null) {
      params.append('max_price', filters.max_price);
    }
    if (filters.sort) params.append('sort', filters.sort);
    if (filters.page) params.append('page', filters.page);
    if (filters.limit) params.append('limit', filters.limit);

    const queryString = params.toString();
    const path = queryString ? `/trips?${queryString}` : '/trips';

    return apiClient.get(path);
  },

  async getTrip(id) {
    return apiClient.get(`/trips/${id}`);
  },

  async getSeats(id) {
    return apiClient.get(`/trips/${id}/seats`);
  },
};

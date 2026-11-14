import { apiClient } from './apiClient';

export const routeService = {
  async getPopular() {
    return apiClient.get('/routes/popular');
  },
};

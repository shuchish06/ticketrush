import { apiClient } from './apiClient';

export const healthService = {
  async check() {
    return apiClient.get('/health');
  },
};

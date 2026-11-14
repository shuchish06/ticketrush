import { apiClient } from './apiClient';

export const userService = {
  async getMe() {
    return apiClient.get('/me', true);
  },

  async updateProfile(fields) {
    return apiClient.patch('/me', fields, true);
  },

  async getDashboard() {
    return apiClient.get('/me/dashboard', true);
  },
};

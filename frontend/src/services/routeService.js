import { apiClient } from './apiClient';

function query(params) {
  const search = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      search.set(k, String(v));
    }
  });
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export const routeService = {
  async getPopular() {
    return apiClient.get('/routes/popular');
  },
  async getRoutes({ mode, limit = 50, sort = 'all' } = {}) {
    return apiClient.get(`/routes${query({ mode, limit, sort })}`);
  },
};


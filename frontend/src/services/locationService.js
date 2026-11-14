import { apiClient } from './apiClient';

export const locationService = {
  async search(q, kind) {
    const params = new URLSearchParams();
    const term = (q || '').trim().slice(0, 80);
    if (term) params.set('q', term);
    if (kind === 'city' || kind === 'station') params.set('kind', kind);
    const query = params.toString();
    return apiClient.get(query ? `/locations?${query}` : '/locations');
  },
};

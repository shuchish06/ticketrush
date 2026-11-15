import { apiClient } from './apiClient';

function query(params) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== '' && value != null) search.set(key, String(value));
  });
  const text = search.toString();
  return text ? `?${text}` : '';
}

export const adminService = {
  listLocations() {
    return apiClient.get('/admin/locations', true);
  },

  createLocation(body) {
    return apiClient.post('/admin/locations', body, true);
  },

  listRoutes({ page = 1, limit = 20 } = {}) {
    return apiClient.get(`/admin/routes${query({ page, limit })}`, true);
  },

  createRoute(body) {
    return apiClient.post('/admin/routes', body, true);
  },

  updateRoute(routeId, body) {
    return apiClient.patch(`/admin/routes/${routeId}`, body, true);
  },

  activateRoute(routeId) {
    return apiClient.post(`/admin/routes/${routeId}/activate`, {}, true);
  },

  deactivateRoute(routeId) {
    return apiClient.delete(`/admin/routes/${routeId}`, true);
  },

  deleteRoutes(routeIds) {
    return apiClient.post('/admin/routes/delete', { route_ids: routeIds }, true);
  },

  listTrips(filters = {}) {
    return apiClient.get(`/admin/trips${query(filters)}`, true);
  },

  getTrip(tripId) {
    return apiClient.get(`/admin/trips/${tripId}`, true);
  },

  createTrip(body) {
    return apiClient.post('/admin/trips', body, true);
  },

  updateTrip(tripId, body) {
    return apiClient.patch(`/admin/trips/${tripId}`, body, true);
  },

  cancelTrip(tripId) {
    return apiClient.post(`/admin/trips/${tripId}/cancel`, {}, true);
  },

  deleteTrip(tripId) {
    return apiClient.delete(`/admin/trips/${tripId}`, true);
  },

  tripSummary(tripId) {
    return apiClient.get(`/admin/trips/${tripId}/summary`, true);
  },

  tripBookings(tripId, { page = 1, limit = 20 } = {}) {
    return apiClient.get(`/admin/trips/${tripId}/bookings${query({ page, limit })}`, true);
  },

  dashboardStats() {
    return apiClient.get('/admin/dashboard/stats', true);
  },

  listBookings(filters = {}) {
    return apiClient.get(`/admin/bookings${query(filters)}`, true);
  },

  cancelBooking(bookingId) {
    return apiClient.post(`/admin/bookings/${bookingId}/cancel`, {}, true);
  },

  listUsers({ q, role, status, page = 1, limit = 20 } = {}) {
    return apiClient.get(`/admin/users${query({ q, role, status, page, limit })}`, true);
  },

  setUserRole(userId, role) {
    return apiClient.post(`/admin/users/${userId}/role`, { role }, true);
  },

  setUserStatus(userId, isActive) {
    return apiClient.patch(`/admin/users/${userId}/status`, { is_active: isActive }, true);
  },
};

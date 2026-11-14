import React from 'react';
import { Routes, Route } from 'react-router-dom';
import HomePage from '../pages/HomePage';
import TripListPage from '../pages/TripListPage';
import TripDetailPage from '../pages/TripDetailPage';
import LoginPage from '../pages/LoginPage';
import SignupPage from '../pages/SignupPage';
import ProfilePage from '../pages/ProfilePage';
import NotFoundPage from '../pages/NotFoundPage';
import BookingsPage from '../pages/BookingsPage';
import BookingDetailPage from '../pages/BookingDetailPage';
import ProtectedRoute from './ProtectedRoute';
import AdminRoute from './AdminRoute';
import RoutesPage from '../pages/admin/RoutesPage';
import TripsPage from '../pages/admin/TripsPage';
import TripFormPage from '../pages/admin/TripFormPage';
import TripSummaryPage from '../pages/admin/TripSummaryPage';
import DashboardPage from '../pages/admin/DashboardPage';
import BookingsAdminPage from '../pages/admin/BookingsAdminPage';
import UsersPage from '../pages/admin/UsersPage';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/trips" element={<TripListPage />} />
      <Route path="/trips/:id" element={<TripDetailPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <ProfilePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/bookings"
        element={
          <ProtectedRoute>
            <BookingsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/bookings/:bookingId"
        element={
          <ProtectedRoute>
            <BookingDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <AdminRoute>
            <DashboardPage />
          </AdminRoute>
        }
      />
      <Route
        path="/admin/routes"
        element={
          <AdminRoute>
            <RoutesPage />
          </AdminRoute>
        }
      />
      <Route
        path="/admin/trips"
        element={
          <AdminRoute>
            <TripsPage />
          </AdminRoute>
        }
      />
      <Route
        path="/admin/trips/new"
        element={
          <AdminRoute>
            <TripFormPage />
          </AdminRoute>
        }
      />
      <Route
        path="/admin/trips/:tripId"
        element={
          <AdminRoute>
            <TripSummaryPage />
          </AdminRoute>
        }
      />
      <Route
        path="/admin/bookings"
        element={
          <AdminRoute>
            <BookingsAdminPage />
          </AdminRoute>
        }
      />
      <Route
        path="/admin/users"
        element={
          <AdminRoute>
            <UsersPage />
          </AdminRoute>
        }
      />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

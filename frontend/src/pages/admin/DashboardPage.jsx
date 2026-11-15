import React, { useCallback, useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import AdminLayout from '../../components/admin/AdminLayout';
import StatCard from '../../components/admin/StatCard';
import ErrorMessage from '../../components/common/ErrorMessage';
import { adminService } from '../../services/adminService';
import { formatDepartureParts } from '../../utils/format';
import { formatRupee } from '../../utils/bookingUi';
import { surfaceBorderRadius } from '../../theme/surfaceRadius';

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [upcomingTrips, setUpcomingTrips] = useState([]);
  const [upcomingBookings, setUpcomingBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statsData, trips, bookings] = await Promise.all([
        adminService.dashboardStats(),
        adminService.listTrips({ status: 'scheduled', page: 1, limit: 3 }),
        adminService.listBookings({ status: 'upcoming', page: 1, limit: 3 }),
      ]);
      setStats(statsData);
      setUpcomingTrips(trips?.items?.slice(0, 3) || []);
      setUpcomingBookings(bookings?.items?.slice(0, 3) || []);
    } catch (err) {
      setStats(null);
      setUpcomingTrips([]);
      setUpcomingBookings([]);
      setError(err.message || 'Could not load dashboard stats.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <AdminLayout>
      <Typography variant="h4" component="h1" fontWeight={700} color="text.primary" sx={{ mb: 3 }}>
        Admin dashboard
      </Typography>

      {error && <ErrorMessage message={error} onRetry={load} />}

      {loading && (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 2,
            mb: 3,
          }}
        >
          {[0, 1, 2, 3].map((key) => (
            <Skeleton key={key} variant="rounded" height={120} sx={{ borderRadius: surfaceBorderRadius }} />
          ))}
        </Box>
      )}

      {stats && (
        <>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 2,
              mb: 2,
            }}
          >
            <StatCard label="Trips" value={stats.trip_count} to="/admin/trips" />
            <StatCard label="Bookings" value={stats.booking_count} to="/admin/bookings" />
            <StatCard label="Seats sold" value={stats.seats_sold} to="/admin/bookings" />
            <StatCard label="Revenue" value={formatRupee(stats.revenue)} to="/admin/bookings" />
          </Box>
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 3 }}>
            Trip and booking counts include cancelled rows. Seats sold and revenue count confirmed bookings only.
          </Typography>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))',
              gap: 3,
            }}
          >
            <Panel
              title="Upcoming trips"
              viewAllTo="/admin/trips"
              empty={upcomingTrips.length === 0}
              loading={loading}
            >
              {upcomingTrips.map((trip) => {
                const { time, date } = formatDepartureParts(trip.departure_time);
                return (
                  <PanelRow
                    key={trip.id}
                    primary={`${trip.origin} → ${trip.destination}`}
                    secondary={`${date} · ${time}`}
                    meta={`${trip.seats_booked ?? 0} / ${trip.total_seats ?? 0} seats`}
                  />
                );
              })}
            </Panel>
            <Panel
              title="Upcoming bookings"
              viewAllTo="/admin/bookings?status=upcoming"
              empty={upcomingBookings.length === 0}
              loading={loading}
            >
              {upcomingBookings.map((booking) => {
                const seats = (booking.seats || []).map((seat) => seat.seat_number).join(', ');
                return (
                  <PanelRow
                    key={booking.id}
                    primary={`${booking.origin} → ${booking.destination}`}
                    secondary={`${booking.display_name || booking.email || booking.user_id}${seats ? ` · Seats ${seats}` : ''}`}
                    meta={formatRupee(booking.total_price)}
                  />
                );
              })}
            </Panel>
          </Box>
        </>
      )}
    </AdminLayout>
  );
}

function Panel({ title, viewAllTo, empty, loading, children }) {
  return (
    <Paper
      variant="outlined"
      sx={(theme) => ({
        borderRadius: surfaceBorderRadius,
        borderColor: 'divider',
        overflow: 'hidden',
      })}
    >
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          px: 2.5,
          py: 1.75,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Typography variant="h6" fontWeight={700} color="text.primary">
          {title}
        </Typography>
        <Link component={RouterLink} to={viewAllTo} underline="hover" color="primary" sx={{ fontWeight: 600 }}>
          View all
        </Link>
      </Box>
      {loading && (
        <Box sx={{ p: 2.5 }}>
          <Skeleton variant="rounded" height={56} />
        </Box>
      )}
      {!loading && empty && (
        <Typography variant="body2" color="text.secondary" sx={{ px: 2.5, py: 2 }}>
          Nothing upcoming
        </Typography>
      )}
      {!loading && !empty && children}
    </Paper>
  );
}

function PanelRow({ primary, secondary, meta }) {
  return (
    <Box
      sx={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: 2,
        px: 2.5,
        py: 1.75,
        borderTop: 1,
        borderColor: 'divider',
        '&:first-of-type': { borderTop: 0 },
      }}
    >
      <Box>
        <Typography variant="body1" fontWeight={600} color="text.primary">
          {primary}
        </Typography>
        <Typography variant="caption" color="text.secondary" display="block">
          {secondary}
        </Typography>
      </Box>
      <Typography variant="body2" fontWeight={600} color="text.primary" sx={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
        {meta}
      </Typography>
    </Box>
  );
}
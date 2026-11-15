import React, { useCallback, useEffect, useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import EventBusyOutlinedIcon from '@mui/icons-material/EventBusyOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Pagination from '@mui/material/Pagination';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import BookingCard from '../components/booking/BookingCard';
import BookingStatusTabs from '../components/booking/BookingStatusTabs';
import ErrorMessage from '../components/common/ErrorMessage';
import PassengerPageShell from '../components/layout/PassengerPageShell';
import { PAGE_SIZE } from '../components/common/Pagination';
import { bookingService } from '../services/bookingService';
import { userService } from '../services/userService';
import { surfaceBorderRadius } from '../theme/surfaceRadius';

const EMPTY_COPY = {
  upcoming: {
    title: 'No upcoming bookings',
    hint: 'Search a route to book your next trip.',
  },
  past: {
    title: 'No past bookings',
    hint: 'Your completed trips will show up here.',
  },
  cancelled: {
    title: 'No cancelled bookings',
    hint: 'Cancelled trips will appear in this list.',
  },
};

export default function BookingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get('status') || 'upcoming';
  const page = Math.max(1, Number(searchParams.get('page') || '1'));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tabCounts, setTabCounts] = useState({ upcoming: 0, past: 0, cancelled: 0 });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await bookingService.listMine({ status, page, limit: PAGE_SIZE }));
    } catch (err) {
      setData(null);
      setError(
        err.status === 403 ? err.message || "You don't have access." : err.message || 'Could not load bookings.'
      );
    } finally {
      setLoading(false);
    }
  }, [status, page]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    let active = true;
    userService
      .getDashboard()
      .then((dashboard) => {
        if (!active || !dashboard) return;
        setTabCounts({
          upcoming: Number(dashboard.upcoming_count) || 0,
          past: Number(dashboard.past_count) || 0,
          cancelled: Number(dashboard.cancelled_count) || 0,
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const setTab = (nextStatus) => {
    const params = new URLSearchParams();
    params.set('status', nextStatus);
    setSearchParams(params);
  };

  const handlePageChange = (_, nextPage) => {
    const params = new URLSearchParams(searchParams);
    params.set('status', status);
    if (nextPage > 1) params.set('page', String(nextPage));
    else params.delete('page');
    setSearchParams(params);
  };

  const items = data?.items || [];
  const safeLimit = Math.max(1, Number(data?.limit) || PAGE_SIZE);
  const safeTotal = Math.max(Number(data?.total) || 0, items.length);
  const totalPages = Math.max(1, Math.ceil(safeTotal / safeLimit));
  const current = Math.min(Math.max(1, Number(data?.page) || page), totalPages);
  const start = safeTotal === 0 ? 0 : (current - 1) * safeLimit + 1;
  const end = Math.min(safeTotal, current * safeLimit);
  const empty = EMPTY_COPY[status] || EMPTY_COPY.upcoming;
  const showPager = !loading && !error && items.length > 0;

  return (
    <PassengerPageShell>
      <Typography variant="h4" component="h1" fontWeight={700} color="text.primary" sx={{ mb: 3 }}>
        My Bookings
      </Typography>

      <BookingStatusTabs value={status} onChange={setTab} counts={tabCounts} />

      {error && <ErrorMessage message={error} onRetry={load} />}

      {loading && (
        <Stack spacing={2}>
          {[0, 1].map((key) => (
            <Skeleton
              key={key}
              variant="rounded"
              height={108}
              sx={{ borderRadius: surfaceBorderRadius }}
            />
          ))}
        </Stack>
      )}

      {!loading && !error && items.length === 0 && (
        <Box sx={{ textAlign: 'center', py: 6 }}>
          <EventBusyOutlinedIcon sx={{ fontSize: 48, color: 'action.disabled', mb: 2 }} />
          <Typography variant="h6" fontWeight={600} color="text.primary" gutterBottom>
            {empty.title}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            {empty.hint}
          </Typography>
          {status === 'upcoming' && (
            <Button component={RouterLink} to="/" variant="contained" color="primary" size="large">
              Search buses
            </Button>
          )}
        </Box>
      )}

      {!loading && items.length > 0 && (
        <Stack spacing={2} sx={{ pb: 2 }}>
          {items.map((booking) => (
            <BookingCard key={booking.id} booking={booking} listStatus={status} />
          ))}

          {showPager && (
            <Box
              component="nav"
              aria-label="Bookings pagination"
              sx={{
                display: 'flex',
                flexDirection: { xs: 'column', sm: 'row' },
                justifyContent: 'space-between',
                alignItems: { xs: 'flex-start', sm: 'center' },
                gap: 2,
                pt: 2,
                width: '100%',
              }}
            >
              <Typography variant="body2" color="text.secondary">
                Showing {start}–{end} of {safeTotal}
              </Typography>
              <Pagination
                color="primary"
                shape="rounded"
                page={current}
                count={totalPages}
                onChange={handlePageChange}
              />
            </Box>
          )}
        </Stack>
      )}
    </PassengerPageShell>
  );
}
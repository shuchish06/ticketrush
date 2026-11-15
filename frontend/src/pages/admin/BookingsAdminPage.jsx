import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import AdminLayout from '../../components/admin/AdminLayout';
import AdminConfirmDialog from '../../components/admin/AdminConfirmDialog';
import AdminStatusChip from '../../components/admin/AdminStatusChip';
import DataTableCard from '../../components/admin/DataTableCard';
import TablePaginationBar from '../../components/admin/TablePaginationBar';
import {
  tableBodyCellSx,
  tableHeadCellSx,
  tableRowHoverSx,
} from '../../components/admin/adminTableStyles';
import ErrorMessage from '../../components/common/ErrorMessage';
import Notice from '../../components/common/Notice';
import { PAGE_SIZE } from '../../components/common/Pagination';
import { adminService } from '../../services/adminService';
import { formatDepartureParts } from '../../utils/format';
import { formatRupee } from '../../utils/bookingUi';
import { surfaceBorderRadius } from '../../theme/surfaceRadius';

const filterPaperSx = () => ({
  borderRadius: surfaceBorderRadius,
  p: 3,
  display: 'flex',
  flexWrap: 'wrap',
  gap: 2,
  alignItems: 'flex-end',
  mb: 3,
});

function bookingCanCancel(booking) {
  const state = String(booking.state || booking.status || '').toLowerCase();
  return booking.status !== 'cancelled' && state !== 'cancelled' && state !== 'past';
}

export default function BookingsAdminPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [blocked, setBlocked] = useState(null);
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const filters = {
    status: searchParams.get('status') || '',
    trip_id: searchParams.get('trip_id') || '',
    date: searchParams.get('date') || '',
    user: searchParams.get('user') || '',
    page: searchParams.get('page') || '1',
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await adminService.listBookings({ ...filters, limit: PAGE_SIZE }));
    } catch (err) {
      setData(null);
      setError(err.message || 'Could not load bookings.');
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams.toString()]);

  useEffect(() => {
    load();
  }, [load]);

  const apply = (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    ['status', 'trip_id', 'date', 'user'].forEach((key) => {
      const value = String(form.get(key) || '').trim();
      if (value) params.set(key, value);
    });
    setSearchParams(params);
  };

  const clearFilters = () => setSearchParams(new URLSearchParams());

  const cancel = async () => {
    if (!pending) return;
    setBusy(true);
    setNotice('');
    try {
      await adminService.cancelBooking(pending.id);
      setPending(null);
      setNotice('Booking cancelled for the passenger.');
      await load();
    } catch (err) {
      setPending(null);
      setBlocked({
        title: 'This booking cannot be cancelled',
        message: err.message || 'Could not cancel that booking.',
      });
    } finally {
      setBusy(false);
    }
  };

  const items = data?.items || [];
  const hasFilters = Boolean(filters.status || filters.trip_id || filters.date || filters.user);

  return (
    <AdminLayout>
      <Typography variant="h4" component="h1" fontWeight={700} color="text.primary" sx={{ mb: 3 }}>
        All bookings
      </Typography>

      <Paper component="form" onSubmit={apply} variant="outlined" sx={filterPaperSx}>
        <TextField select label="Status" name="status" defaultValue={filters.status} sx={{ minWidth: 160 }}>
          <MenuItem value="">All</MenuItem>
          <MenuItem value="confirmed">Confirmed</MenuItem>
          <MenuItem value="cancelled">Cancelled</MenuItem>
          <MenuItem value="upcoming">Upcoming</MenuItem>
          <MenuItem value="past">Past</MenuItem>
        </TextField>
        <TextField label="Trip id" name="trip_id" defaultValue={filters.trip_id} sx={{ minWidth: 160 }} />
        <TextField
          label="Departure date"
          name="date"
          type="date"
          defaultValue={filters.date}
          InputLabelProps={{ shrink: true }}
        />
        <TextField
          label="User"
          name="user"
          placeholder="Name, email, or id"
          defaultValue={filters.user}
          sx={{ minWidth: 220 }}
        />
        <Button type="submit" variant="contained" size="large" sx={{ minHeight: 56 }}>
          Filter
        </Button>
      </Paper>

      <Notice message={notice} />
      {error && <ErrorMessage message={error} onRetry={load} />}

      {loading && (
        <Skeleton variant="rounded" height={320} sx={{ borderRadius: surfaceBorderRadius }} />
      )}

      {!loading && !error && items.length === 0 && (
        <Box sx={{ textAlign: 'center', py: 6 }}>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
            No bookings match these filters.
          </Typography>
          {hasFilters && (
            <Button variant="outlined" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </Box>
      )}

      {!loading && items.length > 0 && (
        <DataTableCard aria-label="Bookings">
          <TableHead>
            <TableRow>
              {['Passenger', 'Trip', 'Seats', 'Price', 'Status', ''].map((heading) => (
                <TableCell key={heading || 'actions'} component="th" scope="col" sx={tableHeadCellSx}>
                  {heading}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((booking) => {
              const departure = formatDepartureParts(booking.departure_time);
              const statusLabel = booking.state || booking.status;

              return (
                <TableRow key={booking.id} sx={tableRowHoverSx}>
                  <TableCell sx={tableBodyCellSx}>
                    <Typography fontWeight={600}>
                      {booking.display_name || booking.email || booking.user_id}
                    </Typography>
                    {booking.email && (
                      <Typography variant="caption" color="text.secondary" display="block">
                        {booking.email}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell sx={tableBodyCellSx}>
                    <Typography fontWeight={600}>
                      {booking.origin} → {booking.destination}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {departure.time} · {departure.date}
                    </Typography>
                  </TableCell>
                  <TableCell sx={tableBodyCellSx}>
                    {(booking.seats || []).map((seat) => seat.seat_number).join(', ') || '—'}
                  </TableCell>
                  <TableCell sx={tableBodyCellSx}>{formatRupee(booking.total_price)}</TableCell>
                  <TableCell sx={tableBodyCellSx}>
                    <AdminStatusChip status={statusLabel} />
                  </TableCell>
                  <TableCell sx={tableBodyCellSx}>
                    {bookingCanCancel(booking) ? (
                      <Button size="small" variant="outlined" color="error" onClick={() => setPending(booking)}>
                        Cancel
                      </Button>
                    ) : (
                      <Button size="small" variant="outlined" disabled>
                        Cancel
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </DataTableCard>
      )}

      {!loading && items.length > 0 && (
        <TablePaginationBar
          page={data.page || Number(filters.page)}
          total={data.total || 0}
          limit={data.limit || PAGE_SIZE}
          onPageChange={(nextPage) => {
            const params = new URLSearchParams(searchParams);
            if (nextPage > 1) params.set('page', String(nextPage));
            else params.delete('page');
            setSearchParams(params);
          }}
        />
      )}

      <AdminConfirmDialog
        open={Boolean(pending)}
        title="Cancel this passenger's booking?"
        message={
          pending
            ? `This frees the seats on ${pending.origin} → ${pending.destination}. An admin can cancel after departure.`
            : ''
        }
        confirmLabel="Cancel booking"
        cancelLabel="Keep booking"
        destructive
        busy={busy}
        onConfirm={cancel}
        onCancel={() => setPending(null)}
      />
      <AdminConfirmDialog
        open={Boolean(blocked)}
        alert
        title={blocked?.title || 'This cannot be done'}
        message={blocked?.message || ''}
        confirmLabel="OK"
        onCancel={() => setBlocked(null)}
      />
    </AdminLayout>
  );
}
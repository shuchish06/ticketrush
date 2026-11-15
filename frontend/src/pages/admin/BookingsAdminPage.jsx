import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import dayjs from 'dayjs';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';

import AdminLayout from '../../components/admin/AdminLayout';
import AdminConfirmDialog from '../../components/admin/AdminConfirmDialog';
import DataTableCard from '../../components/admin/DataTableCard';
import TablePaginationBar from '../../components/admin/TablePaginationBar';
import ErrorMessage from '../../components/common/ErrorMessage';
import { PAGE_SIZE } from '../../components/common/Pagination';
import { adminService } from '../../services/adminService';
import { useToast } from '../../context/ToastContext';
import { formatRupee } from '../../utils/bookingUi';
import { surfaceBorderRadius } from '../../theme/surfaceRadius';

const statCardSx = {
  borderRadius: surfaceBorderRadius,
  p: '20px 24px',
  backgroundColor: '#ffffff',
  border: '1px solid #E0ECE7',
  boxShadow: '0 2px 8px rgba(22, 59, 50, 0.04)',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
};

const filterPaperSx = {
  borderRadius: surfaceBorderRadius,
  p: '16px 20px',
  display: 'flex',
  flexWrap: 'wrap',
  gap: 2,
  alignItems: 'center',
  backgroundColor: '#ffffff',
  border: '1px solid #E0ECE7',
  boxShadow: '0 2px 8px rgba(22, 59, 50, 0.04)',
  mb: 2.5,
};

const inputFieldSx = {
  '& .MuiOutlinedInput-root': {
    borderRadius: '8px',
    backgroundColor: '#ffffff',
  },
  '& input': {
    py: 1.05,
    fontSize: '0.9rem',
  },
};

const dateFieldSx = {
  '& .MuiOutlinedInput-root': {
    borderRadius: '8px',
    backgroundColor: '#ffffff',
    paddingRight: '8px',
  },
  '& input': {
    py: 1.05,
    fontSize: '0.9rem',
    boxSizing: 'border-box',
  },
};

const tableHeadCellSx = {
  py: 1.5,
  px: 2.5,
  fontSize: '0.72rem',
  fontWeight: 700,
  letterSpacing: '0.05em',
  color: '#526661',
  textTransform: 'uppercase',
  borderBottom: '1px solid #E0ECE7',
  backgroundColor: '#FFFFFF',
};

const tableBodyCellSx = {
  py: 2,
  px: 2.5,
  borderBottom: '1px solid #F0F6F3',
  verticalAlign: 'middle',
};

const tableRowHoverSx = {
  '&:hover': {
    backgroundColor: '#F9FDFB',
  },
};

function bookingCanCancel(booking) {
  const state = String(booking.state || booking.status || '').toLowerCase();
  return booking.status !== 'cancelled' && state !== 'cancelled';
}

function getInitials(name = '', email = '') {
  const clean = (name || '').trim();
  if (clean) {
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return clean[0].toUpperCase();
  }
  const cleanEmail = (email || '').trim();
  if (cleanEmail) {
    return cleanEmail[0].toUpperCase();
  }
  return '?';
}

function BookingStatusBadge({ status, state }) {
  const normalized = (status === 'cancelled' || state === 'cancelled') ? 'cancelled' : (state || status || 'upcoming').toLowerCase();

  if (normalized === 'cancelled') {
    return (
      <Box
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 0.75,
          px: 1.5,
          py: 0.5,
          borderRadius: '16px',
          backgroundColor: '#FEF2F2',
          border: '1px solid #FEE2E2',
          color: '#991B1B',
          fontSize: '0.8rem',
          fontWeight: 600,
        }}
      >
        <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: '#EF4444' }} />
        Cancelled
      </Box>
    );
  }

  if (normalized === 'past') {
    return (
      <Box
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 0.75,
          px: 1.5,
          py: 0.5,
          borderRadius: '16px',
          backgroundColor: '#F3F4F6',
          border: '1px solid #E5E7EB',
          color: '#374151',
          fontSize: '0.8rem',
          fontWeight: 600,
        }}
      >
        <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: '#6B7280' }} />
        Past
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        px: 1.5,
        py: 0.5,
        borderRadius: '16px',
        backgroundColor: '#ECFDF5',
        border: '1px solid #D1FAE5',
        color: '#065F46',
        fontSize: '0.8rem',
        fontWeight: 600,
      }}
    >
      <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: '#10B981' }} />
      Upcoming
    </Box>
  );
}

export default function BookingsAdminPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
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
    const params = new URLSearchParams(searchParams);
    ['user', 'trip_id', 'date'].forEach((key) => {
      const value = String(form.get(key) || '').trim();
      if (value) params.set(key, value);
      else params.delete(key);
    });
    params.delete('page');
    setSearchParams(params);
  };

  const clearFilters = () => {
    const params = new URLSearchParams();
    if (filters.status) {
      params.set('status', filters.status);
    }
    setSearchParams(params);
  };

  const cancel = async () => {
    if (!pending) return;
    setBusy(true);
    const target = pending;
    try {
      await adminService.cancelBooking(target.id);
      setPending(null);
      toast.success({
        title: 'Booking cancelled',
        message: `Booking cancelled on ${target.origin} → ${target.destination}.`,
      });
      await load();
    } catch (err) {
      setPending(null);
      toast.error({
        title: 'This booking cannot be cancelled',
        message: err.message || 'Could not cancel that booking.',
      });
    } finally {
      setBusy(false);
    }
  };

  const items = data?.items || [];
  const statusCounts = data?.status_counts || {
    all: data?.total || 0,
    upcoming: 0,
    cancelled: 0,
    past: 0,
  };

  const pageValue = items.reduce((sum, item) => sum + (Number(item.total_price) || 0), 0);
  const hasFilters = Boolean(filters.trip_id || filters.date || filters.user);

  const exportCSV = () => {
    if (!items.length) return;
    const headers = [
      'Booking ID',
      'Passenger Name',
      'Passenger Email',
      'Origin',
      'Destination',
      'Departure Time',
      'Seats',
      'Price (INR)',
      'Status',
    ];
    const rows = items.map((b) => [
      b.id,
      `"${(b.display_name || '').replace(/"/g, '""')}"`,
      `"${(b.email || '').replace(/"/g, '""')}"`,
      `"${(b.origin || '').replace(/"/g, '""')}"`,
      `"${(b.destination || '').replace(/"/g, '""')}"`,
      `"${(b.departure_time || '').replace(/"/g, '""')}"`,
      `"${(b.seats || []).map((s) => s.seat_number).join('; ')}"`,
      b.total_price,
      b.state || b.status,
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `bookings_${dayjs().format('YYYY-MM-DD')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const statusPills = [
    { key: '', label: 'All', count: statusCounts.all },
    { key: 'upcoming', label: 'Upcoming', count: statusCounts.upcoming },
    { key: 'cancelled', label: 'Cancelled', count: statusCounts.cancelled },
  ];

  return (
    <AdminLayout>
      {/* PAGE HEADER */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          justifyContent: 'space-between',
          alignItems: { xs: 'flex-start', sm: 'flex-start' },
          gap: 2,
          mb: 3,
        }}
      >
        <Box>
          <Typography
            variant="h4"
            component="h1"
            fontWeight={800}
            color="#111827"
            sx={{ mb: 0.5, letterSpacing: '-0.02em' }}
          >
            Bookings
          </Typography>
          <Typography variant="body2" color="#6B7280">
            Find, review and cancel passenger bookings.
          </Typography>
        </Box>

        <Button
          variant="outlined"
          startIcon={<FileDownloadOutlinedIcon fontSize="small" />}
          onClick={exportCSV}
          disabled={loading || items.length === 0}
          sx={{
            borderColor: '#D1D5DB',
            color: '#374151',
            textTransform: 'none',
            fontWeight: 600,
            fontSize: '0.875rem',
            borderRadius: '8px',
            px: 2,
            py: 0.85,
            backgroundColor: '#ffffff',
            '&:hover': {
              borderColor: '#9CA3AF',
              backgroundColor: '#F9FAFB',
            },
          }}
        >
          Export CSV
        </Button>
      </Box>

      {/* TOP STAT CARDS (ROW OF 4) */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr 1fr', md: '1fr 1fr 1fr 1.3fr' },
          gap: 2.5,
          mb: 3,
        }}
      >
        {/* Card 1: Total bookings */}
        <Paper variant="outlined" sx={statCardSx}>
          <Typography variant="h4" fontWeight={800} color="text.primary" sx={{ mb: 0.5, lineHeight: 1 }}>
            {statusCounts.all}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Total bookings
          </Typography>
        </Paper>

        {/* Card 2: Upcoming */}
        <Paper variant="outlined" sx={statCardSx}>
          <Typography variant="h4" fontWeight={800} color="text.primary" sx={{ mb: 0.5, lineHeight: 1 }}>
            {statusCounts.upcoming}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Upcoming
          </Typography>
        </Paper>

        {/* Card 3: Cancelled */}
        <Paper variant="outlined" sx={statCardSx}>
          <Typography variant="h4" fontWeight={800} color="text.primary" sx={{ mb: 0.5, lineHeight: 1 }}>
            {statusCounts.cancelled}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Cancelled
          </Typography>
        </Paper>

        {/* Card 4: Value on this page */}
        <Paper variant="outlined" sx={statCardSx}>
          <Typography variant="h4" fontWeight={800} color="text.primary" sx={{ mb: 0.5, lineHeight: 1 }}>
            {formatRupee(pageValue)}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Value on this page
          </Typography>
        </Paper>
      </Box>

      {/* FILTER BAR CARD */}
      <Paper
        component="form"
        key={`${filters.user}-${filters.trip_id}-${filters.date}`}
        onSubmit={apply}
        variant="outlined"
        sx={filterPaperSx}
      >
        <TextField
          name="user"
          placeholder="Search passenger name or email"
          defaultValue={filters.user}
          size="small"
          sx={{ flex: '1 1 280px', minWidth: 220, ...inputFieldSx }}
        />
        <TextField
          name="trip_id"
          placeholder="Trip ID"
          defaultValue={filters.trip_id}
          size="small"
          sx={{ width: { xs: '100%', sm: 140 }, ...inputFieldSx }}
        />
        <TextField
          name="date"
          type="date"
          defaultValue={filters.date}
          size="small"
          sx={{ width: { xs: '100%', sm: 160 }, ...dateFieldSx }}
        />
        <Button
          type="submit"
          variant="contained"
          size="medium"
          sx={{
            backgroundColor: '#2B7A68',
            '&:hover': { backgroundColor: '#216354' },
            borderRadius: '8px',
            textTransform: 'none',
            fontWeight: 600,
            px: 2.5,
            py: 0.95,
          }}
        >
          Apply filters
        </Button>
        <Button
          type="button"
          onClick={clearFilters}
          sx={{
            color: '#2B7A68',
            textTransform: 'none',
            fontWeight: 600,
            minWidth: 'auto',
            p: 1,
            '&:hover': { backgroundColor: 'transparent', textDecoration: 'underline' },
          }}
        >
          Clear
        </Button>
      </Paper>

      {/* PILL STATUS TABS */}
      <Stack direction="row" spacing={1.5} sx={{ mb: 2.5 }}>
        {statusPills.map((pill) => {
          const active = (filters.status || '') === pill.key;
          return (
            <Button
              key={pill.key}
              onClick={() => {
                const next = new URLSearchParams(searchParams);
                if (pill.key) next.set('status', pill.key);
                else next.delete('status');
                next.delete('page');
                setSearchParams(next);
              }}
              sx={{
                borderRadius: '24px',
                textTransform: 'none',
                fontSize: '0.85rem',
                fontWeight: active ? 700 : 500,
                px: 2,
                py: 0.6,
                minWidth: 'auto',
                lineHeight: 1.2,
                backgroundColor: active ? '#163B32' : '#ffffff',
                color: active ? '#ffffff' : '#374151',
                border: active ? '1px solid #163B32' : '1px solid #E0ECE7',
                '&:hover': {
                  backgroundColor: active ? '#122E27' : '#F4F9F6',
                  borderColor: active ? '#122E27' : '#C7DDD4',
                },
              }}
            >
              {pill.label} · {pill.count}
            </Button>
          );
        })}
      </Stack>

      {error && <ErrorMessage message={error} onRetry={load} />}

      {loading && (
        <Skeleton variant="rounded" height={320} sx={{ borderRadius: surfaceBorderRadius }} />
      )}

      {!loading && !error && items.length === 0 && (
        <Box sx={{ textAlign: 'center', py: 6, backgroundColor: '#ffffff', borderRadius: surfaceBorderRadius, border: '1px solid #E0ECE7' }}>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
            No bookings match these filters.
          </Typography>
          {(hasFilters || filters.status) && (
            <Button variant="outlined" onClick={() => setSearchParams(new URLSearchParams())}>
              Clear all filters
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
              const dt = dayjs(booking.departure_time);
              const timeStr = dt.isValid() ? dt.format('h:mm A') : '—';
              const dateStr = dt.isValid() ? dt.format('ddd, D MMM') : '—';
              const initials = getInitials(booking.display_name, booking.email);

              return (
                <TableRow key={booking.id} sx={tableRowHoverSx}>
                  {/* Passenger */}
                  <TableCell sx={tableBodyCellSx}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Box
                        sx={{
                          width: 36,
                          height: 36,
                          borderRadius: '50%',
                          backgroundColor: '#D1FAE5',
                          color: '#065F46',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: '0.85rem',
                          flexShrink: 0,
                        }}
                      >
                        {initials}
                      </Box>
                      <Box>
                        <Typography fontWeight={700} fontSize="0.9rem" color="#111827">
                          {booking.display_name || booking.email || booking.user_id}
                        </Typography>
                        {booking.email && (
                          <Typography variant="caption" color="#6B7280" display="block">
                            {booking.email}
                          </Typography>
                        )}
                      </Box>
                    </Box>
                  </TableCell>

                  {/* Trip */}
                  <TableCell sx={tableBodyCellSx}>
                    <Typography fontWeight={700} fontSize="0.9rem" color="#111827">
                      {booking.origin} → {booking.destination}
                    </Typography>
                    <Typography variant="caption" color="#6B7280" display="block">
                      {timeStr} · {dateStr}
                    </Typography>
                  </TableCell>

                  {/* Seats */}
                  <TableCell sx={tableBodyCellSx}>
                    <Stack direction="row" spacing={0.8} flexWrap="wrap" useFlexGap>
                      {(booking.seats && booking.seats.length > 0) ? (
                        booking.seats.map((seat, idx) => (
                          <Box
                            key={seat.seat_number || idx}
                            sx={{
                              minWidth: 28,
                              height: 28,
                              px: 0.75,
                              borderRadius: '6px',
                              backgroundColor: '#ECFDF5',
                              border: '1px solid #A7F3D0',
                              color: '#065F46',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 700,
                              fontSize: '0.75rem',
                            }}
                          >
                            {seat.seat_number}
                          </Box>
                        ))
                      ) : (
                        <Typography variant="body2" color="text.secondary">
                          —
                        </Typography>
                      )}
                    </Stack>
                  </TableCell>

                  {/* Price */}
                  <TableCell sx={tableBodyCellSx}>
                    <Typography fontWeight={700} fontSize="0.95rem" color="#111827">
                      {formatRupee(booking.total_price)}
                    </Typography>
                  </TableCell>

                  {/* Status */}
                  <TableCell sx={tableBodyCellSx}>
                    <BookingStatusBadge status={booking.status} state={booking.state} />
                  </TableCell>

                  {/* Action */}
                  <TableCell sx={{ ...tableBodyCellSx, textAlign: 'right' }}>
                    {bookingCanCancel(booking) ? (
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => setPending(booking)}
                        sx={{
                          borderColor: '#FECACA',
                          color: '#DC2626',
                          textTransform: 'none',
                          fontWeight: 600,
                          borderRadius: '8px',
                          px: 1.8,
                          py: 0.5,
                          backgroundColor: '#ffffff',
                          '&:hover': {
                            borderColor: '#F87171',
                            backgroundColor: '#FEF2F2',
                          },
                        }}
                      >
                        Cancel booking
                      </Button>
                    ) : (
                      <Button
                        size="small"
                        variant="outlined"
                        disabled
                        sx={{
                          borderColor: '#E5E7EB',
                          color: '#9CA3AF !important',
                          textTransform: 'none',
                          fontWeight: 600,
                          borderRadius: '8px',
                          px: 1.8,
                          py: 0.5,
                        }}
                      >
                        Cancel booking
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
          page={data?.page || Number(filters.page)}
          total={data?.total || 0}
          limit={data?.limit || PAGE_SIZE}
          itemLabel="bookings"
          onPageChange={(nextPage) => {
            const params = new URLSearchParams(searchParams);
            if (nextPage > 1) params.set('page', String(nextPage));
            else params.delete('page');
            setSearchParams(params);
          }}
        />
      )}

      {/* CANCEL CONFIRMATION DIALOG */}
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

      {/* BLOCKED ALERT DIALOG */}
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

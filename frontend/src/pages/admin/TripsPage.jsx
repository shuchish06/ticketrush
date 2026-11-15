import React, { useCallback, useEffect, useState } from 'react';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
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
import AddIcon from '@mui/icons-material/Add';
import DirectionsBusIcon from '@mui/icons-material/DirectionsBus';
import TrainIcon from '@mui/icons-material/Train';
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
import { formatRupee, modeLabel } from '../../utils/bookingUi';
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

export default function TripsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [blocked, setBlocked] = useState(null);
  const filters = {
    mode: searchParams.get('mode') || '',
    status: searchParams.get('status') || '',
    route_id: searchParams.get('route_id') || '',
    date: searchParams.get('date') || '',
    page: searchParams.get('page') || '1',
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [trips, routePage] = await Promise.all([
        adminService.listTrips({ ...filters, limit: PAGE_SIZE }),
        adminService.listRoutes({ page: 1, limit: 100 }),
      ]);
      setData(trips);
      setRoutes(routePage.items || []);
    } catch (err) {
      setData(null);
      setError(err.message || 'Could not load trips.');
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
    ['mode', 'status', 'route_id', 'date'].forEach((key) => {
      const value = String(form.get(key) || '');
      if (value) params.set(key, value);
    });
    setSearchParams(params);
  };

  const clearFilters = () => setSearchParams(new URLSearchParams());

  const removeTrip = async () => {
    if (!pending) return;
    setRemoving(true);
    setError('');
    setNotice('');
    try {
      const result = await adminService.deleteTrip(pending.id);
      setPending(null);
      setNotice(
        `Trip removed. ${result.bookings_removed} booking${result.bookings_removed === 1 ? '' : 's'} removed with it.`,
      );
      await load();
    } catch (err) {
      const name = pending ? `${pending.origin} → ${pending.destination}` : 'This trip';
      setPending(null);
      setBlocked({
        title: 'This trip cannot be removed',
        message: `${name} cannot be removed. ${err.message || 'Try again.'}`,
      });
    } finally {
      setRemoving(false);
    }
  };

  const items = data?.items || [];
  const total = data?.total || items.length;
  const hasFilters = Boolean(filters.mode || filters.status || filters.route_id || filters.date);

  return (
    <AdminLayout>
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={2} sx={{ mb: 3 }}>
        <Typography variant="h4" component="h1" fontWeight={700} color="text.primary">
          Trips
        </Typography>
        <Button component={RouterLink} to="/admin/trips/new" variant="contained" size="large" startIcon={<AddIcon />}>
          New trip
        </Button>
      </Stack>

      <Paper component="form" onSubmit={apply} variant="outlined" sx={filterPaperSx}>
        <TextField select label="Mode" name="mode" defaultValue={filters.mode} sx={{ minWidth: 140 }}>
          <MenuItem value="">All</MenuItem>
          <MenuItem value="bus">Bus</MenuItem>
          <MenuItem value="train">Train</MenuItem>
        </TextField>
        <TextField select label="Status" name="status" defaultValue={filters.status} sx={{ minWidth: 160 }}>
          <MenuItem value="">All</MenuItem>
          <MenuItem value="scheduled">Scheduled</MenuItem>
          <MenuItem value="cancelled">Cancelled</MenuItem>
        </TextField>
        <TextField select label="Route" name="route_id" defaultValue={filters.route_id} sx={{ minWidth: 220 }}>
          <MenuItem value="">All</MenuItem>
          {routes.map((route) => (
            <MenuItem key={route.id} value={route.id}>
              {route.origin} → {route.destination}
            </MenuItem>
          ))}
        </TextField>
        <TextField label="Date" name="date" type="date" defaultValue={filters.date} InputLabelProps={{ shrink: true }} />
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
            No trips match these filters.
          </Typography>
          {hasFilters && (
            <Button variant="outlined" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </Box>
      )}

      {!loading && items.length > 0 && (
        <>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {total} {total === 1 ? 'trip' : 'trips'}
          </Typography>
          <DataTableCard aria-label="Trips">
            <TableHead>
              <TableRow>
                {['Route', 'When', 'Class', 'Price', 'Seats', 'Status', ''].map((heading) => (
                  <TableCell key={heading || 'actions'} component="th" scope="col" sx={tableHeadCellSx}>
                    {heading}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((trip) => {
                const departure = formatDepartureParts(trip.departure_time);
                const arrival = trip.arrival_time ? formatDepartureParts(trip.arrival_time) : null;
                const booked = trip.seats_booked ?? 0;
                const seatTotal = trip.total_seats ?? 0;
                const seatPct = seatTotal > 0 ? Math.min(100, (booked / seatTotal) * 100) : 0;
                const ModeIcon = trip.mode === 'train' ? TrainIcon : DirectionsBusIcon;

                return (
                  <TableRow key={trip.id} sx={tableRowHoverSx}>
                    <TableCell sx={tableBodyCellSx}>
                      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                        <ModeIcon fontSize="small" color="action" aria-hidden />
                        <AdminStatusChip status={trip.mode} label={modeLabel(trip.mode)} />
                        <Typography component="span" fontWeight={600}>
                          {trip.origin} → {trip.destination}
                        </Typography>
                      </Stack>
                    </TableCell>
                    <TableCell sx={tableBodyCellSx}>
                      <Typography fontWeight={600}>{departure.time}</Typography>
                      <Typography variant="caption" color="text.secondary" display="block">
                        {departure.date}
                      </Typography>
                      {arrival && (
                        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                          Arrives {arrival.time} · {arrival.date}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell sx={tableBodyCellSx}>{trip.vehicle_class || '—'}</TableCell>
                    <TableCell sx={tableBodyCellSx}>{formatRupee(trip.price)}</TableCell>
                    <TableCell sx={{ ...tableBodyCellSx, minWidth: 140 }}>
                      <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.5 }}>
                        {booked} / {seatTotal}
                      </Typography>
                      <LinearProgress variant="determinate" value={seatPct} />
                    </TableCell>
                    <TableCell sx={tableBodyCellSx}>
                      <AdminStatusChip status={trip.status} />
                    </TableCell>
                    <TableCell sx={tableBodyCellSx}>
                      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => navigate(`/admin/trips/${trip.id}`, { state: { trip } })}
                        >
                          Summary
                        </Button>
                        <Button size="small" variant="outlined" color="error" onClick={() => setPending(trip)}>
                          Remove
                        </Button>
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </DataTableCard>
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
        </>
      )}

      <AdminConfirmDialog
        open={Boolean(pending)}
        title="Remove this trip?"
        message={
          pending
            ? `${pending.origin} → ${pending.destination} on ${formatDepartureParts(pending.departure_time).date} · ${formatDepartureParts(pending.departure_time).time} will be deleted, including its seats and bookings. Cancelled trips are included. After every trip on a route is removed, that route can be deleted.`
            : ''
        }
        confirmLabel="Remove trip"
        cancelLabel="Keep trip"
        destructive
        busy={removing}
        onConfirm={removeTrip}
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
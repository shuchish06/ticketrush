import React, { useCallback, useEffect, useState } from 'react';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import dayjs from 'dayjs';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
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
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';

import AdminLayout from '../../components/admin/AdminLayout';
import AdminConfirmDialog from '../../components/admin/AdminConfirmDialog';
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

// Ensures dropdown arrow stays neatly inside the boundary
const selectFieldSx = {
  '& .MuiSelect-select': {
    paddingRight: '38px !important',
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: 'center',
  },
  '& .MuiSelect-icon': {
    right: '10px !important',
    position: 'absolute',
    pointerEvents: 'none',
  },
  '& .MuiOutlinedInput-root': {
    borderRadius: '8px',
    backgroundColor: '#ffffff',
  },
};

const statCardSx = {
  borderRadius: surfaceBorderRadius,
  p: '18px 22px',
  backgroundColor: '#ffffff',
  border: '1px solid #E0ECE7',
  boxShadow: '0 2px 8px rgba(22, 59, 50, 0.04)',
};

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
    const params = new URLSearchParams(searchParams);
    ['mode', 'route_id', 'date'].forEach((key) => {
      const value = String(form.get(key) || '');
      if (value) params.set(key, value);
      else params.delete(key);
    });
    params.set('page', '1');
    setSearchParams(params);
  };

  const clearFilters = () => setSearchParams(new URLSearchParams());

  const handleStatusPillClick = (statusKey) => {
    const params = new URLSearchParams(searchParams);
    if (!statusKey || statusKey === 'all') {
      params.delete('status');
    } else {
      params.set('status', statusKey);
    }
    params.set('page', '1');
    setSearchParams(params);
  };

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
  const total = data?.total ?? items.length;

  // Global status counts from backend or fallback to items
  const statusCounts = data?.status_counts || {
    all: total,
    scheduled: items.filter((t) => (t.status || 'scheduled') === 'scheduled').length,
    departed: items.filter((t) => t.status === 'departed').length,
    cancelled: items.filter((t) => t.status === 'cancelled').length,
  };

  const totalBookedSeatsOnPage = items.reduce((acc, t) => acc + (t.seats_booked || 0), 0);
  const totalSeatsOnPage = items.reduce((acc, t) => acc + (t.total_seats || 0), 0);
  const zeroBookingRoutesCount = items.filter((t) => (t.seats_booked || 0) === 0).length;

  const currentStatusPill = filters.status || 'all';

  return (
    <AdminLayout>
      {/* HEADER SECTION - pinned far right matching design */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          justifyContent: 'space-between',
          alignItems: { xs: 'flex-start', sm: 'center' },
          width: '100%',
          gap: 2,
          mb: 3,
        }}
      >
        <Box>
          <Typography variant="h4" component="h1" fontWeight={700} color="text.primary" sx={{ mb: 0.5 }}>
            Trips
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Schedule departures and track how full they are.
          </Typography>
        </Box>
        <Button
          component={RouterLink}
          to="/admin/trips/new"
          variant="contained"
          size="medium"
          startIcon={<AddIcon />}
          sx={{
            backgroundColor: '#2B7A68',
            '&:hover': { backgroundColor: '#216354' },
            borderRadius: '8px',
            textTransform: 'none',
            fontWeight: 600,
            px: 2.5,
            py: 1,
            flexShrink: 0,
            whiteSpace: 'nowrap',
          }}
        >
          New trip
        </Button>
      </Box>

      {/* TOP STAT CARDS (ROW OF 4) */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr 1fr', md: '1fr 1fr 1.3fr 1.3fr' },
          gap: 2.5,
          mb: 3,
        }}
      >
        {/* Card 1: Total trips */}
        <Paper variant="outlined" sx={statCardSx}>
          <Typography variant="h4" fontWeight={800} color="text.primary" sx={{ mb: 0.5, lineHeight: 1 }}>
            {statusCounts.all}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Total trips
          </Typography>
        </Paper>

        {/* Card 2: Scheduled */}
        <Paper variant="outlined" sx={statCardSx}>
          <Typography variant="h4" fontWeight={800} color="text.primary" sx={{ mb: 0.5, lineHeight: 1 }}>
            {statusCounts.scheduled}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Scheduled
          </Typography>
        </Paper>

        {/* Card 3: Seats booked (this page) */}
        <Paper variant="outlined" sx={statCardSx}>
          <Typography variant="h4" fontWeight={800} color="text.primary" sx={{ mb: 0.5, lineHeight: 1 }}>
            {totalBookedSeatsOnPage} / {totalSeatsOnPage}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Seats booked (this page)
          </Typography>
        </Paper>

        {/* Card 4: Routes with no bookings */}
        <Paper variant="outlined" sx={statCardSx}>
          <Typography variant="h4" fontWeight={800} color="text.primary" sx={{ mb: 0.5, lineHeight: 1 }}>
            {zeroBookingRoutesCount}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Routes with no bookings
          </Typography>
        </Paper>
      </Box>

      {/* FILTER BAR CARD */}
      <Paper
        component="form"
        onSubmit={apply}
        variant="outlined"
        sx={{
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
        }}
      >
        {/* Mode Dropdown */}
        <TextField
          select
          name="mode"
          size="small"
          defaultValue={filters.mode}
          sx={{ minWidth: 130, ...selectFieldSx }}
          SelectProps={{
            displayEmpty: true,
            renderValue: (val) => {
              if (!val) return <span style={{ color: '#888' }}>All modes</span>;
              return modeLabel(val);
            },
          }}
        >
          <MenuItem value="">All modes</MenuItem>
          <MenuItem value="bus">Bus</MenuItem>
          <MenuItem value="train">Train</MenuItem>
        </TextField>

        {/* Route Dropdown */}
        <TextField
          select
          name="route_id"
          size="small"
          defaultValue={filters.route_id}
          sx={{ flex: '1 1 260px', minWidth: 200, ...selectFieldSx }}
          SelectProps={{
            displayEmpty: true,
            renderValue: (val) => {
              if (!val) return <span style={{ color: '#888' }}>All routes</span>;
              const r = routes.find((item) => item.id === val);
              return r ? `${r.origin} → ${r.destination}` : 'All routes';
            },
          }}
        >
          <MenuItem value="">All routes</MenuItem>
          {routes.map((route) => (
            <MenuItem key={route.id} value={route.id}>
              {route.origin} → {route.destination}
            </MenuItem>
          ))}
        </TextField>

        {/* Clean Date Picker (No overlapping label) */}
        <TextField
          name="date"
          type="date"
          size="small"
          defaultValue={filters.date}
          sx={{
            minWidth: 160,
            '& input': { py: 1.05 },
            '& .MuiOutlinedInput-root': { borderRadius: '8px', backgroundColor: '#ffffff' },
          }}
        />

        {/* Apply Filters Button */}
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

        {/* Clear Button */}
        <Button
          type="button"
          variant="text"
          size="medium"
          onClick={clearFilters}
          sx={{
            color: '#476C60',
            textTransform: 'none',
            fontWeight: 600,
            '&:hover': { backgroundColor: 'transparent', color: '#163B32' },
          }}
        >
          Clear
        </Button>
      </Paper>

      {/* QUICK STATUS PILL TABS */}
      <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" sx={{ mb: 3 }}>
        {[
          { key: 'all', label: `All · ${statusCounts.all}` },
          { key: 'scheduled', label: `Scheduled · ${statusCounts.scheduled}` },
          { key: 'departed', label: `Departed · ${statusCounts.departed}` },
          { key: 'cancelled', label: `Cancelled · ${statusCounts.cancelled}` },
        ].map((pill) => {
          const isActive = currentStatusPill === pill.key;
          return (
            <Button
              key={pill.key}
              type="button"
              onClick={() => handleStatusPillClick(pill.key)}
              size="small"
              sx={{
                borderRadius: '999px',
                px: 2,
                py: 0.5,
                fontSize: '0.85rem',
                fontWeight: 600,
                textTransform: 'none',
                backgroundColor: isActive ? '#153C31' : '#ffffff',
                color: isActive ? '#ffffff' : '#33584D',
                border: isActive ? '1px solid #153C31' : '1px solid #D1E1DA',
                '&:hover': {
                  backgroundColor: isActive ? '#0E2922' : '#F2F8F5',
                  borderColor: isActive ? '#0E2922' : '#B8D5CB',
                },
              }}
            >
              {pill.label}
            </Button>
          );
        })}
      </Stack>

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
          <Button variant="outlined" onClick={clearFilters} sx={{ textTransform: 'none', borderRadius: '8px' }}>
            Clear filters
          </Button>
        </Box>
      )}

      {!loading && items.length > 0 && (
        <>
          {/* TRIPS TABLE */}
          <DataTableCard aria-label="Trips">
            <TableHead>
              <TableRow>
                <TableCell component="th" scope="col" sx={tableHeadCellSx}>ROUTE</TableCell>
                <TableCell component="th" scope="col" sx={tableHeadCellSx}>WHEN</TableCell>
                <TableCell component="th" scope="col" sx={tableHeadCellSx}>PRICE</TableCell>
                <TableCell component="th" scope="col" sx={tableHeadCellSx}>SEATS</TableCell>
                <TableCell component="th" scope="col" sx={tableHeadCellSx}>STATUS</TableCell>
                <TableCell component="th" scope="col" sx={{ ...tableHeadCellSx, textAlign: 'right' }}></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((trip) => {
                const departure = formatDepartureParts(trip.departure_time);
                const booked = trip.seats_booked ?? 0;
                const seatTotal = trip.total_seats ?? 0;
                const seatPct = seatTotal > 0 ? Math.min(100, (booked / seatTotal) * 100) : 0;
                const ModeIcon = trip.mode === 'train' ? TrainIcon : DirectionsBusIcon;
                const dateDisplay = dayjs(trip.departure_time).isValid()
                  ? dayjs(trip.departure_time).format('ddd, D MMM')
                  : departure.date;

                return (
                  <TableRow key={trip.id} sx={tableRowHoverSx}>
                    {/* ROUTE COLUMN */}
                    <TableCell sx={tableBodyCellSx}>
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <Box
                          sx={{
                            width: 38,
                            height: 38,
                            borderRadius: '8px',
                            backgroundColor: '#EDF6F3',
                            color: '#2B7A68',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <ModeIcon fontSize="small" />
                        </Box>
                        <Box>
                          <Typography fontWeight={700} color="#143D31" sx={{ fontSize: '0.95rem' }}>
                            {trip.origin} <span style={{ color: '#68877E', margin: '0 3px' }}>→</span> {trip.destination}
                          </Typography>
                          <Typography variant="caption" color="#68877E" sx={{ fontSize: '0.8rem' }}>
                            {modeLabel(trip.mode)} · {trip.vehicle_class || 'Seater'}
                          </Typography>
                        </Box>
                      </Stack>
                    </TableCell>

                    {/* WHEN COLUMN */}
                    <TableCell sx={tableBodyCellSx}>
                      <Typography fontWeight={700} color="#143D31" sx={{ fontSize: '0.95rem' }}>
                        {departure.time}
                      </Typography>
                      <Typography variant="caption" color="#68877E" sx={{ fontSize: '0.8rem', display: 'block' }}>
                        {dateDisplay}
                      </Typography>
                    </TableCell>

                    {/* PRICE COLUMN */}
                    <TableCell sx={tableBodyCellSx}>
                      <Typography fontWeight={700} color="#143D31" sx={{ fontSize: '0.95rem' }}>
                        {formatRupee(trip.price)}
                      </Typography>
                    </TableCell>

                    {/* SEATS COLUMN (COUNT + PROGRESS BAR) */}
                    <TableCell sx={{ ...tableBodyCellSx, minWidth: 150 }}>
                      <Typography variant="body2" fontWeight={600} color="#143D31" sx={{ fontSize: '0.85rem', mb: 0.6 }}>
                        {booked} / {seatTotal} booked
                      </Typography>
                      <LinearProgress
                        variant="determinate"
                        value={seatPct}
                        sx={{
                          height: 4,
                          borderRadius: 2,
                          backgroundColor: '#E0ECE7',
                          '& .MuiLinearProgress-bar': {
                            backgroundColor: '#2B7A68',
                            borderRadius: 2,
                          },
                        }}
                      />
                    </TableCell>

                    {/* STATUS COLUMN */}
                    <TableCell sx={tableBodyCellSx}>
                      {(() => {
                        const s = (trip.status || 'scheduled').toLowerCase();
                        let bg = '#F0F7FF';
                        let border = '#C8E1FF';
                        let color = '#0066CC';
                        if (s === 'cancelled') {
                          bg = '#FDF2F2';
                          border = '#F5C6CB';
                          color = '#D32F2F';
                        } else if (s === 'departed') {
                          bg = '#F4F5F7';
                          border = '#DFE1E6';
                          color = '#505F79';
                        }
                        return (
                          <Box
                            sx={{
                              display: 'inline-block',
                              px: 1.4,
                              py: 0.4,
                              borderRadius: '6px',
                              fontSize: '0.8rem',
                              fontWeight: 600,
                              backgroundColor: bg,
                              border: `1px solid ${border}`,
                              color,
                              textTransform: 'capitalize',
                            }}
                          >
                            {trip.status || 'Scheduled'}
                          </Box>
                        );
                      })()}
                    </TableCell>

                    {/* ACTIONS COLUMN */}
                    <TableCell sx={{ ...tableBodyCellSx, textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <Stack direction="row" spacing={1} justifyContent="flex-end" alignItems="center">
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => navigate(`/admin/trips/${trip.id}`, { state: { trip } })}
                          sx={{
                            borderColor: '#D1E1DA',
                            color: '#153C31',
                            borderRadius: '8px',
                            fontWeight: 600,
                            textTransform: 'none',
                            px: 1.8,
                            py: 0.5,
                            '&:hover': {
                              backgroundColor: '#EDF6F3',
                              borderColor: '#2B7A68',
                            },
                          }}
                        >
                          Summary
                        </Button>
                        <IconButton
                          size="small"
                          onClick={() => setPending(trip)}
                          title="Remove trip"
                          sx={{
                            border: '1.5px solid #F5C6CB',
                            color: '#D32F2F',
                            borderRadius: '8px',
                            p: 0.65,
                            '&:hover': {
                              backgroundColor: '#FDF2F2',
                              borderColor: '#E57373',
                            },
                          }}
                        >
                          <DeleteOutlinedIcon fontSize="small" />
                        </IconButton>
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

      {/* CONFIRMATION DIALOGS */}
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

import React, { useCallback, useEffect, useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate, useParams } from 'react-router-dom';
import dayjs from 'dayjs';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';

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
import { PAGE_SIZE } from '../../components/common/Pagination';
import { adminService } from '../../services/adminService';
import { tripService } from '../../services/tripService';
import { useToast } from '../../context/ToastContext';
import { toDateTimeLocal, toIso } from '../../utils/format';
import { formatRupee, modeLabel } from '../../utils/bookingUi';
import { surfaceBorderRadius } from '../../theme/surfaceRadius';

const cardPaperSx = {
  borderRadius: surfaceBorderRadius,
  p: { xs: 2.5, sm: 3 },
  backgroundColor: '#ffffff',
  border: '1px solid #E0ECE7',
  boxShadow: '0 2px 8px rgba(22, 59, 50, 0.04)',
};

const statCardSx = {
  borderRadius: surfaceBorderRadius,
  p: '18px 22px',
  backgroundColor: '#ffffff',
  border: '1px solid #E0ECE7',
  boxShadow: '0 2px 8px rgba(22, 59, 50, 0.04)',
};

const inputFieldSx = {
  '& .MuiOutlinedInput-root': {
    borderRadius: '8px',
    backgroundColor: '#ffffff',
  },
};

export default function TripSummaryPage() {
  const { tripId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const location = useLocation();
  const passed = location.state?.trip?.id === tripId ? location.state.trip : null;

  const [trip, setTrip] = useState(passed);
  const [summary, setSummary] = useState(null);
  const [bookings, setBookings] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Form field state
  const [departure, setDeparture] = useState(toDateTimeLocal(passed?.departure_time));
  const [arrival, setArrival] = useState(toDateTimeLocal(passed?.arrival_time));
  const [price, setPrice] = useState(passed?.price != null ? String(passed.price) : '');
  const [savedValues, setSavedValues] = useState({
    departure: toDateTimeLocal(passed?.departure_time),
    arrival: toDateTimeLocal(passed?.arrival_time),
    price: passed?.price != null ? String(passed.price) : '',
  });

  // Dialog state
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false);
  const [blocked, setBlocked] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [stats, people, adminTrip] = await Promise.all([
        adminService.tripSummary(tripId),
        adminService.tripBookings(tripId, { page, limit: PAGE_SIZE }),
        adminService.getTrip(tripId).catch(() => tripService.getTrip(tripId).catch(() => null)),
      ]);

      setSummary(stats);
      setBookings(people);

      const resolvedTrip = adminTrip || passed;
      if (resolvedTrip) {
        setTrip(resolvedTrip);
        const dep = toDateTimeLocal(resolvedTrip.departure_time);
        const arr = toDateTimeLocal(resolvedTrip.arrival_time);
        const pr = resolvedTrip.price != null ? String(resolvedTrip.price) : '';
        setDeparture(dep);
        setArrival(arr);
        setPrice(pr);
        setSavedValues({ departure: dep, arrival: arr, price: pr });
      }
    } catch (err) {
      setError(err.status === 404 ? 'Trip not found.' : err.message || 'Could not load this trip.');
    } finally {
      setLoading(false);
    }
  }, [tripId, page, passed]);

  useEffect(() => {
    load();
  }, [load]);

  const discardChanges = () => {
    setDeparture(savedValues.departure);
    setArrival(savedValues.arrival);
    setPrice(savedValues.price);
    setFormError('');
  };

  const isDirty =
    departure !== savedValues.departure ||
    arrival !== savedValues.arrival ||
    price !== savedValues.price;

  const save = async (event) => {
    event.preventDefault();
    setFormError('');

    const nextDeparture = toIso(departure);
    const nextArrival = toIso(arrival);
    if (!nextDeparture || !nextArrival) {
      setFormError('Enter both departure and arrival times.');
      return;
    }
    if (new Date(nextArrival) <= new Date(nextDeparture)) {
      setFormError('Arrival must be after departure.');
      return;
    }
    if (!price || Number(price) <= 0) {
      setFormError('Please enter a valid price.');
      return;
    }

    const body = {
      departure_time: nextDeparture,
      arrival_time: nextArrival,
      price: Number(price),
    };

    setSaving(true);
    try {
      const updated = await adminService.updateTrip(tripId, body);
      setTrip(updated);
      const dep = toDateTimeLocal(updated.departure_time);
      const arr = toDateTimeLocal(updated.arrival_time);
      const pr = updated.price != null ? String(updated.price) : '';
      setDeparture(dep);
      setArrival(arr);
      setPrice(pr);
      setSavedValues({ departure: dep, arrival: arr, price: pr });
      toast.success({
        title: 'Trip updated',
        message: 'Trip details updated. Existing booking totals were not changed.',
      });
    } catch (err) {
      setFormError(err.message || 'Could not update this trip.');
      toast.error({
        title: 'Update failed',
        message: err.message || 'Could not update this trip.',
      });
    } finally {
      setSaving(false);
    }
  };

  const cancelTrip = async () => {
    setSaving(true);
    setFormError('');
    try {
      const result = await adminService.cancelTrip(tripId);
      setTrip((current) => (current ? { ...current, status: result.status } : { id: tripId, status: result.status }));
      toast.warning({
        title: 'Trip cancelled',
        message: `${result.bookings_cancelled} booking(s) were cancelled.`,
      });
      setConfirmCancelOpen(false);
      await load();
    } catch (err) {
      setConfirmCancelOpen(false);
      toast.error({
        title: 'This trip cannot be cancelled',
        message: err.message || 'Could not cancel this trip.',
      });
    } finally {
      setSaving(false);
    }
  };

  const removeTrip = async () => {
    setSaving(true);
    setFormError('');
    try {
      await adminService.deleteTrip(tripId);
      navigate('/admin/trips');
    } catch (err) {
      setConfirmRemoveOpen(false);
      setBlocked({
        title: 'This trip cannot be removed',
        message: err.message || 'Could not remove this trip.',
      });
    } finally {
      setSaving(false);
    }
  };

  const people = bookings?.items || [];
  const statusLower = (trip?.status || 'scheduled').toLowerCase();
  const isCancelled = statusLower === 'cancelled';

  // Status badge styling
  let statusBg = '#F0F7FF';
  let statusBorder = '#C8E1FF';
  let statusColor = '#0066CC';
  if (statusLower === 'cancelled') {
    statusBg = '#FDF2F2';
    statusBorder = '#F5C6CB';
    statusColor = '#D32F2F';
  } else if (statusLower === 'departed') {
    statusBg = '#F4F5F7';
    statusBorder = '#DFE1E6';
    statusColor = '#505F79';
  }

  const departsHeaderDisplay = trip?.departure_time && dayjs(trip.departure_time).isValid()
    ? dayjs(trip.departure_time).format('D MMM YYYY, h:mm A')
    : '';

  const soldPct = summary && summary.total_seats > 0
    ? Math.min(100, (summary.sold / summary.total_seats) * 100)
    : 0;

  return (
    <AdminLayout>
      {/* HEADER SECTION */}
      <Box sx={{ mb: 3 }}>
        <Button
          component={RouterLink}
          to="/admin/trips"
          startIcon={<ArrowBackIcon fontSize="small" />}
          sx={{
            color: '#476C60',
            fontWeight: 600,
            fontSize: '0.88rem',
            textTransform: 'none',
            p: 0,
            mb: 1.5,
            '&:hover': { backgroundColor: 'transparent', color: '#163B32' },
          }}
        >
          Back to trips
        </Button>

        {/* Route Title with Arrow */}
        <Typography variant="h4" component="h1" fontWeight={700} color="#143D31" sx={{ mb: 1 }}>
          {trip?.origin || 'Origin'} <span style={{ color: '#68877E', margin: '0 4px' }}>→</span> {trip?.destination || 'Destination'}
        </Typography>

        {/* Meta badges row */}
        <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
          {/* Status pill */}
          <Box
            sx={{
              display: 'inline-block',
              px: 1.5,
              py: 0.35,
              borderRadius: '999px',
              fontSize: '0.8rem',
              fontWeight: 600,
              backgroundColor: statusBg,
              border: `1px solid ${statusBorder}`,
              color: statusColor,
              textTransform: 'capitalize',
            }}
          >
            {trip?.status || 'Scheduled'}
          </Box>

          {/* Vehicle info pill */}
          <Box
            sx={{
              display: 'inline-block',
              px: 1.5,
              py: 0.35,
              borderRadius: '999px',
              fontSize: '0.8rem',
              fontWeight: 600,
              backgroundColor: '#EDF6F3',
              border: '1px solid #D1E1DA',
              color: '#153C31',
            }}
          >
            {modeLabel(trip?.mode || 'bus')} · {trip?.vehicle_class || 'Seater'}
          </Box>

          {/* Departure datetime text */}
          {departsHeaderDisplay && (
            <Typography variant="body2" color="#68877E" sx={{ fontSize: '0.85rem' }}>
              Departs {departsHeaderDisplay}
            </Typography>
          )}
        </Stack>
      </Box>

      {error && <ErrorMessage message={error} onRetry={load} />}

      {loading && !summary && (
        <Skeleton variant="rounded" height={320} sx={{ borderRadius: surfaceBorderRadius, mb: 3 }} />
      )}

      {/* TOP 4 STAT CARDS */}
      {summary && (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr 1fr', md: '1fr 1fr 1fr 1fr' },
            gap: 2.5,
            mb: 3.5,
          }}
        >
          {/* Card 1: Total seats */}
          <Paper variant="outlined" sx={statCardSx}>
            <Typography variant="h4" fontWeight={800} color="text.primary" sx={{ mb: 0.5, lineHeight: 1 }}>
              {summary.total_seats}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Total seats
            </Typography>
          </Paper>

          {/* Card 2: Sold with Progress Bar */}
          <Paper variant="outlined" sx={statCardSx}>
            <Typography variant="h4" fontWeight={800} color="text.primary" sx={{ mb: 0.5, lineHeight: 1 }}>
              {summary.sold}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 0.8 }}>
              Sold
            </Typography>
            <LinearProgress
              variant="determinate"
              value={soldPct}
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
          </Paper>

          {/* Card 3: Remaining */}
          <Paper variant="outlined" sx={statCardSx}>
            <Typography variant="h4" fontWeight={800} color="text.primary" sx={{ mb: 0.5, lineHeight: 1 }}>
              {summary.remaining}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Remaining
            </Typography>
          </Paper>

          {/* Card 4: Revenue */}
          <Paper variant="outlined" sx={statCardSx}>
            <Typography variant="h4" fontWeight={800} color="text.primary" sx={{ mb: 0.5, lineHeight: 1 }}>
              {formatRupee(summary.revenue)}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Revenue
            </Typography>
          </Paper>
        </Box>
      )}

      {/* MIDDLE 2-COLUMN SECTION: SCHEDULE/PRICE & MANAGE TRIP */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: '1fr 340px' },
          gap: 3,
          alignItems: 'start',
          mb: 3.5,
        }}
      >
        {/* LEFT CARD: SCHEDULE AND PRICE */}
        <Paper variant="outlined" component="form" onSubmit={save} sx={cardPaperSx}>
          <Typography variant="h6" fontWeight={700} color="#143D31" sx={{ mb: 0.5 }}>
            Schedule and price
          </Typography>
          <Typography variant="body2" color="#68877E" sx={{ mb: 2.5, fontSize: '0.85rem' }}>
            Changes apply to future bookings. Existing passengers keep the price they paid.
          </Typography>

          {formError && <ErrorMessage message={formError} />}

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
              gap: 2,
              mb: 2,
            }}
          >
            {/* Departure */}
            <Box>
              <Typography variant="body2" fontWeight={600} color="#143D31" sx={{ mb: 0.8 }}>
                Departure
              </Typography>
              <TextField
                type="datetime-local"
                fullWidth
                size="small"
                disabled={isCancelled}
                value={departure}
                onChange={(e) => setDeparture(e.target.value)}
                sx={inputFieldSx}
              />
            </Box>

            {/* Arrival */}
            <Box>
              <Typography variant="body2" fontWeight={600} color="#143D31" sx={{ mb: 0.8 }}>
                Arrival
              </Typography>
              <TextField
                type="datetime-local"
                fullWidth
                size="small"
                disabled={isCancelled}
                value={arrival}
                onChange={(e) => setArrival(e.target.value)}
                sx={inputFieldSx}
              />
            </Box>
          </Box>

          {/* Price per seat */}
          <Box sx={{ maxWidth: { xs: '100%', sm: '48%' }, mb: 3 }}>
            <Typography variant="body2" fontWeight={600} color="#143D31" sx={{ mb: 0.8 }}>
              Price per seat (₹)
            </Typography>
            <TextField
              type="number"
              fullWidth
              size="small"
              disabled={isCancelled}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              inputProps={{ min: 1, step: '0.01' }}
              sx={inputFieldSx}
            />
          </Box>

          {/* Action buttons (Right-aligned inside card) */}
          {!isCancelled && (
            <Stack direction="row" spacing={1.5} justifyContent="flex-end">
              <Button
                type="button"
                variant="outlined"
                onClick={discardChanges}
                disabled={!isDirty || saving}
                sx={{
                  borderColor: '#D1E1DA',
                  color: '#153C31',
                  borderRadius: '8px',
                  fontWeight: 600,
                  textTransform: 'none',
                  px: 2.5,
                  py: 0.8,
                  '&:hover': {
                    backgroundColor: '#EDF6F3',
                    borderColor: '#2B7A68',
                  },
                }}
              >
                Discard changes
              </Button>
              <Button
                type="submit"
                variant="contained"
                disabled={!isDirty || saving}
                sx={{
                  backgroundColor: '#2B7A68',
                  '&:hover': { backgroundColor: '#216354' },
                  borderRadius: '8px',
                  textTransform: 'none',
                  fontWeight: 600,
                  px: 3,
                  py: 0.8,
                }}
              >
                {saving ? 'Saving...' : 'Save changes'}
              </Button>
            </Stack>
          )}
        </Paper>

        {/* RIGHT CARD: MANAGE TRIP */}
        <Paper
          variant="outlined"
          sx={{
            ...cardPaperSx,
            border: '1px solid #F5C6CB',
            boxShadow: '0 2px 8px rgba(211, 47, 47, 0.04)',
          }}
        >
          <Typography variant="h6" fontWeight={700} color="#143D31" sx={{ mb: 0.5 }}>
            Manage trip
          </Typography>
          <Typography variant="body2" color="#68877E" sx={{ mb: 2.5, fontSize: '0.85rem' }}>
            These actions can&apos;t be undone from this page.
          </Typography>

          <Stack spacing={3}>
            {/* Section 1: Cancel Trip */}
            <Box>
              <Typography fontWeight={700} color="#143D31" sx={{ fontSize: '0.92rem', mb: 0.4 }}>
                Cancel trip
              </Typography>
              <Typography variant="body2" color="#68877E" sx={{ fontSize: '0.82rem', mb: 1.5, lineHeight: 1.4 }}>
                Marks the trip cancelled and notifies booked passengers.
              </Typography>
              <Button
                type="button"
                variant="outlined"
                disabled={isCancelled || saving}
                onClick={() => setConfirmCancelOpen(true)}
                sx={{
                  borderColor: '#F5C6CB',
                  color: '#D32F2F',
                  borderRadius: '8px',
                  fontWeight: 600,
                  textTransform: 'none',
                  px: 2.5,
                  py: 0.7,
                  '&:hover': {
                    backgroundColor: '#FDF2F2',
                    borderColor: '#E57373',
                  },
                }}
              >
                Cancel trip
              </Button>
            </Box>

            {/* Section 2: Remove Trip */}
            <Box>
              <Typography fontWeight={700} color="#143D31" sx={{ fontSize: '0.92rem', mb: 0.4 }}>
                Remove trip
              </Typography>
              <Typography variant="body2" color="#68877E" sx={{ fontSize: '0.82rem', mb: 1.5, lineHeight: 1.4 }}>
                Deletes the trip permanently. Only possible with no bookings.
              </Typography>
              <Button
                type="button"
                variant="contained"
                disabled={saving}
                onClick={() => setConfirmRemoveOpen(true)}
                sx={{
                  backgroundColor: '#C5221F',
                  '&:hover': { backgroundColor: '#A51B18' },
                  borderRadius: '8px',
                  fontWeight: 600,
                  textTransform: 'none',
                  px: 2.5,
                  py: 0.7,
                }}
              >
                Remove trip
              </Button>
            </Box>
          </Stack>
        </Paper>
      </Box>

      {/* BOTTOM CARD: PASSENGERS */}
      <Paper variant="outlined" sx={cardPaperSx}>
        <Typography variant="h6" fontWeight={700} color="#143D31" sx={{ mb: 2 }}>
          Passengers
        </Typography>

        {people.length === 0 ? (
          <Box
            sx={{
              textAlign: 'center',
              py: 5,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Box
              sx={{
                width: 52,
                height: 52,
                borderRadius: '50%',
                backgroundColor: '#EDF6F3',
                color: '#2B7A68',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                mb: 1.5,
              }}
            >
              <GroupsOutlinedIcon sx={{ fontSize: 28 }} />
            </Box>
            <Typography variant="subtitle1" fontWeight={700} color="#143D31" sx={{ mb: 0.5 }}>
              No passengers yet
            </Typography>
            <Typography variant="body2" color="#68877E">
              Bookings for this trip will appear here.
            </Typography>
          </Box>
        ) : (
          <>
            <DataTableCard aria-label="Passengers">
              <TableHead>
                <TableRow>
                  <TableCell component="th" scope="col" sx={tableHeadCellSx}>PASSENGER</TableCell>
                  <TableCell component="th" scope="col" sx={tableHeadCellSx}>SEATS</TableCell>
                  <TableCell component="th" scope="col" sx={tableHeadCellSx}>PAID</TableCell>
                  <TableCell component="th" scope="col" sx={tableHeadCellSx}>STATUS</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {people.map((person) => {
                  const pStatus = (person.status || 'confirmed').toLowerCase();
                  const isPersonCancelled = pStatus === 'cancelled';
                  return (
                    <TableRow key={`${person.booking_id}-${person.seat_number}`} sx={tableRowHoverSx}>
                      <TableCell sx={tableBodyCellSx}>
                        <Typography fontWeight={600} color="#143D31" sx={{ fontSize: '0.9rem' }}>
                          {person.passenger_name || 'Passenger'}
                        </Typography>
                      </TableCell>
                      <TableCell sx={tableBodyCellSx}>
                        <Typography fontWeight={600} color="#143D31" sx={{ fontSize: '0.9rem' }}>
                          {person.seat_number}
                        </Typography>
                      </TableCell>
                      <TableCell sx={tableBodyCellSx}>
                        <Typography fontWeight={600} color="#143D31" sx={{ fontSize: '0.9rem' }}>
                          {formatRupee(person.paid || trip?.price || 0)}
                        </Typography>
                      </TableCell>
                      <TableCell sx={tableBodyCellSx}>
                        <Box
                          sx={{
                            display: 'inline-block',
                            px: 1.4,
                            py: 0.35,
                            borderRadius: '6px',
                            fontSize: '0.8rem',
                            fontWeight: 600,
                            backgroundColor: isPersonCancelled ? '#FDF2F2' : '#F0F7FF',
                            border: isPersonCancelled ? '1px solid #F5C6CB' : '1px solid #C8E1FF',
                            color: isPersonCancelled ? '#D32F2F' : '#0066CC',
                            textTransform: 'capitalize',
                          }}
                        >
                          {person.status || 'Confirmed'}
                        </Box>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </DataTableCard>

            <TablePaginationBar
              page={bookings.page || page}
              total={bookings.total || 0}
              limit={bookings.limit || PAGE_SIZE}
              onPageChange={setPage}
            />
          </>
        )}
      </Paper>

      {/* CONFIRMATION DIALOGS */}
      <AdminConfirmDialog
        open={confirmCancelOpen}
        title="Cancel this trip and every booking?"
        message="This marks the trip cancelled, cancels its confirmed bookings, and frees the seats. An admin can do this even after departure."
        confirmLabel="Cancel trip"
        busy={saving}
        onConfirm={cancelTrip}
        onCancel={() => setConfirmCancelOpen(false)}
      />

      <AdminConfirmDialog
        open={confirmRemoveOpen}
        title="Remove this trip?"
        message="This deletes the trip, its seats, and its bookings. The route stays until you delete it, and only after every trip on that route is gone."
        confirmLabel="Remove trip"
        busy={saving}
        onConfirm={removeTrip}
        onCancel={() => setConfirmRemoveOpen(false)}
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

import React, { useCallback, useEffect, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined';
import DirectionsBusIcon from '@mui/icons-material/DirectionsBus';
import TrainIcon from '@mui/icons-material/Train';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import CancelBookingDialog from '../components/booking/CancelBookingDialog';
import StatusChip from '../components/booking/StatusChip';
import ErrorMessage from '../components/common/ErrorMessage';
import PassengerPageShell from '../components/layout/PassengerPageShell';
import { bookingService } from '../services/bookingService';
import { formatDepartureParts } from '../utils/format';
import { formatRupee, modeLabel } from '../utils/bookingUi';
import { surfaceBorderRadius } from '../theme/surfaceRadius';

export default function BookingDetailPage() {
  const { bookingId } = useParams();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setBooking(await bookingService.get(bookingId));
    } catch (err) {
      setBooking(null);
      if (err.status === 404) setError('Booking not found.');
      else if (err.status === 403) setError(err.message || "You don't have access.");
      else setError(err.message || 'Could not load this booking.');
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    load();
  }, [load]);

  const cancel = async () => {
    setCancelling(true);
    setCancelError('');
    try {
      const updated = await bookingService.cancel(bookingId);
      setBooking(updated);
      setConfirmOpen(false);
      setNotice('Booking cancelled. The seats are free again.');
    } catch (err) {
      setCancelError(err.message || 'Could not cancel this booking.');
      setConfirmOpen(false);
    } finally {
      setCancelling(false);
    }
  };

  const seats = booking?.seats || [];
  const seatCount = seats.length;
  const perSeat =
    seatCount > 0 && Number.isFinite(Number(booking?.total_price))
      ? Number(booking.total_price) / seatCount
      : 0;
  const isUpcoming = String(booking?.state || '').toLowerCase() === 'upcoming';
  const { time, date } = formatDepartureParts(booking?.departure_time);
  const mode = modeLabel(booking?.mode);
  const ModeIcon = mode === 'Train' ? TrainIcon : DirectionsBusIcon;

  return (
    <PassengerPageShell>
      <Button
        component={RouterLink}
        to="/bookings"
        startIcon={<ArrowBackIcon />}
        color="inherit"
        sx={{
          mb: 3,
          minHeight: (theme) => theme.spacing(5.5),
          color: 'text.secondary',
          '&:hover': { color: 'primary.main' },
        }}
      >
        My Bookings
      </Button>

      {error && !loading && (
        <Box sx={{ textAlign: 'center', py: 4 }}>
          <ErrorMessage message={error} onRetry={load} />
          <Button component={RouterLink} to="/bookings" variant="contained" color="primary" sx={{ mt: 2 }}>
            Back to My Bookings
          </Button>
        </Box>
      )}

      {loading && (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: (theme) => `minmax(0, 1fr) minmax(0, ${theme.spacing(45)})` },
            columnGap: 4,
            alignItems: 'start',
          }}
        >
          <Stack spacing={2}>
            <Skeleton variant="rounded" height={48} />
            <Skeleton variant="rounded" height={120} />
            <Skeleton variant="rounded" height={180} />
          </Stack>
          <Skeleton variant="rounded" height={200} />
        </Box>
      )}

      {!loading && booking && (
        <>
          {notice && (
            <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice('')}>
              {notice}
            </Alert>
          )}
          {cancelError && <ErrorMessage message={cancelError} />}

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: (theme) => `minmax(0, 1fr) minmax(0, ${theme.spacing(45)})` },
              columnGap: 4,
              rowGap: 3,
              alignItems: 'start',
            }}
          >
            <Box>
              <Typography variant="h4" component="h1" fontWeight={700} color="text.primary">
                {booking.origin} → {booking.destination}
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1.5, mb: 3 }}>
                <StatusChip state={booking.state} />
                <Chip
                  size="small"
                  variant="outlined"
                  icon={<ModeIcon fontSize="small" />}
                  label={mode}
                />
              </Box>

              <Paper
                variant="outlined"
                sx={(theme) => ({
                  p: 3,
                  mb: 2,
                  borderColor: 'divider',
                  borderRadius: surfaceBorderRadius,
                })}
              >
                <Typography variant="overline" color="text.secondary" display="block">
                  Departs
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 1.5, mt: 0.5 }}>
                  <Typography variant="h5" fontWeight={700} color="text.primary">
                    {time}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {date}
                  </Typography>
                </Box>
              </Paper>

              <Paper
                variant="outlined"
                sx={(theme) => ({
                  p: 3,
                  borderColor: 'divider',
                  borderRadius: surfaceBorderRadius,
                })}
              >
                <Typography variant="h6" fontWeight={700} color="text.primary" sx={{ mb: 1 }}>
                  Passengers
                </Typography>
                <List disablePadding>
                  {seats.map((seat, index) => (
                    <ListItem
                      key={seat.seat_number}
                      disableGutters
                      sx={{
                        py: 1.5,
                        gap: 2,
                        borderTop: index > 0 ? 1 : 0,
                        borderColor: 'divider',
                      }}
                    >
                      <Chip
                        size="small"
                        variant="outlined"
                        label={`Seat ${seat.seat_number}`}
                        sx={{ minWidth: (theme) => theme.spacing(8) }}
                      />
                      <Typography variant="body1" fontWeight={500} color="text.primary">
                        {seat.passenger_name}
                      </Typography>
                    </ListItem>
                  ))}
                </List>
              </Paper>
            </Box>

            <Box sx={{ position: { md: 'sticky' }, top: (theme) => theme.spacing(3) }}>
              <Paper
                variant="outlined"
                sx={(theme) => ({
                  p: 3,
                  borderColor: 'divider',
                  borderRadius: surfaceBorderRadius,
                })}
              >
                <Typography variant="overline" color="text.secondary" display="block">
                  Payment
                </Typography>
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    mt: 1,
                    mb: 2,
                  }}
                >
                  <Typography variant="body2" color="text.secondary">
                    {seatCount} {seatCount === 1 ? 'seat' : 'seats'} × {formatRupee(perSeat)}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {formatRupee(booking.total_price)}
                  </Typography>
                </Box>
                <Divider sx={{ mb: 2 }} />
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <Typography variant="subtitle1" fontWeight={600} color="text.primary">
                    Total
                  </Typography>
                  <Typography variant="h5" fontWeight={700} color="text.primary">
                    {formatRupee(booking.total_price)}
                  </Typography>
                </Box>
              </Paper>

              {isUpcoming && (
                <Button
                  variant="outlined"
                  color="error"
                  fullWidth
                  size="large"
                  startIcon={<CancelOutlinedIcon />}
                  onClick={() => setConfirmOpen(true)}
                  sx={(theme) => ({
                    mt: 2,
                    minHeight: theme.spacing(6),
                  })}
                >
                  Cancel booking
                </Button>
              )}
            </Box>
          </Box>
        </>
      )}

      <CancelBookingDialog
        open={confirmOpen}
        busy={cancelling}
        onConfirm={cancel}
        onCancel={() => setConfirmOpen(false)}
      />
    </PassengerPageShell>
  );
}
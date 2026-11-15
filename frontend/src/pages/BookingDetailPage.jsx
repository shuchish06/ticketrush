import React, { useCallback, useEffect, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import DirectionsBusIcon from '@mui/icons-material/DirectionsBus';
import TrainIcon from '@mui/icons-material/Train';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { QRCodeSVG } from 'qrcode.react';
import CancelBookingDialog from '../components/booking/CancelBookingDialog';
import ErrorMessage from '../components/common/ErrorMessage';
import PassengerPageShell from '../components/layout/PassengerPageShell';
import { bookingService } from '../services/bookingService';
import { useToast } from '../context/ToastContext';
import { surfaceBorderRadius } from '../theme/surfaceRadius';
import {
  boardingCode,
  departurePhrase,
  formatRupee,
  modeLabel,
  passengerLabel,
} from '../utils/bookingUi';
import { formatDepartureParts } from '../utils/format';
import { statusChipProps } from '../utils/statusChip';

function placeMark(code, name) {
  return code || name || '—';
}

export default function BookingDetailPage() {
  const { bookingId } = useParams();
  const toast = useToast();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');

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
      toast.success({
        title: 'Booking cancelled',
        message: 'The seats are free again.',
      });
    } catch (err) {
      setCancelError(err.message || 'Could not cancel this booking.');
      setConfirmOpen(false);
      toast.error({
        title: 'Cancellation failed',
        message: err.message || 'Could not cancel this booking.',
      });
    } finally {
      setCancelling(false);
    }
  };

  const seats = [...(booking?.seats || [])].sort(
    (left, right) => Number(left.seat_number) - Number(right.seat_number)
  );
  const seatCount = seats.length;
  const perSeat =
    seatCount > 0 && Number.isFinite(Number(booking?.total_price))
      ? Number(booking.total_price) / seatCount
      : 0;
  const isUpcoming = String(booking?.state || '').toLowerCase() === 'upcoming';
  const { time, date } = formatDepartureParts(booking?.departure_time);
  const mode = modeLabel(booking?.mode);
  const phrase = departurePhrase(booking?.departure_time);
  const code = boardingCode(booking?.id);
  const status = statusChipProps(booking?.state);
  const ModeIcon = mode === 'Train' ? TrainIcon : DirectionsBusIcon;
  const originMark = placeMark(booking?.origin_code, booking?.origin);
  const destinationMark = placeMark(booking?.destination_code, booking?.destination);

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
        <Stack spacing={2}>
          <Skeleton variant="rounded" height={220} />
          <Skeleton variant="rounded" height={140} />
        </Stack>
      )}

      {!loading && booking && (
        <>
          {cancelError && <ErrorMessage message={cancelError} />}

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) 200px' },
              columnGap: 3,
              rowGap: 2,
              alignItems: 'start',
            }}
          >
            <Box>
              <Paper
                elevation={0}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: 'minmax(0, 1fr) 220px' },
                  borderRadius: '22px',
                  overflow: 'hidden',
                  mb: 2,
                }}
              >
                <Box sx={{ p: { xs: 2.5, sm: 3 } }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
                    <Chip
                      size="small"
                      label={status.label}
                      sx={(theme) => ({
                        bgcolor: theme.palette.primary.main,
                        color: theme.palette.primary.contrastText,
                        fontWeight: 600,
                        height: 26,
                      })}
                    />
                    <Typography variant="body2" color="text.secondary">
                      {mode}
                      {phrase ? ` · ${phrase}` : ''}
                    </Typography>
                  </Box>

                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
                      alignItems: 'center',
                      gap: 1.5,
                      mt: 3,
                    }}
                  >
                    <Box>
                      <Typography variant="h3" fontWeight={800} letterSpacing="-0.03em" color="text.primary">
                        {originMark}
                      </Typography>
                      {booking.origin_code && (
                        <Typography variant="body2" color="text.secondary">
                          {booking.origin}
                        </Typography>
                      )}
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', minWidth: 88, color: 'primary.main' }}>
                      <Box sx={{ flex: 1, borderTop: '2px dashed', borderColor: 'primary.light' }} />
                      <ModeIcon sx={{ mx: 0.5, fontSize: 22 }} />
                      <Box sx={{ flex: 1, borderTop: '2px dashed', borderColor: 'primary.light' }} />
                    </Box>
                    <Box sx={{ textAlign: 'right' }}>
                      <Typography variant="h3" fontWeight={800} letterSpacing="-0.03em" color="text.primary">
                        {destinationMark}
                      </Typography>
                      {booking.destination_code && (
                        <Typography variant="body2" color="text.secondary">
                          {booking.destination}
                        </Typography>
                      )}
                    </Box>
                  </Box>

                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, minmax(0, auto))',
                      justifyContent: 'space-between',
                      gap: 2,
                      mt: 3,
                      pt: 2,
                      borderTop: 1,
                      borderColor: 'divider',
                    }}
                  >
                    <Box>
                      <Typography variant="overline" color="text.secondary" display="block">
                        Date
                      </Typography>
                      <Typography fontWeight={700}>{date}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="overline" color="text.secondary" display="block">
                        Departs
                      </Typography>
                      <Typography fontWeight={700}>{time}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="overline" color="text.secondary" display="block">
                        Seats
                      </Typography>
                      <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mt: 0.25 }}>
                        {seats.map((seat) => (
                          <Chip
                            key={seat.seat_number}
                            size="small"
                            label={seat.seat_number}
                            sx={(theme) => ({
                              bgcolor: theme.palette.primary.main,
                              color: theme.palette.primary.contrastText,
                              fontWeight: 700,
                              borderRadius: '8px',
                              height: 28,
                              minWidth: 36,
                            })}
                          />
                        ))}
                      </Box>
                    </Box>
                  </Box>
                </Box>

                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 1.25,
                    px: 2,
                    py: 3,
                    borderTop: { xs: '2px dashed', sm: 'none' },
                    borderLeft: { sm: '2px dashed' },
                    borderColor: 'divider',
                    textAlign: 'center',
                  }}
                >
                  <QRCodeSVG value={code} size={132} bgColor="#ffffff" fgColor="#17302E" level="M" />
                  <Typography variant="subtitle1" fontWeight={700} letterSpacing="0.08em">
                    {code}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ maxWidth: 160 }}>
                    Show this code to the driver when boarding
                  </Typography>
                </Box>
              </Paper>

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                  gap: 2,
                }}
              >
                <Paper elevation={0} sx={{ p: 2.5, borderRadius: surfaceBorderRadius }}>
                  <Typography variant="overline" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
                    Passengers
                  </Typography>
                  <Stack spacing={1.5}>
                    {seats.map((seat, index) => (
                      <Box
                        key={seat.seat_number}
                        sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}
                      >
                        <Typography fontWeight={600}>{passengerLabel(seat, index)}</Typography>
                        <Typography fontWeight={700} color="primary.main">
                          Seat {seat.seat_number}
                        </Typography>
                      </Box>
                    ))}
                  </Stack>
                </Paper>

                <Paper elevation={0} sx={{ p: 2.5, borderRadius: surfaceBorderRadius }}>
                  <Typography variant="overline" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
                    Payment
                  </Typography>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
                    <Typography color="text.secondary">
                      {seatCount} {seatCount === 1 ? 'seat' : 'seats'} × {formatRupee(perSeat)}
                    </Typography>
                    <Typography color="text.secondary">{formatRupee(booking.total_price)}</Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 2, mt: 2 }}>
                    <Typography fontWeight={700}>Total paid</Typography>
                    <Typography variant="h5" fontWeight={800}>
                      {formatRupee(booking.total_price)}
                    </Typography>
                  </Box>
                </Paper>
              </Box>
            </Box>

            {isUpcoming && (
              <Button
                color="error"
                onClick={() => setConfirmOpen(true)}
                sx={{ justifySelf: { md: 'start' }, fontWeight: 700, px: 1 }}
              >
                Cancel booking
              </Button>
            )}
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

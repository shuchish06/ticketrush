import React from 'react';
import { Link as RouterLink } from 'react-router-dom';
import dayjs from 'dayjs';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import DirectionsBusIcon from '@mui/icons-material/DirectionsBus';
import TrainIcon from '@mui/icons-material/Train';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import Typography from '@mui/material/Typography';

function present(value) {
  if (value == null) return false;
  const text = String(value).trim();
  return text !== '' && text !== '—';
}

function formatRupee(amount) {
  const value = Number(amount);
  if (!Number.isFinite(value)) return null;
  const whole = Math.abs(value - Math.round(value)) < 0.005;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: whole ? 0 : 2,
    minimumFractionDigits: whole ? 0 : 2,
  }).format(whole ? Math.round(value) : value);
}

function availableSeats(trip) {
  if (present(trip.available_seats)) return Number(trip.available_seats);
  if (present(trip.total_seats) || trip.total_seats === 0) {
    return Number(trip.total_seats) - Number(trip.seats_booked ?? 0);
  }
  return null;
}

export default function ResultCard({ trip }) {
  const departure = present(trip.departure_time) ? dayjs(trip.departure_time) : null;
  const arrival = present(trip.arrival_time) ? dayjs(trip.arrival_time) : null;
  const showArrival = Boolean(arrival?.isValid());
  const price = formatRupee(trip.price);
  const seats = availableSeats(trip);
  const showSeats = Number.isFinite(seats) && seats <= 10;
  const vehicleClass = present(trip.vehicle_class) ? String(trip.vehicle_class).trim() : '';
  const train = trip.mode === 'train';

  return (
    <Card
      variant="outlined"
      sx={(theme) => ({
        borderColor: 'divider',
        borderRadius: `${theme.shape.borderRadius * 3}px`,
        transition: 'border-color 150ms, box-shadow 150ms',
        '&:hover': { borderColor: 'primary.main', boxShadow: 2 },
      })}
    >
      <Box
        sx={(theme) => ({
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) auto auto',
          columnGap: 4,
          alignItems: 'center',
          p: 2.5,
          [theme.breakpoints.down('sm')]: { gridTemplateColumns: 'minmax(0, 1fr)', rowGap: 2 },
        })}
      >
        <Box sx={{ minWidth: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Chip
              size="small"
              variant="outlined"
              label={train ? 'Train' : 'Bus'}
              icon={train ? <TrainIcon /> : <DirectionsBusIcon />}
            />
            <Typography variant="subtitle1" fontWeight={700} color="text.primary">
              {trip.origin} → {trip.destination}
            </Typography>
          </Box>
          {departure?.isValid() && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 1.5 }}>
              <Typography variant="h6" fontWeight={600} color="text.primary">
                {departure.format('h:mm A')}
              </Typography>
              {showArrival && (
                <>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, width: (theme) => theme.spacing(8), color: 'text.secondary' }}>
                    <Box sx={{ flex: 1, borderTop: 1, borderColor: 'divider' }} />
                    <ArrowForwardIcon sx={{ fontSize: 16 }} />
                  </Box>
                  <Typography variant="h6" fontWeight={600} color="text.primary">
                    {arrival.format('h:mm A')}
                  </Typography>
                </>
              )}
            </Box>
          )}
          {departure?.isValid() && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {departure.format('ddd, D MMM YYYY')}
            </Typography>
          )}
          {(vehicleClass || showSeats) && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1.5, flexWrap: 'wrap' }}>
              {vehicleClass && <Chip size="small" variant="outlined" label={vehicleClass} />}
              {showSeats && (
                <Chip size="small" color="warning" variant="outlined" label={`Only ${seats} seats left`} />
              )}
            </Box>
          )}
        </Box>
        {price && (
          <Box sx={{ textAlign: { xs: 'left', sm: 'right' } }}>
            <Typography variant="h5" fontWeight={700} color="text.primary">
              {price}
            </Typography>
            <Typography variant="caption" color="text.secondary" display="block">
              per seat
            </Typography>
          </Box>
        )}
        <Button
          component={RouterLink}
          to={`/trips/${trip.id}`}
          variant="contained"
          color="primary"
          disableElevation
          size="large"
          sx={(theme) => ({
            height: theme.spacing(6),
            minWidth: theme.spacing(14),
            borderRadius: `${theme.shape.borderRadius * 2}px`,
            [theme.breakpoints.down('sm')]: { width: '100%' },
          })}
        >
          Select
        </Button>
      </Box>
    </Card>
  );
}

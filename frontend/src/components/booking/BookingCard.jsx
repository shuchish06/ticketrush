import React from 'react';
import { Link as RouterLink } from 'react-router-dom';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import DirectionsBusIcon from '@mui/icons-material/DirectionsBus';
import TrainIcon from '@mui/icons-material/Train';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import Typography from '@mui/material/Typography';
import StatusChip from './StatusChip';
import { formatDepartureParts } from '../../utils/format';
import { formatRupee, modeLabel } from '../../utils/bookingUi';
import { surfaceBorderRadius } from '../../theme/surfaceRadius';

export default function BookingCard({ booking, listStatus }) {
  const { time, date } = formatDepartureParts(booking.departure_time);
  const seatCount = booking.seats?.length || 0;
  const seatsLabel = `${seatCount} ${seatCount === 1 ? 'seat' : 'seats'}`;
  const isCancelled =
    String(booking.state || listStatus).toLowerCase() === 'cancelled' ||
    String(booking.status || '').toLowerCase() === 'cancelled';
  const mode = modeLabel(booking.mode);
  const ModeIcon = mode === 'Train' ? TrainIcon : DirectionsBusIcon;

  return (
    <Card
      variant="outlined"
      sx={(theme) => ({
        p: 2.5,
        borderColor: 'divider',
        borderRadius: surfaceBorderRadius,
        transition: 'border-color 150ms, box-shadow 150ms',
        '&:hover': {
          borderColor: 'primary.main',
          boxShadow: theme.shadows[2],
        },
      })}
    >
      <Box
        sx={(theme) => ({
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: '1fr auto auto' },
          columnGap: 4,
          rowGap: 2,
          alignItems: 'center',
        })}
      >
        <Box>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mb: 1 }}>
            <StatusChip state={booking.state || listStatus} />
            <Typography variant="subtitle1" fontWeight={700} color="text.primary">
              {booking.origin} → {booking.destination}
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
            <Typography variant="h6" fontWeight={600} color="text.primary">
              {time}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {date}
            </Typography>
            <Chip
              size="small"
              variant="outlined"
              icon={<ModeIcon fontSize="small" />}
              label={mode}
            />
          </Box>
        </Box>

        <Box sx={{ textAlign: { xs: 'left', sm: 'right' } }}>
          <Typography
            variant="h5"
            fontWeight={700}
            color="text.primary"
            sx={{ textDecoration: isCancelled ? 'line-through' : 'none' }}
          >
            {formatRupee(booking.total_price)}
          </Typography>
          <Typography variant="caption" color="text.secondary" display="block">
            {seatsLabel}
          </Typography>
        </Box>

        <Button
          component={RouterLink}
          to={`/bookings/${booking.id}`}
          variant="outlined"
          color="primary"
          size="large"
          endIcon={<ArrowForwardIcon />}
          sx={(theme) => ({
            minWidth: theme.spacing(18.5),
            minHeight: theme.spacing(6),
            width: { xs: '100%', sm: 'auto' },
            gridColumn: { xs: '1 / -1', sm: 'auto' },
          })}
        >
          {isCancelled ? 'View details' : 'View ticket'}
        </Button>
      </Box>
    </Card>
  );
}
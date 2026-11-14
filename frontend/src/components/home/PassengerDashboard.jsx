import React, { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import dayjs from 'dayjs';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import EventIcon from '@mui/icons-material/Event';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import ErrorMessage from '../common/ErrorMessage';
import LoadingBlock from '../common/LoadingBlock';
import { userService } from '../../services/userService';

function formatTripWhen(value) {
  if (!value) return '—';
  const date = dayjs(value);
  if (!date.isValid()) return '—';
  return date.format('ddd, D MMM YYYY · h:mm A');
}

export default function PassengerDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setData(await userService.getDashboard());
    } catch (err) {
      setData(null);
      setError(err.message || 'Could not load your dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <Paper
      variant="outlined"
      sx={(theme) => ({
        borderRadius: `${theme.shape.borderRadius * 3}px`,
        p: 3,
        borderColor: 'divider',
      })}
    >
      {error && <ErrorMessage message={error} onRetry={load} />}
      <LoadingBlock active={loading} />
      {!loading && data && (
        <>
          {data.next_trip ? (
            <Box>
              <Typography variant="overline" color="text.secondary" display="block">
                Next trip
              </Typography>
              <Typography variant="h6" fontWeight={600} color="text.primary">
                {data.next_trip.origin} → {data.next_trip.destination}
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
                <EventIcon fontSize="small" color="action" />
                <Typography variant="body2" color="text.secondary">
                  {formatTripWhen(data.next_trip.departure_time)}
                </Typography>
              </Box>
              <Button
                component={RouterLink}
                to={`/bookings/${data.next_trip.booking_id}`}
                variant="outlined"
                color="primary"
                size="small"
                fullWidth
                endIcon={<ArrowForwardIcon />}
                sx={{ mt: 2 }}
              >
                View ticket
              </Button>
            </Box>
          ) : (
            <Typography variant="body2" color="text.secondary">
              No upcoming trips. Search a route to get started.
            </Typography>
          )}
          <Divider sx={{ my: 2 }} />
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            <Chip size="small" variant="outlined" color="success" label={`Upcoming ${data.upcoming_count}`} />
            <Chip size="small" variant="outlined" label={`Past ${data.past_count}`} />
            <Chip size="small" variant="outlined" color="error" label={`Cancelled ${data.cancelled_count}`} />
          </Box>
        </>
      )}
    </Paper>
  );
}

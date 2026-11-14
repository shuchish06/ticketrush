import { useCallback, useEffect, useState } from 'react';
import { tripService } from '../services/tripService';

const POLL_MS = 4000;

/**
 * Poll the public seat map. Swap the body of `refresh` for a realtime
 * subscription later; the page only reads seats, error, loading, and refresh.
 */
export function useLiveSeats(tripId) {
  const [seats, setSeats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    const data = await tripService.getSeats(tripId);
    setSeats(Array.isArray(data?.seats) ? data.seats : []);
    setError('');
    return data;
  }, [tripId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    refresh()
      .catch((err) => {
        if (active) setError(err.message || 'Could not load seats.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const timer = setInterval(() => {
      if (document.hidden) return;
      refresh().catch((err) => {
        if (active) setError(err.message || 'Could not load seats.');
      });
    }, POLL_MS);

    const onVisibility = () => {
      if (document.hidden) return;
      refresh().catch((err) => {
        if (active) setError(err.message || 'Could not load seats.');
      });
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [refresh]);

  return { seats, loading, error, refresh };
}

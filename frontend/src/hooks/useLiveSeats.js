import { useCallback, useEffect, useRef, useState } from 'react';
import { tripService } from '../services/tripService';

const POLL_MS = 4000;

/**
 * Poll the public seat map. Pass `paused` while a booking payment is in
 * progress so a refresh cannot race the booking request. In-flight responses
 * from before the pause are ignored. Polling starts again when `paused`
 * becomes false.
 */
export function useLiveSeats(tripId, { paused = false } = {}) {
  const [seats, setSeats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const epochRef = useRef(0);

  const refresh = useCallback(async () => {
    const epoch = epochRef.current;
    const data = await tripService.getSeats(tripId);
    if (epoch !== epochRef.current) return data;
    setSeats(Array.isArray(data?.seats) ? data.seats : []);
    setError('');
    return data;
  }, [tripId]);

  useEffect(() => {
    if (paused) {
      epochRef.current += 1;
      return undefined;
    }

    let active = true;
    const epoch = epochRef.current;

    const load = () => {
      refresh().catch((err) => {
        if (active && epoch === epochRef.current) {
          setError(err.message || 'Could not load seats.');
        }
      }).finally(() => {
        if (active && epoch === epochRef.current) setLoading(false);
      });
    };

    setError('');
    load();

    const timer = setInterval(() => {
      if (document.hidden) return;
      load();
    }, POLL_MS);

    const onVisibility = () => {
      if (document.hidden) return;
      load();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [paused, refresh]);

  return { seats, loading, error, refresh };
}

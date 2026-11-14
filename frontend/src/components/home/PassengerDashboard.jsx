import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ErrorMessage from '../common/ErrorMessage';
import LoadingBlock from '../common/LoadingBlock';
import { userService } from '../../services/userService';
import { formatWhen } from '../../utils/format';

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
    <section
      style={{
        border: '1px solid var(--color-border)',
        borderRadius: '4px',
        padding: '1rem 1.25rem',
        marginBottom: '1.5rem',
        maxWidth: '640px',
      }}
    >
      <h2 style={{ fontSize: '1.15rem', marginBottom: '0.75rem' }}>Your trips</h2>
      {error && <ErrorMessage message={error} onRetry={load} />}
      <LoadingBlock active={loading} />
      {!loading && data && (
        <>
          {data.next_trip ? (
            <p style={{ marginBottom: '0.75rem' }}>
              Next: {data.next_trip.origin} → {data.next_trip.destination} on{' '}
              {formatWhen(data.next_trip.departure_time)}{' '}
              <Link to={`/bookings/${data.next_trip.booking_id}`}>View ticket</Link>
            </p>
          ) : (
            <p style={{ marginBottom: '0.75rem', color: 'var(--color-muted)' }}>No upcoming trip.</p>
          )}
          <p style={{ color: 'var(--color-muted)', fontSize: '0.95rem' }}>
            Upcoming {data.upcoming_count} · Past {data.past_count} · Cancelled {data.cancelled_count}
          </p>
        </>
      )}
    </section>
  );
}

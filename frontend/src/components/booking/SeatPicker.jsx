import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../common/Button';
import ErrorMessage from '../common/ErrorMessage';
import EmptyState from '../common/EmptyState';
import LoadingBlock from '../common/LoadingBlock';
import { useAuth } from '../../hooks/useAuth';
import { useLiveSeats } from '../../hooks/useLiveSeats';
import { bookingService } from '../../services/bookingService';
import { groupSeats } from '../../utils/seats';

const MAX_SEATS = 6;

const seatButtonStyle = (state) => {
  const colors = {
    free: { background: '#ffffff', color: 'var(--color-text)', border: '1px solid var(--color-border)' },
    booked: { background: '#EEEEEE', color: 'var(--color-muted)', border: '1px solid #BDBDBD' },
    selected: { background: 'var(--color-primary)', color: '#ffffff', border: '1px solid var(--color-primary)' },
  };
  return {
    width: '3.25rem',
    height: '2.5rem',
    borderRadius: '4px',
    cursor: state === 'booked' ? 'not-allowed' : 'pointer',
    fontWeight: 600,
    ...colors[state],
  };
};

function Legend() {
  return (
    <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '1rem', fontSize: '0.9rem' }}>
      {[
        ['free', 'Free'],
        ['booked', 'Booked'],
        ['selected', 'Selected'],
      ].map(([state, label]) => (
        <span key={state} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span aria-hidden="true" style={{ ...seatButtonStyle(state), display: 'inline-block' }} />
          {label}
        </span>
      ))}
    </div>
  );
}

export default function SeatPicker({ trip }) {
  const { seats, loading, error, refresh } = useLiveSeats(trip.id);
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [selected, setSelected] = useState([]);
  const [names, setNames] = useState({});
  const [limitMessage, setLimitMessage] = useState('');
  const [bookError, setBookError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setSelected((current) =>
      current.filter((number) => {
        const seat = seats.find((item) => item.seat_number === number);
        return seat && seat.status === 'free';
      })
    );
  }, [seats]);

  useEffect(() => {
    setNames((current) => {
      const next = {};
      selected.forEach((number) => {
        next[number] = current[number] ?? profile?.display_name ?? '';
      });
      return next;
    });
  }, [selected, profile]);

  const toggle = (seat) => {
    if (seat.status !== 'free') return;
    setBookError('');
    setSelected((current) => {
      if (current.includes(seat.seat_number)) {
        setLimitMessage('');
        return current.filter((number) => number !== seat.seat_number);
      }
      if (current.length >= MAX_SEATS) {
        setLimitMessage('You can select up to 6 seats.');
        return current;
      }
      setLimitMessage('');
      return [...current, seat.seat_number];
    });
  };

  const book = async () => {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(`/trips/${trip.id}`)}`);
      return;
    }
    const missing = selected.some((number) => !names[number]?.trim());
    if (missing) {
      setBookError('Enter a passenger name for every selected seat.');
      return;
    }
    setSubmitting(true);
    setBookError('');
    try {
      const created = await bookingService.create(
        trip.id,
        selected.map((number) => ({
          seat_number: number,
          passenger_name: names[number].trim(),
        }))
      );
      navigate(`/bookings/${created.id}`);
    } catch (err) {
      if (err.code === 'SEAT_ALREADY_BOOKED' || err.status === 409) {
        setBookError('That seat was just taken. Choose another free seat.');
        setSelected([]);
        refresh().catch(() => {});
      } else if (err.status === 403) {
        setBookError(err.message || "You don't have access.");
      } else {
        setBookError(err.message || 'Could not book these seats.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const groups = groupSeats(seats);
  const total = Number(trip.price || 0) * selected.length;

  return (
    <section style={{ marginTop: '0.5rem' }}>
      <h2 style={{ fontSize: '1.2rem', marginBottom: '0.75rem' }}>Select seats</h2>
      <Legend />
      {error && <ErrorMessage message={error} onRetry={() => refresh().catch(() => {})} />}
      <LoadingBlock active={loading} />
      {!loading && !error && seats.length === 0 && (
        <EmptyState message="This trip has no seats yet." />
      )}
      {!loading && groups.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {groups.map((group) => (
            <div key={group.label}>
              <div style={{ fontSize: '0.85rem', color: 'var(--color-muted)', marginBottom: '0.35rem' }}>
                {group.label}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                {group.items.map((seat) => {
                  const state = selected.includes(seat.seat_number) ? 'selected' : seat.status;
                  return (
                    <button
                      key={seat.seat_number}
                      type="button"
                      disabled={seat.status !== 'free'}
                      aria-pressed={state === 'selected'}
                      aria-label={`Seat ${seat.seat_number}, ${state}`}
                      style={seatButtonStyle(state === 'booked' ? 'booked' : state)}
                      onClick={() => toggle(seat)}
                    >
                      {seat.seat_number}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {limitMessage && <p style={{ color: 'var(--color-error)', marginTop: '0.75rem' }}>{limitMessage}</p>}

      {selected.length > 0 && (
        <div
          style={{
            marginTop: '1.25rem',
            border: '1px solid var(--color-border)',
            borderRadius: '4px',
            padding: '1rem',
            maxWidth: '480px',
          }}
        >
          <h3 style={{ fontSize: '1rem', marginBottom: '0.75rem' }}>Passengers</h3>
          {selected.map((number) => (
            <div key={number} style={{ marginBottom: '0.75rem' }}>
              <label htmlFor={`passenger-${number}`}>Seat {number}</label>
              <input
                id={`passenger-${number}`}
                type="text"
                value={names[number] || ''}
                onChange={(event) =>
                  setNames((current) => ({ ...current, [number]: event.target.value }))
                }
              />
            </div>
          ))}
          <p style={{ fontWeight: 700, marginBottom: '0.75rem' }}>Total ₹{total.toFixed(2)}</p>
          {bookError && <ErrorMessage message={bookError} />}
          <Button type="button" onClick={book} disabled={submitting}>
            {submitting ? 'Booking…' : 'Book'}
          </Button>
        </div>
      )}
    </section>
  );
}

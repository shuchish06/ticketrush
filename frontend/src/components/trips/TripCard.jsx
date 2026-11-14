import React from 'react';
import { Link } from 'react-router-dom';
import StatusBadge from '../common/StatusBadge';
import { formatWhen } from '../../utils/format';

const cardStyle = {
  backgroundColor: 'var(--color-bg)',
  border: '1px solid var(--color-border)',
  borderRadius: '4px',
  padding: '1rem 1.25rem',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.5rem',
};

export default function TripCard({ trip }) {
  const availableSeats =
    trip.available_seats ?? trip.total_seats - (trip.seats_booked ?? 0);

  return (
    <article style={cardStyle}>
      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
        <StatusBadge>{trip.mode || 'bus'}</StatusBadge>
        <Link
          to={`/trips/${trip.id}`}
          style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-primary)' }}
        >
          {trip.origin} → {trip.destination}
        </Link>
      </div>
      <div style={{ color: 'var(--color-muted)', fontSize: '0.9rem' }}>
        Departs {formatWhen(trip.departure_time)}
        {' · '}
        Arrives {formatWhen(trip.arrival_time)}
        {' · '}
        Class {trip.vehicle_class || '—'}
        {' · '}
        {availableSeats} seats left
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
        <span style={{ fontWeight: '700', fontSize: '1.1rem', color: 'var(--color-primary)' }}>
          ₹{Number(trip.price).toFixed(2)}
        </span>
      </div>
    </article>
  );
}

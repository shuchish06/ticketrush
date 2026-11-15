import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import PageContainer from '../components/layout/PageContainer';
import ErrorMessage from '../components/common/ErrorMessage';
import LoadingBlock from '../components/common/LoadingBlock';
import StatusBadge from '../components/common/StatusBadge';
import SeatPicker from '../components/booking/SeatPicker';
import { tripService } from '../services/tripService';
import { formatWhen } from '../utils/format';

const detailRowStyle = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '0.75rem 2rem',
  marginBottom: '0.75rem',
};

const labelStyle = {
  fontWeight: '500',
  color: 'var(--color-muted)',
  fontSize: '0.85rem',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
  marginBottom: '0.1rem',
};

function DetailField({ label, value }) {
  return (
    <div>
      <div style={labelStyle}>{label}</div>
      <div>{value}</div>
    </div>
  );
}

export default function TripDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchTrip = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setTrip(await tripService.getTrip(id));
    } catch (err) {
      setTrip(null);
      setError(err.status === 404 ? 'Trip not found.' : err.message || 'Failed to load trip details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchTrip();
  }, [fetchTrip]);

  const availableSeats = trip
    ? trip.available_seats ?? trip.total_seats - (trip.seats_booked ?? 0)
    : 0;

  return (
    <>
      <Navbar />
      <main style={{ flex: 1, paddingTop: '2rem', paddingBottom: '2rem' }}>
        <PageContainer>
          <div style={{ marginBottom: '1rem' }}>
            <button
              type="button"
              onClick={() => (location.key !== 'default' ? navigate(-1) : navigate('/'))}
              style={{
                border: 'none',
                background: 'none',
                padding: 0,
                font: 'inherit',
                fontSize: '0.9rem',
                color: 'var(--color-muted)',
                cursor: 'pointer',
              }}
            >
              ← Back
            </button>
          </div>
          {error && <ErrorMessage message={error} onRetry={fetchTrip} />}
          <LoadingBlock active={loading} />
          {!loading && trip && (
            <>
              <h1 style={{ fontSize: '1.75rem', fontWeight: '700', marginBottom: '1rem' }}>
                {trip.origin} → {trip.destination}
              </h1>
              <div
                style={{
                  border: '1px solid var(--color-border)',
                  borderRadius: '4px',
                  padding: '1.5rem',
                  marginBottom: '1.5rem',
                }}
              >
                <div style={detailRowStyle}>
                  <DetailField label="Mode" value={<StatusBadge>{trip.mode || 'bus'}</StatusBadge>} />
                  <DetailField label="Class" value={trip.vehicle_class || '—'} />
                  <DetailField label="Distance" value={`${trip.distance_km ?? '—'} km`} />
                </div>
                <div style={detailRowStyle}>
                  <DetailField label="Departs" value={formatWhen(trip.departure_time)} />
                  <DetailField label="Arrives" value={formatWhen(trip.arrival_time)} />
                </div>
                <div style={detailRowStyle}>
                  <DetailField
                    label="Price"
                    value={
                      <span style={{ color: 'var(--color-primary)', fontWeight: '700', fontSize: '1.25rem' }}>
                        ₹{Number(trip.price).toFixed(2)}
                      </span>
                    }
                  />
                  <DetailField label="Total seats" value={trip.total_seats ?? '—'} />
                  <DetailField label="Available" value={availableSeats} />
                </div>
              </div>
              <SeatPicker trip={trip} />
            </>
          )}
        </PageContainer>
      </main>
    </>
  );
}

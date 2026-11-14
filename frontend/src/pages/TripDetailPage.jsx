import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import ErrorMessage from '../components/common/ErrorMessage';
import LoadingBlock from '../components/common/LoadingBlock';
import SeatPicker from '../components/booking/SeatPicker';
import { tripService } from '../services/tripService';
import '../styles/trip-detail.css';

function clock(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

function rupee(amount) {
  const number = Number(amount || 0);
  const hasPaise = Math.round(number * 100) % 100 !== 0;
  return `₹${number.toLocaleString('en-IN', {
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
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

  const departure = trip ? clock(trip.departure_time) : null;
  const arrival = trip ? clock(trip.arrival_time) : null;
  const availableSeats = trip
    ? trip.available_seats ?? trip.total_seats - (trip.seats_booked ?? 0)
    : 0;
  const dateLabel = departure
    ? departure.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';
  const timeLabel = (date) =>
    date
      .toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
      .replace(' ', '')
      .toLowerCase();

  return (
    <>
      <Navbar />
<<<<<<< HEAD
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
=======
      <main className="trip-page">
        <div className="trip-page__inner">
          <Link className="trip-back" to="/trips">
            ← Back to trips
          </Link>
>>>>>>> 309524d (booking page done)
          {error && <ErrorMessage message={error} onRetry={fetchTrip} />}
          <LoadingBlock active={loading} />
          {!loading && trip && (
            <>
              <header className="trip-heading">
                <h1>
                  {trip.origin} → {trip.destination}
                </h1>
                <span className="trip-pill trip-pill--mode">{trip.mode || 'bus'}</span>
                {dateLabel && <span className="trip-pill trip-pill--date">{dateLabel}</span>}
              </header>
              <section className="trip-card trip-journey">
                <div>
                  <span className="trip-journey__label">Departs</span>
                  {departure && (
                    <strong className="trip-journey__time">
                      {timeLabel(departure).replace(/(am|pm)/, '')}
                      <small>{timeLabel(departure).slice(-2)}</small>
                    </strong>
                  )}
                </div>
                <div className="trip-journey__line">
                  <span className="trip-journey__dot trip-journey__dot--start" />
                  {trip.distance_km != null && (
                    <span className="trip-journey__km">{trip.distance_km} km</span>
                  )}
                  <span className="trip-journey__dot trip-journey__dot--end" />
                </div>
                <div className="trip-journey__arrive">
                  <span className="trip-journey__label">Arrives</span>
                  <strong className={`trip-journey__time${arrival ? '' : ' is-pending'}`}>
                    {arrival ? (
                      <>
                        {timeLabel(arrival).replace(/(am|pm)/, '')}
                        <small>{timeLabel(arrival).slice(-2)}</small>
                      </>
                    ) : (
                      'To be announced'
                    )}
                  </strong>
                </div>
              </section>
              <div className="trip-chips">
                <span className="trip-chip">{trip.total_seats ?? '—'} total seats</span>
                <span className="trip-chip">{availableSeats} available</span>
                <span className="trip-chip">Price per seat {rupee(trip.price)}</span>
              </div>
              <SeatPicker trip={trip} />
            </>
          )}
        </div>
      </main>
    </>
  );
}

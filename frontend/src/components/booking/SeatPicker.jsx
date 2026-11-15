import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ErrorMessage from '../common/ErrorMessage';
import EmptyState from '../common/EmptyState';
import LoadingBlock from '../common/LoadingBlock';
import { useAuth } from '../../hooks/useAuth';
import { useLiveSeats } from '../../hooks/useLiveSeats';
import { bookingService } from '../../services/bookingService';
import LoginPrompt from './LoginPrompt';
import PaymentModal from './PaymentModal';

const MAX_SEATS = 6;
const SEAT_ROWS = [1, 2, 4, 5];

function seatPlace(seatNumber) {
  const n = Number(seatNumber);
  if (!Number.isInteger(n) || n < 1) return null;
  return {
    gridColumn: Math.floor((n - 1) / 4) + 1,
    gridRow: SEAT_ROWS[(n - 1) % 4],
  };
}

function rupee(amount) {
  const number = Number(amount || 0);
  const hasPaise = Math.round(number * 100) % 100 !== 0;
  return `₹${number.toLocaleString('en-IN', {
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

function whenLabel(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const day = date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const time = date
    .toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
    .replace(' ', '')
    .toLowerCase();
  return `${day}, ${time}`;
}

export default function SeatPicker({ trip }) {
  const { seats, loading, error, refresh } = useLiveSeats(trip.id);
  const { user } = useAuth();
  const navigate = useNavigate();
  const [selected, setSelected] = useState([]);
  const [limitMessage, setLimitMessage] = useState('');
  const [bookError, setBookError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);

  useEffect(() => {
    setSelected((current) =>
      current.filter((number) => {
        const seat = seats.find((item) => item.seat_number === number);
        return seat && seat.status === 'free';
      })
    );
  }, [seats]);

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

  const handleContinue = () => {
    if (selected.length === 0) return;
    if (!user) {
      setLoginOpen(true);
      return;
    }
    setBookError('');
    setPaymentOpen(true);
  };

  const handleConfirmPayment = async () => {
    try {
      const created = await bookingService.create(
        trip.id,
        selected.map((number) => ({
          seat_number: number,
          passenger_name: `Seat ${number}`,
        }))
      );
      return created;
    } catch (err) {
      if (err.code === 'SEAT_ALREADY_BOOKED' || err.status === 409) {
        setSelected([]);
        refresh().catch(() => {});
      }
      throw err;
    }
  };

  const price = Number(trip.price || 0);
  const total = price * selected.length;
  const mode = trip.mode || 'bus';
  const selectedSorted = [...selected].sort((a, b) => Number(a) - Number(b));
  const seatWord = selected.length === 1 ? 'seat' : 'seats';
  const columnCount = seats.reduce((max, seat) => {
    const place = seatPlace(seat.seat_number);
    return place ? Math.max(max, place.gridColumn) : max;
  }, 10);

  return (
    <div className="trip-book">
      <section className="trip-card trip-seats">
        <h2>Choose your seats</h2>
        <p className="trip-seats__note">
          The {mode} faces left. Seat 1 is nearest the front.
        </p>
        <div className="trip-legend">
          <span>
            <i className="seat-face" /> Available
          </span>
          <span>
            <i className="seat-face is-booked" /> Booked
          </span>
          <span>
            <i className="seat-face is-selected" /> Selected
          </span>
        </div>
        {error && <ErrorMessage message={error} onRetry={() => refresh().catch(() => {})} />}
        <LoadingBlock active={loading} />
        {!loading && !error && seats.length === 0 && (
          <EmptyState message="This trip has no seats yet." />
        )}
        {!loading && seats.length > 0 && (
          <div className="bus">
              <div className="bus-cab">
                <span className="bus-wheel" aria-hidden="true" />
                <span className="bus-front">Front</span>
              </div>
              <div className="bus-scroll">
              <div className="seat-grid" style={{ '--seat-columns': columnCount }}>
                <div className="aisle" />
                {seats.map((seat) => {
                  const place = seatPlace(seat.seat_number);
                  if (!place) return null;
                  const isSelected = selected.includes(seat.seat_number);
                  const isBooked = seat.status !== 'free';
                  const face = isBooked ? 'is-booked' : isSelected ? 'is-selected' : '';
                  return (
                    <button
                      key={seat.seat_number}
                      type="button"
                      className={`seat seat-face ${face}`}
                      style={place}
                      disabled={isBooked}
                      aria-pressed={isSelected}
                      aria-label={
                        isBooked ? `Seat ${seat.seat_number}, booked` : `Seat ${seat.seat_number}`
                      }
                      onClick={() => toggle(seat)}
                    >
                      {seat.seat_number}
                    </button>
                  );
                })}
              </div>
              </div>
            </div>
        )}
        {limitMessage && <p className="trip-limit">{limitMessage}</p>}
      </section>

      <aside className="trip-card trip-summary">
        <h2>Your booking</h2>
        <p className="trip-summary__route">
          {trip.origin} → {trip.destination}
        </p>
        <p className="trip-summary__when">
          {mode.charAt(0).toUpperCase() + mode.slice(1)}
          {whenLabel(trip.departure_time) ? ` · ${whenLabel(trip.departure_time)}` : ''}
        </p>
        <div className="trip-summary__rule" />
        <p className="trip-summary__label">Seats</p>
        <div className="trip-pills">
          {selectedSorted.length === 0 && <em>None selected yet</em>}
          {selectedSorted.map((number) => (
            <span key={number}>{number}</span>
          ))}
        </div>
        <div className="trip-summary__rule" />
        <div className="trip-summary__math">
          <span>
            {selected.length} {seatWord} x {rupee(price)}
          </span>
          <span>{rupee(total)}</span>
        </div>
        <div className="trip-summary__total">
          <span>Total</span>
          <span>{rupee(total)}</span>
        </div>
        {bookError && <ErrorMessage message={bookError} />}
        <button
          type="button"
          className="trip-book-button"
          onClick={handleContinue}
          disabled={selected.length === 0}
        >
          {selected.length === 0 ? 'Select a seat' : `Continue to pay ${rupee(total)}`}
        </button>
        <p className="trip-summary__limit">Up to 6 seats per booking</p>
      </aside>
      <PaymentModal
        open={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        trip={trip}
        selected={selected}
        total={total}
        onConfirmPayment={handleConfirmPayment}
      />
      <LoginPrompt open={loginOpen} onClose={() => setLoginOpen(false)} />
    </div>
  );
}

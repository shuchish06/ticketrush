import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import PageContainer from '../components/layout/PageContainer';
import Button from '../components/common/Button';
import ErrorMessage from '../components/common/ErrorMessage';
import LoadingBlock from '../components/common/LoadingBlock';
import ConfirmDialog from '../components/common/ConfirmDialog';
import Notice from '../components/common/Notice';
import StatusBadge from '../components/common/StatusBadge';
import { bookingService } from '../services/bookingService';
import { formatWhen } from '../utils/format';

export default function BookingDetailPage() {
  const { bookingId } = useParams();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setBooking(await bookingService.get(bookingId));
    } catch (err) {
      setBooking(null);
      if (err.status === 404) setError('Booking not found.');
      else if (err.status === 403) setError(err.message || "You don't have access.");
      else setError(err.message || 'Could not load this booking.');
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    load();
  }, [load]);

  const cancel = async () => {
    setCancelling(true);
    setCancelError('');
    try {
      const updated = await bookingService.cancel(bookingId);
      setBooking(updated);
      setConfirmOpen(false);
      setNotice('Booking cancelled. The seats are free again.');
    } catch (err) {
      setCancelError(err.message || 'Could not cancel this booking.');
      setConfirmOpen(false);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <>
      <Navbar />
      <main style={{ flex: 1, paddingTop: '2rem', paddingBottom: '2rem' }}>
        <PageContainer>
          <div style={{ marginBottom: '1rem' }}>
            <Link to="/bookings" style={{ color: 'var(--color-muted)', fontSize: '0.9rem' }}>
              ← My Bookings
            </Link>
          </div>
          {error && <ErrorMessage message={error} onRetry={load} />}
          <LoadingBlock active={loading} />
          {!loading && booking && (
            <>
              <h1 style={{ fontSize: '1.5rem', marginBottom: '0.75rem' }}>
                {booking.origin} → {booking.destination}
              </h1>
              <Notice message={notice} />
              {cancelError && <ErrorMessage message={cancelError} />}
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
                <StatusBadge>{booking.state}</StatusBadge>
                <StatusBadge>{booking.mode}</StatusBadge>
              </div>
              <p style={{ marginBottom: '0.35rem' }}>Departs {formatWhen(booking.departure_time)}</p>
              <p style={{ marginBottom: '1rem', fontWeight: 700 }}>₹{Number(booking.total_price).toFixed(2)}</p>
              <h2 style={{ fontSize: '1.05rem', marginBottom: '0.5rem' }}>Passengers</h2>
              <ul style={{ marginBottom: '1.25rem', paddingLeft: '1.1rem' }}>
                {(booking.seats || []).map((seat) => (
                  <li key={seat.seat_number}>
                    Seat {seat.seat_number}: {seat.passenger_name}
                  </li>
                ))}
              </ul>
              {booking.state === 'upcoming' && (
                <Button type="button" variant="secondary" onClick={() => setConfirmOpen(true)}>
                  Cancel booking
                </Button>
              )}
            </>
          )}
        </PageContainer>
      </main>
      <ConfirmDialog
        open={confirmOpen}
        title="Cancel this booking?"
        message="The seats will be released. This cannot be undone from the ticket page."
        confirmLabel="Cancel booking"
        busy={cancelling}
        onConfirm={cancel}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}

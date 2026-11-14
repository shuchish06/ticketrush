import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import Navbar from '../../components/layout/Navbar';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import EmptyState from '../../components/common/EmptyState';
import LoadingBlock from '../../components/common/LoadingBlock';
import Notice from '../../components/common/Notice';
import Pagination, { PAGE_SIZE } from '../../components/common/Pagination';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import StatusBadge from '../../components/common/StatusBadge';
import { adminService } from '../../services/adminService';
import { tripService } from '../../services/tripService';
import { formatWhen, toDateTimeLocal, toIso } from '../../utils/format';

export default function TripSummaryPage() {
  const { tripId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const passed = location.state?.trip?.id === tripId ? location.state.trip : null;
  const [trip, setTrip] = useState(passed);
  const [summary, setSummary] = useState(null);
  const [bookings, setBookings] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [blocked, setBlocked] = useState(null);
  const [departure, setDeparture] = useState(toDateTimeLocal(passed?.departure_time));
  const [arrival, setArrival] = useState(toDateTimeLocal(passed?.arrival_time));
  const [price, setPrice] = useState(passed?.price != null ? String(passed.price) : '');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [stats, people, publicTrip] = await Promise.all([
        adminService.tripSummary(tripId),
        adminService.tripBookings(tripId, { page, limit: PAGE_SIZE }),
        tripService.getTrip(tripId).catch(() => null),
      ]);
      setSummary(stats);
      setBookings(people);
      setTrip((current) => current || publicTrip);
      if (!passed && publicTrip) {
        setDeparture((value) => value || toDateTimeLocal(publicTrip.departure_time));
        setPrice((value) => value || (publicTrip.price != null ? String(publicTrip.price) : ''));
      }
    } catch (err) {
      setError(err.status === 404 ? 'Trip not found.' : err.message || 'Could not load this trip.');
    } finally {
      setLoading(false);
    }
  }, [tripId, page, passed]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (event) => {
    event.preventDefault();
    const body = {};
    const nextDeparture = toIso(departure);
    const nextArrival = toIso(arrival);
    if (departure && nextDeparture) body.departure_time = nextDeparture;
    if (arrival && nextArrival) body.arrival_time = nextArrival;
    if (price !== '') body.price = Number(price);
    if (!Object.keys(body).length) {
      setFormError('Enter a time or a price to update.');
      return;
    }
    setSaving(true);
    setFormError('');
    setNotice('');
    try {
      const updated = await adminService.updateTrip(tripId, body);
      setTrip(updated);
      setNotice('Trip updated. Existing booking totals were not changed.');
    } catch (err) {
      setFormError(err.message || 'Could not update this trip.');
    } finally {
      setSaving(false);
    }
  };

  const cancelTrip = async () => {
    setSaving(true);
    setFormError('');
    try {
      const result = await adminService.cancelTrip(tripId);
      setTrip((current) => (current ? { ...current, status: result.status } : { id: tripId, status: result.status }));
      setNotice(`Trip cancelled. ${result.bookings_cancelled} booking(s) were cancelled.`);
      setConfirmOpen(false);
      await load();
    } catch (err) {
      setConfirmOpen(false);
      setBlocked({
        title: 'This trip cannot be cancelled',
        message: err.message || 'Could not cancel this trip.',
      });
    } finally {
      setSaving(false);
    }
  };

  const removeTrip = async () => {
    setSaving(true);
    setFormError('');
    try {
      await adminService.deleteTrip(tripId);
      navigate('/admin/trips');
    } catch (err) {
      setConfirmRemove(false);
      setBlocked({
        title: 'This trip cannot be removed',
        message: err.message || 'Could not remove this trip.',
      });
    } finally {
      setSaving(false);
    }
  };

  const people = bookings?.items || [];
  const cancelled = trip?.status === 'cancelled';

  return (
    <>
      <Navbar />
      <main style={{ flex: 1, paddingTop: '2rem', paddingBottom: '2rem' }}>
        <PageContainer>
          <Link to="/admin/trips" style={{ color: 'var(--color-muted)', fontSize: '0.9rem' }}>← Trips</Link>
          <h1 style={{ fontSize: '1.5rem', margin: '0.75rem 0 1rem' }}>
            {trip?.origin ? `${trip.origin} → ${trip.destination}` : 'Trip summary'}
          </h1>
          {trip?.status && <div style={{ marginBottom: '0.75rem' }}><StatusBadge>{trip.status}</StatusBadge></div>}
          <Notice message={notice} />
          {error && <ErrorMessage message={error} onRetry={load} />}
          <LoadingBlock active={loading && !summary} />
          {summary && (
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
              {[
                ['Total seats', summary.total_seats],
                ['Sold', summary.sold],
                ['Remaining', summary.remaining],
                ['Revenue', `₹${Number(summary.revenue).toFixed(2)}`],
              ].map(([label, value]) => (
                <div key={label} style={{ border: '1px solid var(--color-border)', borderRadius: '4px', padding: '0.75rem 1rem', minWidth: '120px' }}>
                  <div style={{ color: 'var(--color-muted)', fontSize: '0.85rem' }}>{label}</div>
                  <div style={{ fontWeight: 700, fontSize: '1.2rem' }}>{value}</div>
                </div>
              ))}
            </div>
          )}

          {!cancelled && (
            <form onSubmit={save} style={{ maxWidth: '640px', marginBottom: '1.5rem' }}>
              <h2 style={{ fontSize: '1.1rem', marginBottom: '0.75rem' }}>Change time or price</h2>
              {formError && <ErrorMessage message={formError} />}
              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <div>
                  <label htmlFor="edit-departure">Departure</label>
                  <input id="edit-departure" type="datetime-local" value={departure} onChange={(event) => setDeparture(event.target.value)} />
                </div>
                <div>
                  <label htmlFor="edit-arrival">Arrival</label>
                  <input id="edit-arrival" type="datetime-local" value={arrival} onChange={(event) => setArrival(event.target.value)} />
                </div>
                <div>
                  <label htmlFor="edit-price">Price</label>
                  <input id="edit-price" type="number" min="1" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} />
                </div>
                <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
              </div>
              <p style={{ color: 'var(--color-muted)', marginTop: '0.5rem', fontSize: '0.9rem' }}>
                {trip?.departure_time ? `Current departure ${formatWhen(trip.departure_time)}. ` : ''}
                Arrival is filled in when you open this page from the trip list. A public trip does not include arrival time.
              </p>
            </form>
          )}

          <div style={{ marginBottom: '1.5rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            {!cancelled && (
              <Button type="button" variant="secondary" onClick={() => setConfirmOpen(true)}>
                Cancel trip
              </Button>
            )}
            <Button type="button" variant="secondary" onClick={() => setConfirmRemove(true)}>
              Remove trip
            </Button>
          </div>

          <h2 style={{ fontSize: '1.1rem', marginBottom: '0.75rem' }}>Passengers</h2>
          {!loading && people.length === 0 && <EmptyState message="No passengers on this trip." />}
          {people.length > 0 && (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    {['Passenger', 'Seat', 'Status', 'Booking'].map((heading) => (
                      <th key={heading} style={{ textAlign: 'left', padding: '0.5rem', borderBottom: '1px solid var(--color-border)' }}>
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {people.map((person) => (
                    <tr key={`${person.booking_id}-${person.seat_number}`}>
                      <td style={{ padding: '0.5rem' }}>{person.passenger_name}</td>
                      <td style={{ padding: '0.5rem' }}>{person.seat_number}</td>
                      <td style={{ padding: '0.5rem' }}>{person.status}</td>
                      <td style={{ padding: '0.5rem', fontFamily: 'monospace', fontSize: '0.85rem' }}>{person.booking_id}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pagination
                page={bookings.page || page}
                total={bookings.total || 0}
                limit={bookings.limit || PAGE_SIZE}
                onPageChange={setPage}
              />
            </div>
          )}
        </PageContainer>
      </main>
      <ConfirmDialog
        open={confirmOpen}
        title="Cancel this trip and every booking?"
        message="This marks the trip cancelled, cancels its confirmed bookings, and frees the seats. An admin can do this even after departure."
        confirmLabel="Cancel trip"
        busy={saving}
        onConfirm={cancelTrip}
        onCancel={() => setConfirmOpen(false)}
      />
      <ConfirmDialog
        open={confirmRemove}
        title="Remove this trip?"
        message="This deletes the trip, its seats, and its bookings. The route stays until you delete it, and only after every trip on that route is gone."
        confirmLabel="Remove trip"
        busy={saving}
        onConfirm={removeTrip}
        onCancel={() => setConfirmRemove(false)}
      />
      <ConfirmDialog
        open={Boolean(blocked)}
        alert
        title={blocked?.title || 'This cannot be done'}
        message={blocked?.message || ''}
        confirmLabel="OK"
        onCancel={() => setBlocked(null)}
      />
    </>
  );
}

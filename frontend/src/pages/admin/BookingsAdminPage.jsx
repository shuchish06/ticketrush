import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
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
import { formatWhen } from '../../utils/format';

export default function BookingsAdminPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [blocked, setBlocked] = useState(null);
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const filters = {
    status: searchParams.get('status') || '',
    trip_id: searchParams.get('trip_id') || '',
    date: searchParams.get('date') || '',
    user: searchParams.get('user') || '',
    page: searchParams.get('page') || '1',
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await adminService.listBookings({ ...filters, limit: PAGE_SIZE }));
    } catch (err) {
      setData(null);
      setError(err.message || 'Could not load bookings.');
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams.toString()]);

  useEffect(() => {
    load();
  }, [load]);

  const apply = (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    ['status', 'trip_id', 'date', 'user'].forEach((key) => {
      const value = String(form.get(key) || '').trim();
      if (value) params.set(key, value);
    });
    setSearchParams(params);
  };

  const cancel = async () => {
    if (!pending) return;
    setBusy(true);
    setNotice('');
    try {
      await adminService.cancelBooking(pending.id);
      setPending(null);
      setNotice('Booking cancelled for the passenger.');
      await load();
    } catch (err) {
      setPending(null);
      setBlocked({
        title: 'This booking cannot be cancelled',
        message: err.message || 'Could not cancel that booking.',
      });
    } finally {
      setBusy(false);
    }
  };

  const items = data?.items || [];

  return (
    <>
      <Navbar />
      <main style={{ flex: 1, paddingTop: '2rem', paddingBottom: '2rem' }}>
        <PageContainer>
          <h1 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>All bookings</h1>
          <form onSubmit={apply} style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end', marginBottom: '1rem' }}>
            <div>
              <label htmlFor="booking-status">Status</label>
              <select id="booking-status" name="status" defaultValue={filters.status}>
                <option value="">All</option>
                <option value="confirmed">Confirmed</option>
                <option value="cancelled">Cancelled</option>
                <option value="upcoming">Upcoming</option>
                <option value="past">Past</option>
              </select>
            </div>
            <div>
              <label htmlFor="booking-trip">Trip id</label>
              <input id="booking-trip" name="trip_id" defaultValue={filters.trip_id} />
            </div>
            <div>
              <label htmlFor="booking-date">Departure date</label>
              <input id="booking-date" name="date" type="date" defaultValue={filters.date} />
            </div>
            <div>
              <label htmlFor="booking-user">User</label>
              <input id="booking-user" name="user" placeholder="Name, email, or id" defaultValue={filters.user} />
            </div>
            <Button type="submit">Filter</Button>
          </form>
          <Notice message={notice} />
          {error && <ErrorMessage message={error} onRetry={load} />}
          <LoadingBlock active={loading} />
          {!loading && !error && items.length === 0 && <EmptyState message="No bookings match these filters." />}
          {!loading && items.length > 0 && (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    {['Passenger', 'Trip', 'Seats', 'Price', 'Status', ''].map((heading) => (
                      <th key={heading || 'action'} style={{ textAlign: 'left', padding: '0.5rem', borderBottom: '1px solid var(--color-border)' }}>
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((booking) => (
                    <tr key={booking.id}>
                      <td style={{ padding: '0.5rem' }}>
                        {booking.display_name || booking.email || booking.user_id}
                        <div style={{ color: 'var(--color-muted)', fontSize: '0.85rem' }}>{booking.email}</div>
                      </td>
                      <td style={{ padding: '0.5rem' }}>
                        {booking.origin} → {booking.destination}
                        <div style={{ color: 'var(--color-muted)', fontSize: '0.85rem' }}>
                          {formatWhen(booking.departure_time)}
                        </div>
                      </td>
                      <td style={{ padding: '0.5rem' }}>
                        {(booking.seats || []).map((seat) => seat.seat_number).join(', ') || '—'}
                      </td>
                      <td style={{ padding: '0.5rem' }}>₹{Number(booking.total_price).toFixed(2)}</td>
                      <td style={{ padding: '0.5rem' }}>
                        <StatusBadge>{booking.state || booking.status}</StatusBadge>
                      </td>
                      <td style={{ padding: '0.5rem' }}>
                        {booking.status !== 'cancelled' && (
                          <Button type="button" variant="secondary" onClick={() => setPending(booking)}>
                            Cancel
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pagination
                page={data.page || Number(filters.page)}
                total={data.total || 0}
                limit={data.limit || PAGE_SIZE}
                onPageChange={(nextPage) => {
                  const params = new URLSearchParams(searchParams);
                  if (nextPage > 1) params.set('page', String(nextPage));
                  else params.delete('page');
                  setSearchParams(params);
                }}
              />
            </div>
          )}
        </PageContainer>
      </main>
      <ConfirmDialog
        open={Boolean(pending)}
        title="Cancel this passenger's booking?"
        message={
          pending
            ? `This frees the seats on ${pending.origin} → ${pending.destination}. An admin can cancel after departure.`
            : ''
        }
        confirmLabel="Cancel booking"
        busy={busy}
        onConfirm={cancel}
        onCancel={() => setPending(null)}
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

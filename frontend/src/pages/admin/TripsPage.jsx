import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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

export default function TripsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [blocked, setBlocked] = useState(null);
  const filters = {
    mode: searchParams.get('mode') || '',
    status: searchParams.get('status') || '',
    route_id: searchParams.get('route_id') || '',
    date: searchParams.get('date') || '',
    page: searchParams.get('page') || '1',
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [trips, routePage] = await Promise.all([
        adminService.listTrips({ ...filters, limit: PAGE_SIZE }),
        adminService.listRoutes({ page: 1, limit: 100 }),
      ]);
      setData(trips);
      setRoutes(routePage.items || []);
    } catch (err) {
      setData(null);
      setError(err.message || 'Could not load trips.');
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
    ['mode', 'status', 'route_id', 'date'].forEach((key) => {
      const value = String(form.get(key) || '');
      if (value) params.set(key, value);
    });
    setSearchParams(params);
  };

  const removeTrip = async () => {
    if (!pending) return;
    setRemoving(true);
    setError('');
    setNotice('');
    try {
      const result = await adminService.deleteTrip(pending.id);
      setPending(null);
      setNotice(
        `Trip removed. ${result.bookings_removed} booking${result.bookings_removed === 1 ? '' : 's'} removed with it.`,
      );
      await load();
    } catch (err) {
      const name = pending ? `${pending.origin} → ${pending.destination}` : 'This trip';
      setPending(null);
      setBlocked({
        title: 'This trip cannot be removed',
        message: `${name} cannot be removed. ${err.message || 'Try again.'}`,
      });
    } finally {
      setRemoving(false);
    }
  };

  const items = data?.items || [];

  return (
    <>
      <Navbar />
      <main style={{ flex: 1, paddingTop: '2rem', paddingBottom: '2rem' }}>
        <PageContainer>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>Trips</h1>
            <Link to="/admin/trips/new">New trip</Link>
          </div>
          <form onSubmit={apply} style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem', alignItems: 'flex-end' }}>
            <div>
              <label htmlFor="trip-mode">Mode</label>
              <select id="trip-mode" name="mode" defaultValue={filters.mode}>
                <option value="">All</option>
                <option value="bus">Bus</option>
                <option value="train">Train</option>
              </select>
            </div>
            <div>
              <label htmlFor="trip-status">Status</label>
              <select id="trip-status" name="status" defaultValue={filters.status}>
                <option value="">All</option>
                <option value="scheduled">Scheduled</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <div>
              <label htmlFor="trip-route">Route</label>
              <select id="trip-route" name="route_id" defaultValue={filters.route_id}>
                <option value="">All</option>
                {routes.map((route) => (
                  <option key={route.id} value={route.id}>
                    {route.origin} → {route.destination}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="trip-date">Date</label>
              <input id="trip-date" name="date" type="date" defaultValue={filters.date} />
            </div>
            <Button type="submit">Filter</Button>
          </form>
          <Notice message={notice} />
          {error && <ErrorMessage message={error} onRetry={load} />}
          <LoadingBlock active={loading} />
          {!loading && !error && items.length === 0 && <EmptyState message="No trips match these filters." />}
          {!loading && items.length > 0 && (
            <div style={{ overflowX: 'auto' }}>
              <p style={{ color: 'var(--color-muted)', marginTop: 0, marginBottom: '0.75rem' }}>
                {data.total || items.length} {(data.total || items.length) === 1 ? 'trip' : 'trips'}
              </p>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    {['Route', 'When', 'Class', 'Price', 'Seats', 'Status', ''].map((heading) => (
                      <th key={heading} style={{ textAlign: 'left', padding: '0.5rem', borderBottom: '1px solid var(--color-border)' }}>
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((trip) => (
                    <tr key={trip.id}>
                      <td style={{ padding: '0.5rem' }}>
                        <StatusBadge>{trip.mode}</StatusBadge>{' '}
                        {trip.origin} → {trip.destination}
                      </td>
                      <td style={{ padding: '0.5rem' }}>
                        {formatWhen(trip.departure_time)}
                        <div style={{ color: 'var(--color-muted)', fontSize: '0.85rem' }}>
                          {formatWhen(trip.arrival_time)}
                        </div>
                      </td>
                      <td style={{ padding: '0.5rem' }}>{trip.vehicle_class || '—'}</td>
                      <td style={{ padding: '0.5rem' }}>₹{Number(trip.price).toFixed(2)}</td>
                      <td style={{ padding: '0.5rem' }}>{trip.seats_booked}/{trip.total_seats}</td>
                      <td style={{ padding: '0.5rem' }}><StatusBadge>{trip.status}</StatusBadge></td>
                      <td style={{ padding: '0.5rem' }}>
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => navigate(`/admin/trips/${trip.id}`, { state: { trip } })}
                        >
                          Summary
                        </Button>{' '}
                        <Button type="button" variant="secondary" onClick={() => setPending(trip)}>
                          Remove
                        </Button>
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
        title="Remove this trip?"
        message={
          pending
            ? `${pending.origin} → ${pending.destination} on ${formatWhen(pending.departure_time)} will be deleted, including its seats and bookings. Cancelled trips are included. After every trip on a route is removed, that route can be deleted.`
            : ''
        }
        confirmLabel="Remove trip"
        busy={removing}
        onConfirm={removeTrip}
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

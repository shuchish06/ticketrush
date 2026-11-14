import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import PageContainer from '../components/layout/PageContainer';
import Button from '../components/common/Button';
import ErrorMessage from '../components/common/ErrorMessage';
import EmptyState from '../components/common/EmptyState';
import LoadingBlock from '../components/common/LoadingBlock';
import Pagination, { PAGE_SIZE } from '../components/common/Pagination';
import StatusBadge from '../components/common/StatusBadge';
import { bookingService } from '../services/bookingService';
import { formatWhen } from '../utils/format';

const TABS = [
  ['upcoming', 'Upcoming'],
  ['past', 'Past'],
  ['cancelled', 'Cancelled'],
];

export default function BookingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get('status') || 'upcoming';
  const page = Math.max(1, Number(searchParams.get('page') || '1'));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await bookingService.listMine({ status, page, limit: PAGE_SIZE }));
    } catch (err) {
      setData(null);
      setError(
        err.status === 403 ? err.message || "You don't have access." : err.message || 'Could not load bookings.'
      );
    } finally {
      setLoading(false);
    }
  }, [status, page]);

  useEffect(() => {
    load();
  }, [load]);

  const setTab = (nextStatus) => {
    const params = new URLSearchParams();
    params.set('status', nextStatus);
    setSearchParams(params);
  };

  const items = data?.items || [];

  return (
    <>
      <Navbar />
      <main style={{ flex: 1, paddingTop: '2rem', paddingBottom: '2rem' }}>
        <PageContainer>
          <h1 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>My Bookings</h1>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            {TABS.map(([value, label]) => (
              <Button
                key={value}
                type="button"
                variant={status === value ? 'primary' : 'secondary'}
                onClick={() => setTab(value)}
              >
                {label}
              </Button>
            ))}
          </div>
          {error && <ErrorMessage message={error} onRetry={load} />}
          <LoadingBlock active={loading} />
          {!loading && !error && items.length === 0 && (
            <EmptyState message={`No ${status} bookings.`} />
          )}
          {!loading && items.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {items.map((booking) => (
                <article
                  key={booking.id}
                  style={{ border: '1px solid var(--color-border)', borderRadius: '4px', padding: '1rem' }}
                >
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <StatusBadge>{booking.state}</StatusBadge>
                    <strong>
                      {booking.origin} → {booking.destination}
                    </strong>
                  </div>
                  <p style={{ color: 'var(--color-muted)', margin: '0.35rem 0' }}>
                    {formatWhen(booking.departure_time)} · {booking.mode} · ₹{Number(booking.total_price).toFixed(2)}
                  </p>
                  <Link to={`/bookings/${booking.id}`}>View ticket</Link>
                </article>
              ))}
              <Pagination
                page={data.page || page}
                total={data.total || 0}
                limit={data.limit || PAGE_SIZE}
                onPageChange={(nextPage) => {
                  const params = new URLSearchParams(searchParams);
                  params.set('status', status);
                  if (nextPage > 1) params.set('page', String(nextPage));
                  else params.delete('page');
                  setSearchParams(params);
                }}
              />
            </div>
          )}
        </PageContainer>
      </main>
    </>
  );
}

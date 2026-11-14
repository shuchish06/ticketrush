import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import PageContainer from '../components/layout/PageContainer';
import TripCard from '../components/trips/TripCard';
import TripFilters from '../components/trips/TripFilters';
import ErrorMessage from '../components/common/ErrorMessage';
import EmptyState from '../components/common/EmptyState';
import LoadingBlock from '../components/common/LoadingBlock';
import Pagination, { PAGE_SIZE } from '../components/common/Pagination';
import { tripService } from '../services/tripService';

const PAGE_LIMIT = PAGE_SIZE;

export default function TripListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [trips, setTrips] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(PAGE_LIMIT);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const filters = {
    origin: searchParams.get('origin') || '',
    destination: searchParams.get('destination') || '',
    date: searchParams.get('date') || '',
    mode: searchParams.get('mode') || '',
    min_price: searchParams.get('min_price') || '',
    max_price: searchParams.get('max_price') || '',
    sort: searchParams.get('sort') || '',
    page: searchParams.get('page') || '1',
    limit: String(PAGE_LIMIT),
  };

  const fetchTrips = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await tripService.getTrips(filters);
      setTrips(Array.isArray(data?.items) ? data.items : []);
      setTotal(Number(data?.total) || 0);
      setPage(Number(data?.page) || 1);
      setLimit(Number(data?.limit) || PAGE_LIMIT);
    } catch (err) {
      setTrips([]);
      setTotal(0);
      setError(err.message || 'Failed to load trips.');
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams.toString()]);

  useEffect(() => {
    fetchTrips();
  }, [fetchTrips]);

  const writeParams = (nextFilters, nextPage) => {
    const params = new URLSearchParams();
    if (nextFilters.origin) params.set('origin', nextFilters.origin);
    if (nextFilters.destination) params.set('destination', nextFilters.destination);
    if (nextFilters.date) params.set('date', nextFilters.date);
    if (nextFilters.mode) params.set('mode', nextFilters.mode);
    if (nextFilters.min_price !== '' && nextFilters.min_price != null) {
      params.set('min_price', nextFilters.min_price);
    }
    if (nextFilters.max_price !== '' && nextFilters.max_price != null) {
      params.set('max_price', nextFilters.max_price);
    }
    if (nextFilters.sort) params.set('sort', nextFilters.sort);
    if (nextPage > 1) params.set('page', String(nextPage));
    setSearchParams(params);
  };

  return (
    <>
      <Navbar />
      <main style={{ flex: 1, paddingTop: '2rem', paddingBottom: '2rem' }}>
        <PageContainer>
          <h1 style={{ fontSize: '1.5rem', fontWeight: '700', marginBottom: '1.25rem' }}>
            Available Trips
          </h1>
          <TripFilters filters={filters} onFilterChange={(next) => writeParams(next, 1)} />
          {error && <ErrorMessage message={error} onRetry={fetchTrips} />}
          <LoadingBlock active={loading} />
          {!loading && !error && trips.length === 0 && (
            <EmptyState message="No trips found for your search." />
          )}
          {!loading && trips.length > 0 && (
            <>
              <p style={{ color: 'var(--color-muted)', marginTop: 0, marginBottom: '0.75rem' }}>
                {total} {total === 1 ? 'trip' : 'trips'}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {trips.map((trip) => (
                  <TripCard key={trip.id} trip={trip} />
                ))}
              </div>
              <Pagination
                page={page}
                total={total}
                limit={limit}
                onPageChange={(nextPage) => writeParams(filters, nextPage)}
              />
            </>
          )}
        </PageContainer>
      </main>
    </>
  );
}

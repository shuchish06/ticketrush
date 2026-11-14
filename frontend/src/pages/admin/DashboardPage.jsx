import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../../components/layout/Navbar';
import PageContainer from '../../components/layout/PageContainer';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingBlock from '../../components/common/LoadingBlock';
import { adminService } from '../../services/adminService';

const CARDS = [
  ['trip_count', 'Trips'],
  ['booking_count', 'Bookings'],
  ['seats_sold', 'Seats sold'],
  ['revenue', 'Revenue'],
];

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setStats(await adminService.dashboardStats());
    } catch (err) {
      setStats(null);
      setError(err.message || 'Could not load dashboard stats.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <Navbar />
      <main style={{ flex: 1, paddingTop: '2rem', paddingBottom: '2rem' }}>
        <PageContainer>
          <h1 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>Admin dashboard</h1>
          {error && <ErrorMessage message={error} onRetry={load} />}
          <LoadingBlock active={loading} />
          {stats && (
            <>
              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
                {CARDS.map(([key, label]) => (
                  <div
                    key={key}
                    style={{
                      border: '1px solid var(--color-border)',
                      borderRadius: '4px',
                      padding: '1rem',
                      minWidth: '140px',
                    }}
                  >
                    <div style={{ color: 'var(--color-muted)', fontSize: '0.85rem' }}>{label}</div>
                    <div style={{ fontWeight: 700, fontSize: '1.4rem' }}>
                      {key === 'revenue' ? `₹${Number(stats.revenue).toFixed(2)}` : stats[key]}
                    </div>
                  </div>
                ))}
              </div>
              <p style={{ color: 'var(--color-muted)', marginBottom: '1rem' }}>
                Trip and booking counts include cancelled rows. Seats sold and revenue count confirmed bookings only.
              </p>
              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                <Link to="/admin/routes">Routes</Link>
                <Link to="/admin/trips">Trips</Link>
                <Link to="/admin/bookings">Bookings</Link>
                <Link to="/admin/users">Users</Link>
              </div>
            </>
          )}
        </PageContainer>
      </main>
    </>
  );
}

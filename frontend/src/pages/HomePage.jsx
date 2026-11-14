import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import PageContainer from '../components/layout/PageContainer';
import Button from '../components/common/Button';
import LocationInput from '../components/common/LocationInput';
import ErrorMessage from '../components/common/ErrorMessage';
import EmptyState from '../components/common/EmptyState';
import LoadingBlock from '../components/common/LoadingBlock';
import StatusBadge from '../components/common/StatusBadge';
import PassengerDashboard from '../components/home/PassengerDashboard';
import { routeService } from '../services/routeService';
import { healthService } from '../services/healthService';
import { useAuth } from '../hooks/useAuth';

const headlineStyle = {
  fontSize: '2rem',
  fontWeight: '700',
  color: 'var(--color-text)',
  marginBottom: '0.5rem',
};

const subStyle = {
  color: 'var(--color-muted)',
  marginBottom: '2rem',
  fontSize: '1.05rem',
};

const formCardStyle = {
  backgroundColor: 'var(--color-surface)',
  border: '1px solid var(--color-border)',
  borderRadius: '4px',
  padding: '1.5rem',
  marginBottom: '2rem',
  maxWidth: '640px',
};

const fieldStyle = {
  marginBottom: '1rem',
};

const modeRowStyle = {
  display: 'flex',
  gap: '0.5rem',
  flexWrap: 'wrap',
  marginBottom: '1rem',
};

export default function HomePage() {
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [date, setDate] = useState('');
  const [mode, setMode] = useState('');
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [backendStatus, setBackendStatus] = useState('checking');
  const navigate = useNavigate();
  const { profile } = useAuth();

  const loadRoutes = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await routeService.getPopular();
      setRoutes(Array.isArray(data) ? data : []);
    } catch (err) {
      setRoutes([]);
      setError(err.message || 'Could not load popular routes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoutes();
    healthService
      .check()
      .then(() => setBackendStatus('online'))
      .catch(() => setBackendStatus('unreachable'));
  }, []);

  const handleSearch = (event) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (origin.trim()) params.set('origin', origin.trim());
    if (destination.trim()) params.set('destination', destination.trim());
    if (date) params.set('date', date);
    if (mode) params.set('mode', mode);
    navigate(`/trips?${params.toString()}`);
  };

  const routeTripsPath = (route) => {
    const params = new URLSearchParams();
    if (route.origin) params.set('origin', route.origin);
    if (route.destination) params.set('destination', route.destination);
    if (route.mode) params.set('mode', route.mode);
    return `/trips?${params.toString()}`;
  };

  return (
    <>
      <Navbar />
      <main style={{ flex: 1, paddingTop: '2rem', paddingBottom: '2rem' }}>
        <PageContainer>
          <h1 style={headlineStyle}>YatraGo – Book Your Bus &amp; Train Seats</h1>
          <p style={subStyle}>Find seats on buses and trains. Search by city, date, and mode.</p>
          {profile?.role === 'passenger' && <PassengerDashboard />}

          <div style={formCardStyle}>
            <form onSubmit={handleSearch}>
              <div style={fieldStyle}>
                <LocationInput
                  id="home-origin"
                  label="Origin"
                  placeholder="e.g. Mumbai"
                  value={origin}
                  onChange={setOrigin}
                  kind={mode === 'bus' ? 'city' : mode === 'train' ? 'station' : ''}
                />
              </div>
              <div style={fieldStyle}>
                <LocationInput
                  id="home-destination"
                  label="Destination"
                  placeholder="e.g. Pune"
                  value={destination}
                  onChange={setDestination}
                  kind={mode === 'bus' ? 'city' : mode === 'train' ? 'station' : ''}
                />
              </div>
              <div style={fieldStyle}>
                <label htmlFor="home-date">Date</label>
                <input
                  id="home-date"
                  type="date"
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                />
              </div>
              <div>
                <span style={{ display: 'block', marginBottom: '0.25rem', fontWeight: 500, fontSize: '0.9rem' }}>
                  Mode
                </span>
                <div style={modeRowStyle}>
                  {[
                    ['', 'All'],
                    ['bus', 'Bus'],
                    ['train', 'Train'],
                  ].map(([value, label]) => (
                    <Button
                      key={label}
                      type="button"
                      variant={mode === value ? 'primary' : 'secondary'}
                      onClick={() => setMode(value)}
                    >
                      {label}
                    </Button>
                  ))}
                </div>
              </div>
              <Button type="submit">Search Trips</Button>
            </form>
          </div>

          <h2 style={{ fontSize: '1.25rem', marginBottom: '0.75rem' }}>Popular routes</h2>
          {error && <ErrorMessage message={error} onRetry={loadRoutes} />}
          <LoadingBlock active={loading} />
          {!loading && !error && routes.length === 0 && (
            <EmptyState message="No popular routes yet." />
          )}
          {!loading && routes.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxWidth: '640px' }}>
              {routes.map((route) => (
                <Link
                  key={route.id}
                  to={routeTripsPath(route)}
                  style={{
                    display: 'block',
                    textAlign: 'left',
                    textDecoration: 'none',
                    color: 'inherit',
                    background: 'var(--color-bg)',
                    border: '1px solid var(--color-border)',
                    borderRadius: '4px',
                    padding: '0.75rem 1rem',
                  }}
                >
                  <strong style={{ color: 'var(--color-primary)', textDecoration: 'underline' }}>
                    {route.origin} → {route.destination}
                  </strong>
                  <div style={{ marginTop: '0.35rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <StatusBadge>{route.mode || 'bus'}</StatusBadge>
                    <span style={{ color: 'var(--color-muted)', fontSize: '0.9rem' }}>
                      {route.distance_km} km · {route.booking_count} bookings
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}

          <p style={{ marginTop: '1.5rem', fontSize: '0.9rem' }}>
            {backendStatus === 'checking' && (
              <span style={{ color: 'var(--color-muted)' }}>Checking backend…</span>
            )}
            {backendStatus === 'online' && (
              <span style={{ color: '#388E3C', fontWeight: '500' }}>Backend: online</span>
            )}
            {backendStatus === 'unreachable' && (
              <span style={{ color: 'var(--color-error)', fontWeight: '500' }}>Backend: unreachable</span>
            )}
          </p>
        </PageContainer>
      </main>
    </>
  );
}

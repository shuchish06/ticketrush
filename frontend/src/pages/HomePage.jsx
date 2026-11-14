import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import SearchIcon from '@mui/icons-material/Search';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import Navbar from '../components/layout/Navbar';
import LocationInput from '../components/common/LocationInput';
import ErrorMessage from '../components/common/ErrorMessage';
import EmptyState from '../components/common/EmptyState';
import LoadingBlock from '../components/common/LoadingBlock';
import StatusBadge from '../components/common/StatusBadge';
import PassengerDashboard from '../components/home/PassengerDashboard';
import { routeService } from '../services/routeService';
import { healthService } from '../services/healthService';
import { useAuth } from '../hooks/useAuth';
import '../styles/home.css';

function SearchDivider() {
  return (
    <Divider
      orientation="vertical"
      aria-hidden
      sx={(theme) => ({
        height: 40,
        alignSelf: 'end',
        mb: '8px',
        borderColor: 'divider',
        [theme.breakpoints.down('md')]: { display: 'none' },
      })}
    />
  );
}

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
  const pageRef = useRef(null);
  const searchSlotRef = useRef(null);

  useEffect(() => {
    const scroller = pageRef.current;
    const slot = searchSlotRef.current;
    if (!scroller || !slot) return undefined;

    const snapTarget = () => slot.offsetTop - scroller.offsetTop - 24;

    const onScroll = () => {
      const target = snapTarget();
      if (target == null) return;
      if (scroller.scrollTop < target - 2) scroller.style.scrollSnapType = 'y mandatory';
    };

    const onScrollEnd = () => {
      const target = snapTarget();
      if (target == null) return;
      if (scroller.scrollTop >= target - 2) scroller.style.scrollSnapType = 'none';
    };

    scroller.addEventListener('scroll', onScroll, { passive: true });
    scroller.addEventListener('scrollend', onScrollEnd);
    return () => {
      scroller.removeEventListener('scroll', onScroll);
      scroller.removeEventListener('scrollend', onScrollEnd);
    };
  }, []);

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

  const headline = mode === 'train' ? 'Book Your Train Now!' : 'Book Your Bus Now!';

  return (
    <>
      <main ref={pageRef} className="home-page" style={{ flex: 1 }}>
        <section className="home-hero">
          <img
            className="home-hero__bg"
            src="/hero/background.png"
            alt=""
          />
          <div className="home-hero__foreground">
            <Navbar variant="hero" />
            <h1 className="home-hero__title">{headline}</h1>
          </div>
        </section>

        <div className="home-sheet">
          <div ref={searchSlotRef} className="home-search-slot">
          <Paper
            className="home-search"
            component="form"
            elevation={0}
            onSubmit={handleSearch}
            sx={(theme) => ({
              width: '100%',
              borderRadius: '16px',
              padding: '16px 16px 8px 8px',
              backgroundColor: 'background.paper',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.08)',
            })}
          >
            <Box
              sx={(theme) => ({
                display: 'grid',
                alignItems: 'end',
                columnGap: 2,
                rowGap: 2,
                gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr) auto minmax(0, 0.8fr) auto minmax(0, 0.7fr) auto',
                [theme.breakpoints.down('md')]: {
                  gridTemplateColumns: '1fr',
                },
              })}
            >
              <Box sx={{ pl: 1 }}>
                <LocationInput
                  id="home-origin"
                  label="From"
                  placeholder="City"
                  value={origin}
                  onChange={setOrigin}
                  kind={mode === 'bus' ? 'city' : mode === 'train' ? 'station' : ''}
                />
              </Box>
              <SearchDivider />
              <LocationInput
                id="home-destination"
                label="To"
                placeholder="City"
                value={destination}
                onChange={setDestination}
                kind={mode === 'bus' ? 'city' : mode === 'train' ? 'station' : ''}
              />
              <SearchDivider />
              <Box>
                <Typography
                  component="label"
                  htmlFor="home-date"
                  variant="subtitle2"
                  sx={{ display: 'block', mb: 0.5, color: 'text.secondary', textAlign: 'left' }}
                >
                  Date
                </Typography>
                <DatePicker
                  value={date ? dayjs(date) : null}
                  onChange={(next) => setDate(next && next.isValid() ? next.format('YYYY-MM-DD') : '')}
                  slots={{ openPickerIcon: CalendarMonthOutlinedIcon }}
                  slotProps={{
                    textField: {
                      id: 'home-date',
                      variant: 'outlined',
                      size: 'medium',
                      fullWidth: true,
                      hiddenLabel: true,
                      sx: { minWidth: 0 },
                    },
                    openPickerIcon: { sx: { fontSize: 20, color: 'action.active' } },
                    popper: { placement: 'top-start' },
                  }}
                />
              </Box>
              <SearchDivider />
              <Box>
                <Typography
                  component="label"
                  htmlFor="home-mode"
                  variant="subtitle2"
                  sx={{ display: 'block', mb: 0.5, color: 'text.secondary', textAlign: 'left' }}
                >
                  Mode
                </Typography>
                <TextField
                  id="home-mode"
                  select
                  value={mode}
                  onChange={(event) => setMode(event.target.value)}
                  variant="outlined"
                  size="medium"
                  fullWidth
                  hiddenLabel
                  slotProps={{
                    select: {
                      displayEmpty: true,
                      MenuProps: {
                        anchorOrigin: { vertical: 'top', horizontal: 'left' },
                        transformOrigin: { vertical: 'bottom', horizontal: 'left' },
                      },
                    },
                  }}
                >
                  <MenuItem value="">All</MenuItem>
                  <MenuItem value="bus">Bus</MenuItem>
                  <MenuItem value="train">Train</MenuItem>
                </TextField>
              </Box>
              <Button
                type="submit"
                variant="contained"
                color="secondary"
                size="large"
                disableElevation
                startIcon={<SearchIcon sx={{ fontSize: 20 }} />}
                sx={(theme) => ({
                  height: 56,
                  minWidth: 120,
                  px: 4,
                  alignSelf: 'center',
                  borderRadius: '8px',
                  [theme.breakpoints.down('md')]: { width: '100%' },
                })}
              >
                Search
              </Button>
            </Box>
          </Paper>
          </div>

          <div className="home-below">
          {profile?.role === 'passenger' && <PassengerDashboard />}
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
          </div>
        </div>
      </main>
    </>
  );
}

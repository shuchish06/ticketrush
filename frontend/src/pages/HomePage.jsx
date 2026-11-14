import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import dayjs from 'dayjs';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import SearchIcon from '@mui/icons-material/Search';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import Navbar from '../components/layout/Navbar';
import LocationInput from '../components/common/LocationInput';
import ErrorMessage from '../components/common/ErrorMessage';
import EmptyState from '../components/common/EmptyState';
import LoadingBlock from '../components/common/LoadingBlock';
import MuiPagination from '@mui/material/Pagination';
import { PAGE_SIZE } from '../components/common/Pagination';
import StatusBadge from '../components/common/StatusBadge';
import TripCard from '../components/trips/TripCard';
import PassengerDashboard from '../components/home/PassengerDashboard';
import { routeService } from '../services/routeService';
import { tripService } from '../services/tripService';
import { healthService } from '../services/healthService';
import { useAuth } from '../hooks/useAuth';
import '../styles/home.css';

function SearchDivider({ className, sx }) {
  return (
    <Divider
      className={className}
      orientation="vertical"
      aria-hidden
      sx={[
        (theme) => ({
          height: 24,
          alignSelf: 'end',
          borderColor: 'divider',
          [theme.breakpoints.down('md')]: { display: 'none' },
        }),
        sx,
      ]}
    />
  );
}

export default function HomePage() {
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [date, setDate] = useState('');
  const [mode, setMode] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState('');
  const [searched, setSearched] = useState(false);
  const [trips, setTrips] = useState([]);
  const [tripTotal, setTripTotal] = useState(0);
  const [tripPage, setTripPage] = useState(1);
  const [tripLimit, setTripLimit] = useState(PAGE_SIZE);
  const [tripLoading, setTripLoading] = useState(false);
  const [tripError, setTripError] = useState('');
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [backendStatus, setBackendStatus] = useState('checking');
  const { profile } = useAuth();
  const pageRef = useRef(null);
  const searchSlotRef = useRef(null);

  useLayoutEffect(() => {
    const scroller = pageRef.current;
    const slot = searchSlotRef.current;
    if (!scroller || !slot) return undefined;

    const snapTarget = () => slot.offsetTop - scroller.offsetTop - 24;
    const desktopQuery = window.matchMedia('(min-width: 900px)');
    const gridOf = () => slot.querySelector('.home-search-grid');
    const formOf = () => slot.querySelector('.home-search');

    const syncStickTop = () => {
      const height = slot.getBoundingClientRect().height;
      scroller.style.setProperty('--home-stick-top', `${Math.round(24 + height + 16)}px`);
    };
    syncStickTop();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(syncStickTop);
    observer?.observe(slot);

    const measureExtra = () => {
      const node = gridOf();
      if (!node || !desktopQuery.matches || !node.querySelector('.home-search-extra')) return 0;
      node.style.gridTemplateRows = 'auto auto';
      node.style.rowGap = '24px';
      let height = 0;
      node.querySelectorAll('.home-search-extra').forEach((el) => {
        height = Math.max(height, el.getBoundingClientRect().height);
      });
      node.style.gridTemplateRows = '';
      node.style.rowGap = '';
      return Math.ceil(height);
    };

    let extraHeight = measureExtra();
    let progress = 0;
    let velocity = 0;
    let lastTop = scroller.scrollTop;
    let lastTime = performance.now();
    let frame = 0;

    const apply = (value) => {
      const node = gridOf();
      const card = formOf();
      if (!node || !card) return;
      const next = searched ? value : 0;
      node.style.setProperty('--search-extra', `${extraHeight}px`);
      node.style.setProperty('--search-expand', next.toFixed(4));
      card.classList.toggle('home-search--open', next > 0.92);
    };

    const span = () => Math.max(snapTarget() || 1, 1);

    const tick = (now) => {
      const dt = Math.min(34, Math.max(1, now - lastTime));
      lastTime = now;
      const top = scroller.scrollTop;
      const instant = (top - lastTop) / dt;
      lastTop = top;
      velocity = velocity * 0.72 + instant * 0.28;

      if (!searched || !desktopQuery.matches || extraHeight <= 0) {
        progress = 0;
        apply(0);
        frame = 0;
        return;
      }

      const distance = span();
      const lead = Math.max(-distance * 0.35, Math.min(distance * 0.35, velocity * 160));
      const target = Math.max(0, Math.min(1, (top + lead) / distance));
      progress += (target - progress) * (1 - Math.exp(-dt / 150));
      if (Math.abs(target - progress) < 0.002 && Math.abs(velocity) < 0.02) {
        progress = target;
        velocity = 0;
      }
      apply(progress);
      if (progress !== target || velocity !== 0) frame = requestAnimationFrame(tick);
      else frame = 0;
    };

    const kick = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    progress = searched && extraHeight > 0
      ? Math.max(0, Math.min(1, scroller.scrollTop / span()))
      : 0;
    apply(desktopQuery.matches ? progress : (searched ? 1 : 0));

    const onScroll = () => {
      const target = snapTarget();
      if (target == null) return;
      if (scroller.scrollTop < target - 2) scroller.style.scrollSnapType = 'y mandatory';
      kick();
    };

    const onScrollEnd = () => {
      const target = snapTarget();
      if (target == null) return;
      if (scroller.scrollTop >= target - 2) scroller.style.scrollSnapType = 'none';
      kick();
    };

    const onResize = () => {
      extraHeight = measureExtra();
      kick();
    };

    scroller.addEventListener('scroll', onScroll, { passive: true });
    scroller.addEventListener('scrollend', onScrollEnd);
    window.addEventListener('resize', onResize);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer?.disconnect();
      scroller.removeEventListener('scroll', onScroll);
      scroller.removeEventListener('scrollend', onScrollEnd);
      window.removeEventListener('resize', onResize);
    };
  }, [searched]);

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

  const runSearch = async (overrides = {}, page = 1) => {
    const next = {
      origin,
      destination,
      date,
      mode,
      minPrice,
      maxPrice,
      sort,
      ...overrides,
    };
    setSearched(true);
    setTripLoading(true);
    setTripError('');
    try {
      const data = await tripService.getTrips({
        origin: next.origin.trim(),
        destination: next.destination.trim(),
        date: next.date,
        mode: next.mode,
        min_price: next.minPrice,
        max_price: next.maxPrice,
        sort: next.sort,
        page,
        limit: PAGE_SIZE,
      });
      setTrips(Array.isArray(data?.items) ? data.items : []);
      setTripTotal(Number(data?.total) || 0);
      setTripPage(Number(data?.page) || page);
      setTripLimit(Number(data?.limit) || PAGE_SIZE);
    } catch (err) {
      setTrips([]);
      setTripTotal(0);
      setTripError(err.message || 'Failed to load trips.');
    } finally {
      setTripLoading(false);
    }
  };

  const scrollToResults = () => {
    const scroller = pageRef.current;
    const slot = searchSlotRef.current;
    if (!scroller || !slot) return;
    const target = slot.offsetTop - scroller.offsetTop - 24;
    if (target <= 0 || scroller.scrollTop >= target - 2) return;
    scroller.scrollTo({ top: target, behavior: 'smooth' });
  };

  const handleSearch = (event) => {
    event.preventDefault();
    runSearch({}, 1);
    scrollToResults();
  };

  const handleReset = () => {
    setOrigin('');
    setDestination('');
    setDate('');
    setMode('');
    setMinPrice('');
    setMaxPrice('');
    setSort('');
    setSearched(false);
    setTrips([]);
    setTripTotal(0);
    setTripPage(1);
    setTripError('');
    setTripLoading(false);
  };

  const searchRoute = (route) => {
    const nextOrigin = route.origin || '';
    const nextDestination = route.destination || '';
    const nextMode = route.mode || '';
    setOrigin(nextOrigin);
    setDestination(nextDestination);
    setMode(nextMode);
    runSearch({ origin: nextOrigin, destination: nextDestination, mode: nextMode }, 1);
    scrollToResults();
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
              padding: '12px 12px 12px 20px',
              backgroundColor: 'background.paper',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.08)',
            })}
          >
            <Box
              className="home-search-grid"
              sx={(theme) => ({
                display: 'grid',
                alignItems: 'end',
                columnGap: 2,
                rowGap: 3,
                [theme.breakpoints.up('md')]: {
                  rowGap: 'calc(var(--search-expand, 0) * 24px)',
                  gridTemplateRows: 'auto calc(var(--search-expand, 0) * var(--search-extra, 0px))',
                },
                gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr) auto minmax(0, 0.8fr) auto minmax(0, 0.7fr) auto',
                [theme.breakpoints.down('md')]: {
                  gridTemplateColumns: '1fr',
                },
              })}
            >
              <Box>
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
                  height: 48,
                  minWidth: 120,
                  px: 4,
                  alignSelf: 'center',
                  borderRadius: '8px',
                  [theme.breakpoints.down('md')]: { width: '100%' },
                })}
              >
                Search
              </Button>
              {searched && (
                <>
                  <Box className="home-search-extra" sx={{ gridColumn: '1', gridRow: '2' }}>
                    <Typography component="label" htmlFor="home-min-price" variant="subtitle2" sx={{ display: 'block', mb: 0.5, color: 'text.secondary' }}>
                      Min price
                    </Typography>
                    <TextField
                      id="home-min-price"
                      type="number"
                      value={minPrice}
                      onChange={(event) => setMinPrice(event.target.value)}
                      placeholder="0"
                      variant="outlined"
                      size="medium"
                      fullWidth
                      hiddenLabel
                      slotProps={{ htmlInput: { min: 0, step: 1 } }}
                    />
                  </Box>
                  <SearchDivider className="home-search-extra" sx={{ gridColumn: '2', gridRow: '2' }} />
                  <Box className="home-search-extra" sx={{ gridColumn: '3', gridRow: '2' }}>
                    <Typography component="label" htmlFor="home-max-price" variant="subtitle2" sx={{ display: 'block', mb: 0.5, color: 'text.secondary' }}>
                      Max price
                    </Typography>
                    <TextField
                      id="home-max-price"
                      type="number"
                      value={maxPrice}
                      onChange={(event) => setMaxPrice(event.target.value)}
                      placeholder="Any"
                      variant="outlined"
                      size="medium"
                      fullWidth
                      hiddenLabel
                      slotProps={{ htmlInput: { min: 0, step: 1 } }}
                    />
                  </Box>
                  <SearchDivider className="home-search-extra" sx={{ gridColumn: '4', gridRow: '2' }} />
                  <Box className="home-search-extra" sx={{ gridColumn: '5', gridRow: '2' }}>
                    <Typography component="label" htmlFor="home-sort" variant="subtitle2" sx={{ display: 'block', mb: 0.5, color: 'text.secondary' }}>
                      Sort
                    </Typography>
                    <TextField
                      id="home-sort"
                      select
                      value={sort}
                      onChange={(event) => setSort(event.target.value)}
                      variant="outlined"
                      size="medium"
                      fullWidth
                      hiddenLabel
                      slotProps={{ select: { displayEmpty: true } }}
                    />
                  </Box>
                  <SearchDivider className="home-search-extra" sx={{ gridColumn: '6', gridRow: '2' }} />
                  <Button
                    className="home-search-extra home-search-reset"
                    type="button"
                    variant="outlined"
                    color="error"
                    aria-label="Reset"
                    onClick={handleReset}
                    sx={{
                      gridColumn: '7',
                      gridRow: '2',
                      alignSelf: 'end',
                      minWidth: 40,
                      width: 40,
                      height: 40,
                      p: 0,
                      borderRadius: '8px',
                    }}
                  >
                    <RestartAltIcon />
                  </Button>
                </>
              )}
            </Box>
          </Paper>
          </div>

          <div className={profile?.role === 'passenger' ? 'home-below' : 'home-below home-below--solo'}>
          <div className="home-main">
          {searched && (
            <div className="home-results">
              {tripError && <ErrorMessage message={tripError} onRetry={() => runSearch({}, tripPage)} />}
              <LoadingBlock active={tripLoading} />
              {!tripLoading && !tripError && trips.length === 0 && (
                <EmptyState message="No trips found for your search." />
              )}
              {!tripLoading && trips.length > 0 && (
                <>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {trips.map((trip) => (
                      <TripCard key={trip.id} trip={trip} />
                    ))}
                  </div>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 2.5, flexWrap: 'wrap' }}>
                    <Typography variant="body2" color="text.secondary">
                      {`Showing ${(tripPage - 1) * tripLimit + 1}–${Math.min(tripTotal, tripPage * tripLimit)} of ${tripTotal}`}
                    </Typography>
                    <MuiPagination
                      count={Math.max(1, Math.ceil(tripTotal / Math.max(1, tripLimit)))}
                      page={tripPage}
                      color="primary"
                      shape="rounded"
                      onChange={(_, nextPage) => {
                        if (nextPage !== tripPage) runSearch({}, nextPage);
                      }}
                    />
                  </Box>
                </>
              )}
            </div>
          )}
          <h2 style={{ fontSize: '1.25rem', marginBottom: '0.75rem' }}>Popular routes</h2>
          {error && <ErrorMessage message={error} onRetry={loadRoutes} />}
          <LoadingBlock active={loading} />
          {!loading && !error && routes.length === 0 && (
            <EmptyState message="No popular routes yet." />
          )}
          {!loading && routes.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {routes.map((route) => (
                <button
                  key={route.id}
                  type="button"
                  onClick={() => searchRoute(route)}
                  style={{
                    display: 'block',
                    width: '100%',
                    textAlign: 'left',
                    textDecoration: 'none',
                    color: 'inherit',
                    background: 'var(--color-bg)',
                    border: '1px solid var(--color-border)',
                    borderRadius: '4px',
                    padding: '0.75rem 1rem',
                    cursor: 'pointer',
                    font: 'inherit',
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
                </button>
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
          {profile?.role === 'passenger' && (
            <aside className="home-trips-rail">
              <PassengerDashboard />
            </aside>
          )}
          </div>
        </div>
      </main>
    </>
  );
}

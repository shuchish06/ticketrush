import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import dayjs from 'dayjs';
import DirectionsBusIcon from '@mui/icons-material/DirectionsBus';
import TrainIcon from '@mui/icons-material/Train';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import SearchIcon from '@mui/icons-material/Search';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import Chip from '@mui/material/Chip';
import Container from '@mui/material/Container';
import Divider from '@mui/material/Divider';
import Link from '@mui/material/Link';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import Navbar from '../components/layout/Navbar';
import TypingHeadline from '../components/home/TypingHeadline';
import {
  amountsForProgress,
  applyHeroAmounts,
  installHeroVehicles,
} from '../components/home/heroVehicles';
import LocationInput from '../components/common/LocationInput';
import ErrorMessage from '../components/common/ErrorMessage';
import EmptyState from '../components/common/EmptyState';
import LoadingBlock from '../components/common/LoadingBlock';
import { PAGE_SIZE } from '../components/common/Pagination';
import ResultsList from '../components/home/ResultsList';
import PassengerDashboard from '../components/home/PassengerDashboard';
import { routeService } from '../services/routeService';
import { tripService } from '../services/tripService';
import { healthService } from '../services/healthService';
import { useAuth } from '../hooks/useAuth';
import {
  homePageCache,
  persistHomePage,
  restoreHomeScroll,
  shouldRestoreHomeScroll,
  snapHomeSearchTarget,
  updateHomeScroll,
} from '../utils/homePageCache';
import '../styles/home.css';

const selectFieldSx = {
  '& .MuiSelect-select': {
    paddingRight: '38px !important',
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: 'center',
  },
  '& .MuiSelect-icon': {
    right: '10px !important',
    position: 'absolute',
    pointerEvents: 'none',
  },
};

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
  const [origin, setOrigin] = useState(homePageCache.origin);
  const [destination, setDestination] = useState(homePageCache.destination);
  const [date, setDate] = useState(homePageCache.date);
  const [mode, setMode] = useState(homePageCache.mode);
  const [minPrice, setMinPrice] = useState(homePageCache.minPrice);
  const [maxPrice, setMaxPrice] = useState(homePageCache.maxPrice);
  const [sort, setSort] = useState(homePageCache.sort);
  const [searched, setSearched] = useState(homePageCache.searched);
  const [trips, setTrips] = useState(homePageCache.trips);
  const [tripTotal, setTripTotal] = useState(homePageCache.tripTotal);
  const [tripPage, setTripPage] = useState(homePageCache.tripPage);
  const [tripLimit, setTripLimit] = useState(homePageCache.tripLimit);
  const [tripLoading, setTripLoading] = useState(false);
  const [tripError, setTripError] = useState(homePageCache.tripError);
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [backendStatus, setBackendStatus] = useState('checking');
  const { profile } = useAuth();
  const pageRef = useRef(null);
  const searchSlotRef = useRef(null);
  const heroScrollRef = useRef(null);
  const pendingScrollRestore = useRef(shouldRestoreHomeScroll() ? homePageCache.scrollTop : 0);
  const viewRef = useRef(homePageCache);

  viewRef.current = {
    origin,
    destination,
    date,
    mode,
    minPrice,
    maxPrice,
    sort,
    searched,
    trips,
    tripTotal,
    tripPage,
    tripLimit,
    tripError,
  };

  useEffect(() => () => {
    persistHomePage(viewRef.current, pageRef.current?.scrollTop);
  }, []);

  useLayoutEffect(() => {
    const scroller = pageRef.current;
    const slot = searchSlotRef.current;
    if (!scroller || !slot) return undefined;

    const snapTarget = () => snapHomeSearchTarget(scroller, slot);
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
    let lastTime = performance.now();
    let frame = 0;
    let lastTop = scroller.scrollTop;
    let restoring = false;

    if (pendingScrollRestore.current > 2) {
      const saved = pendingScrollRestore.current;
      pendingScrollRestore.current = 0;
      restoring = true;
      restoreHomeScroll(scroller, slot, saved);
      requestAnimationFrame(() => {
        restoring = false;
      });
    }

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
      if (restoring) return;
      updateHomeScroll(scroller.scrollTop);
      const target = snapTarget();
      if (target == null) return;
      if (scroller.scrollTop < target - 2) scroller.style.scrollSnapType = 'y mandatory';
      kick();
    };

    const onScrollEnd = () => {
      if (restoring) return;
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

  const loadRoutes = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await routeService.getPopular();
      setRoutes(Array.isArray(data) ? data : []);
    } catch (err) {
      setRoutes([]);
      setError(err.message || 'Could not load routes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRoutes();
    healthService
      .check()
      .then(() => setBackendStatus('online'))
      .catch(() => setBackendStatus('unreachable'));
  }, [loadRoutes]);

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
    const target = snapHomeSearchTarget(scroller, slot);
    if (target <= 0 || scroller.scrollTop >= target - 2) return;
    scroller.style.scrollSnapType = 'none';
    scroller.scrollTo({ top: target, behavior: 'smooth' });
    const mark = () => updateHomeScroll(scroller.scrollTop);
    scroller.addEventListener('scrollend', mark, { once: true });
    window.setTimeout(mark, 450);
  };

  const handleSearch = (event) => {
    event.preventDefault();
    runSearch({}, 1);
    scrollToResults();
  };

  const handleClearFilters = () => {
    setMinPrice('');
    setMaxPrice('');
    setSort('');
    runSearch({ minPrice: '', maxPrice: '', sort: '' }, 1);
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
    homePageCache.scrollTop = 0;
    pendingScrollRestore.current = 0;
    if (pageRef.current) {
      pageRef.current.style.scrollSnapType = 'y mandatory';
      pageRef.current.scrollTop = 0;
    }
  };

  // The headline cycles its own mode independently of vehicle position.
  // Sequence: all → bus → all → train → all → …  every HEADLINE_MS milliseconds.
  const HEADLINE_CYCLE = ['all', 'bus', 'all', 'train'];
  const HEADLINE_MS = 4500;
  const [headlineMode, setHeadlineMode] = useState('all');

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let idx = 0;
    const id = setInterval(() => {
      idx = (idx + 1) % HEADLINE_CYCLE.length;
      setHeadlineMode(HEADLINE_CYCLE[idx]);
    }, HEADLINE_MS);
    return () => clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => installHeroVehicles(), []);

  // ---------------------------------------------------------------------------
  // Autonomous Sweep — continuous shaped-sine phase clock.
  // One `phase` counter advances forever at a constant rate.
  // A power-shaped sine maps phase → progress, making vehicles linger at the
  // bus/train extremes and swing briskly through the middle.
  // No segments, no pauses, no discrete resets — fully continuous.
  // ---------------------------------------------------------------------------
  useLayoutEffect(() => {
    const scroller = heroScrollRef.current;
    const hero = scroller?.closest('.home-hero');
    if (!scroller || !hero) return undefined;

    // Respect reduced-motion: freeze at "all" position and return early.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const applyStatic = (p) => {
        applyHeroAmounts(hero, amountsForProgress(p));
        hero.style.setProperty('--hero-shift', p.toFixed(4));
        const max = scroller.scrollWidth - scroller.clientWidth;
        if (max > 0) scroller.scrollLeft = p * max;
      };
      applyStatic(0.5);
      return undefined;
    }

    // ── Constants ──────────────────────────────────────────────────────────
    // Total duration for one full back-and-forth cycle (bus → train → bus).
    const CYCLE_MS = 12000;
    // Power exponent that controls dwell at extremes.
    // < 1 flattens the sine near ±1, making the vehicles linger longer at
    // bus/train peaks and travel briskly through the middle.
    const DWELL_POWER = 0.55;
    // Delay before the loop starts on mount so the page feels settled first.
    const STARTUP_DELAY_MS = 900;

    // ── State ──────────────────────────────────────────────────────────────
    let phase = 0.25;   // start at 0.25 → sin(0.25·2π)=1 → progress=1→bus
    let lastTime = null;
    let frame = 0;
    let started = false;
    let startAt = performance.now() + STARTUP_DELAY_MS;

    // ── Core math ──────────────────────────────────────────────────────────
    // Maps a [0,1) phase to a [0,1] progress value using a shaped sine.
    // sin(phase · 2π) cycles −1 → +1 → −1. We bias toward the extremes with
    // a power curve, then rescale to [0,1].
    const phaseToProgress = (ph) => {
      const raw = Math.sin(ph * 2 * Math.PI);           // −1 … +1
      const shaped = Math.sign(raw) * Math.abs(raw) ** DWELL_POWER; // squish toward ±1
      return (shaped + 1) / 2;                             // → 0 … 1
    };

    // ── Write to DOM ───────────────────────────────────────────────────────
    const applyProgress = (p) => {
      applyHeroAmounts(hero, amountsForProgress(p));
      hero.style.setProperty('--hero-shift', p.toFixed(4));
      const max = scroller.scrollWidth - scroller.clientWidth;
      if (max > 0) scroller.scrollLeft = p * max;
    };

    // ── rAF tick ───────────────────────────────────────────────────────────
    const tick = (now) => {
      frame = requestAnimationFrame(tick);

      // Honour the startup delay so the hero looks settled on load.
      if (now < startAt) {
        applyProgress(phaseToProgress(phase));
        return;
      }

      if (!started) {
        started = true;
        lastTime = now;
      }

      const dt = Math.min(now - lastTime, 50); // clamp for tab-hidden catch-up
      lastTime = now;

      phase = (phase + dt / CYCLE_MS) % 1;
      applyProgress(phaseToProgress(phase));
    };

    // Apply initial position immediately (no flash).
    applyProgress(phaseToProgress(phase));
    frame = requestAnimationFrame(tick);

    const onResize = () => applyProgress(phaseToProgress(phase));
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', onResize);
    };
  }, []);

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

  return (
    <>
      <main ref={pageRef} className="home-page" style={{ flex: 1 }}>
        <section className="home-hero">
          <img
            className="home-hero__bg"
            src="/hero/background.png"
            alt=""
          />
          <img
            className="home-hero__vehicle home-hero__bus"
            src="/hero/bus.png"
            alt=""
          />
          <img
            className="home-hero__vehicle home-hero__train"
            src="/hero/train.png"
            alt=""
          />
          <div
            ref={heroScrollRef}
            className="home-hero__scroller"
            tabIndex={0}
            aria-label="Slide between bus and train"
          >
            <div className="home-hero__track">
              <div className="home-hero__stop" />
              <div className="home-hero__stop" />
              <div className="home-hero__stop" />
            </div>
          </div>
          <div className="home-hero__foreground">
            <Navbar variant="hero" />
            <TypingHeadline mode={headlineMode} />
          </div>
        </section>

        <div className="home-sheet">
          <Container maxWidth="lg">
            <div ref={searchSlotRef} className="home-search-slot">
              <Paper
                className="home-search"
                component="form"
                elevation={0}
                onSubmit={handleSearch}
                sx={(theme) => ({
                  width: '100%',
                  borderRadius: `1rem`,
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
                      sx={selectFieldSx}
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

        <Box
          className="home-below"
          sx={(theme) => ({
            display: 'grid',
            alignItems: 'start',
            columnGap: 4,
            rowGap: 4,
            mt: 5,
            gridTemplateColumns: profile?.role === 'passenger' ? 'minmax(0, 1fr) 360px' : 'minmax(0, 1fr)',
            [theme.breakpoints.down('md')]: { gridTemplateColumns: 'minmax(0, 1fr)' },
          })}
        >
          <div className="home-main">
            {searched && (
              <ResultsList
                trips={trips}
                loading={tripLoading}
                error={tripError}
                total={tripTotal}
                page={tripPage}
                limit={tripLimit}
                mode={mode}
                onPageChange={(nextPage) => runSearch({}, nextPage)}
                onRetry={() => runSearch({}, tripPage)}
                onClearFilters={handleClearFilters}
              />
            )}
            <Typography variant="h5" component="h2" fontWeight={700} color="text.primary" sx={{ mb: 2 }}>
              Popular routes
            </Typography>
            {error && <ErrorMessage message={error} onRetry={loadRoutes} />}
            <LoadingBlock active={loading} />
            {!loading && !error && routes.length === 0 && (
              <EmptyState message="No popular routes yet." />
            )}
            {!loading && routes.length > 0 && (
            <Box
              sx={(theme) => ({
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 2,
                [theme.breakpoints.down('sm')]: { gridTemplateColumns: 'minmax(0, 1fr)' },
              })}
            >
              {routes.map((route) => {
                const count = Number(route.booking_count) || 0;
                const tripCount = Number(route.trip_count) || 0;
                const mode = route.mode === 'train' ? 'Train' : 'Bus';
                const isNewRoute = count === 0 && tripCount === 0;

                let subtitle = `${route.distance_km} km`;
                if (count > 0) {
                  subtitle += ` · ${count} ${count === 1 ? 'booking' : 'bookings'}`;
                } else if (tripCount > 0) {
                  subtitle += ` · ${tripCount} ${tripCount === 1 ? 'trip' : 'trips'} scheduled`;
                } else {
                  subtitle += ' · Trips coming soon';
                }

                return (
                  <Card
                    key={route.id}
                    variant="outlined"
                    sx={(theme) => ({
                      borderColor: 'divider',
                      borderRadius: `${theme.shape.borderRadius * 3}px`,
                      transition: 'border-color 150ms, box-shadow 150ms',
                      '&:hover': { borderColor: 'primary.main', boxShadow: 2 },
                    })}
                  >
                    <CardActionArea onClick={() => searchRoute(route)} sx={{ p: 2.5, height: '100%' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                        <Typography variant="subtitle1" fontWeight={700} color="text.primary">
                          {route.origin} → {route.destination}
                        </Typography>
                        <ChevronRightIcon fontSize="small" color="action" />
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1.5, flexWrap: 'wrap' }}>
                        <Chip
                          size="small"
                          variant="outlined"
                          label={mode}
                          icon={mode === 'Train' ? <TrainIcon /> : <DirectionsBusIcon />}
                        />
                        {isNewRoute && (
                          <Chip
                            size="small"
                            label="New"
                            sx={{
                              backgroundColor: '#E6F4EA',
                              color: '#137333',
                              fontWeight: 600,
                              height: 24,
                              fontSize: '0.75rem',
                              border: '1px solid #CEEAD6',
                            }}
                          />
                        )}
                        <Typography variant="body2" color="text.secondary">
                          {subtitle}
                        </Typography>
                      </Box>
                    </CardActionArea>
                  </Card>
                );
              })}
            </Box>
          )}
          </div>
          {profile?.role === 'passenger' && (
            <aside className="home-trips-rail">
              <Typography variant="h5" component="h2" fontWeight={700} sx={{ mb: 2 }}>
                <Link
                  component={RouterLink}
                  to="/bookings"
                  underline="hover"
                  color="text.primary"
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 0.5,
                    '&:hover': { color: 'primary.main' },
                  }}
                >
                  Your trips
                  <ChevronRightIcon fontSize="small" />
                </Link>
              </Typography>
              <PassengerDashboard />
            </aside>
          )}
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 6, mb: 4 }}>
              <Box
                sx={{
                  width: (theme) => theme.spacing(1),
                  height: (theme) => theme.spacing(1),
                  borderRadius: '50%',
                  bgcolor: backendStatus === 'unreachable' ? 'error.main' : backendStatus === 'online' ? 'success.main' : 'action.disabled',
                }}
              />
              <Typography variant="caption" color="text.secondary">
                {backendStatus === 'unreachable'
                  ? 'Service unavailable'
                  : backendStatus === 'checking'
                    ? 'Checking status…'
                    : 'All systems operational'}
              </Typography>
            </Box>
          </Container>
        </div>
      </main>
    </>
  );
}

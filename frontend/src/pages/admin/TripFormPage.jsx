import React, { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';

import AdminLayout from '../../components/admin/AdminLayout';
import ErrorMessage from '../../components/common/ErrorMessage';
import { adminService } from '../../services/adminService';
import { useToast } from '../../context/ToastContext';
import { formatRupee, modeLabel } from '../../utils/bookingUi';
import { surfaceBorderRadius } from '../../theme/surfaceRadius';

function combineDateAndTime(dateValue, timeValue) {
  if (!dateValue?.isValid?.() || !timeValue?.isValid?.()) return null;
  return dateValue
    .hour(timeValue.hour())
    .minute(timeValue.minute())
    .second(0)
    .millisecond(0);
}

const pickerFieldSx = {
  width: '100%',
  '& .MuiOutlinedInput-root': {
    borderRadius: '8px',
    backgroundColor: '#ffffff',
  },
};

const PATTERNS = ['1+1', '2+1', '2+2', '2+3', 'sequence'];
const SEATS_PER_ROW = {
  '1+1': 2,
  '2+1': 3,
  '2+2': 4,
  '2+3': 5,
};

const BUS_CLASSES = ['Seater', 'Sleeper', 'Semi-Sleeper', 'AC Seater', 'AC Sleeper'];
const TRAIN_CLASSES = ['SL', '3A', '2A', '1A', '2S', 'CC'];

const emptyCoach = () => ({ coach: '', seats: '', vehicle_class: '' });

// Select styling ensuring the arrow never exceeds the input boundary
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
  '& .MuiOutlinedInput-root': {
    borderRadius: '8px',
    backgroundColor: '#ffffff',
  },
};

const inputFieldSx = {
  '& .MuiOutlinedInput-root': {
    borderRadius: '8px',
    backgroundColor: '#ffffff',
  },
};

const cardPaperSx = {
  borderRadius: surfaceBorderRadius,
  p: { xs: 2.5, sm: 3 },
  backgroundColor: '#ffffff',
  border: '1px solid #E0ECE7',
  boxShadow: '0 2px 8px rgba(22, 59, 50, 0.04)',
};

export default function TripFormPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Form State
  const [routeId, setRouteId] = useState('');
  const [mode, setMode] = useState('bus');
  const [vehicleClass, setVehicleClass] = useState('Seater');
  const [departureDate, setDepartureDate] = useState(null);
  const [departureClock, setDepartureClock] = useState(null);
  const [arrivalDate, setArrivalDate] = useState(null);
  const [arrivalClock, setArrivalClock] = useState(null);
  const [price, setPrice] = useState('');
  const [totalSeats, setTotalSeats] = useState('40');

  // Layout State
  const [layoutKind, setLayoutKind] = useState('pattern');
  const [pattern, setPattern] = useState('2+2');
  const [rows, setRows] = useState('10');
  const [coaches, setCoaches] = useState([emptyCoach()]);

  useEffect(() => {
    adminService
      .listRoutes({ page: 1, limit: 100 })
      .then((page) => {
        const activeRoutes = (page.items || []).filter((r) => r.is_active);
        setRoutes(activeRoutes);
      })
      .catch((err) => setError(err.message || 'Could not load routes.'))
      .finally(() => setLoading(false));
  }, []);

  // When a route is chosen, automatically set mode and suitable default class
  const handleRouteChange = (nextRouteId) => {
    setRouteId(nextRouteId);
    const selected = routes.find((r) => r.id === nextRouteId);
    if (selected?.mode) {
      setMode(selected.mode);
      if (selected.mode === 'train' && (vehicleClass === 'Seater' || !TRAIN_CLASSES.includes(vehicleClass))) {
        setVehicleClass('SL');
      } else if (selected.mode === 'bus' && (vehicleClass === 'SL' || !BUS_CLASSES.includes(vehicleClass))) {
        setVehicleClass('Seater');
      }
    }
  };

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    if (nextMode === 'train' && !TRAIN_CLASSES.includes(vehicleClass)) {
      setVehicleClass('SL');
    } else if (nextMode === 'bus' && !BUS_CLASSES.includes(vehicleClass)) {
      setVehicleClass('Seater');
    }
  };

  const handlePatternChange = (nextPattern) => {
    setPattern(nextPattern);
    const perRow = SEATS_PER_ROW[nextPattern];
    if (perRow && rows) {
      setTotalSeats(String(Number(rows) * perRow));
    }
  };

  const handleRowsChange = (nextRows) => {
    setRows(nextRows);
    const perRow = SEATS_PER_ROW[pattern];
    if (perRow && nextRows && Number(nextRows) > 0) {
      setTotalSeats(String(Number(nextRows) * perRow));
    }
  };

  const addCoach = () => {
    setCoaches((prev) => [...prev, emptyCoach()]);
  };

  const removeCoach = (index) => {
    setCoaches((prev) => prev.filter((_, i) => i !== index));
  };

  const updateCoach = (index, field, value) => {
    setCoaches((prev) =>
      prev.map((c, i) => (i === index ? { ...c, [field]: value } : c))
    );
  };

  const departureAt = useMemo(
    () => combineDateAndTime(departureDate, departureClock),
    [departureDate, departureClock]
  );
  const arrivalAt = useMemo(
    () => combineDateAndTime(arrivalDate, arrivalClock),
    [arrivalDate, arrivalClock]
  );
  const now = dayjs();
  const departureIsToday = Boolean(departureDate?.isValid?.() && departureDate.isSame(now, 'day'));
  const arrivalSameDayAsDeparture = Boolean(
    departureAt && arrivalDate?.isValid?.() && arrivalDate.isSame(departureAt, 'day')
  );

  useEffect(() => {
    if (departureAt && arrivalAt && !arrivalAt.isAfter(departureAt)) {
      setArrivalClock(null);
    }
  }, [departureAt, arrivalAt]);

  // Submit Handler
  const submit = async (event) => {
    event.preventDefault();
    setFormError('');

    if (!routeId) {
      setFormError('Please select a route.');
      return;
    }

    if (!departureAt || !arrivalAt) {
      setFormError('Enter date and time for both departure and arrival.');
      return;
    }
    if (departureAt.isBefore(dayjs())) {
      setFormError('Departure cannot be before the present time.');
      return;
    }
    if (!arrivalAt.isAfter(departureAt)) {
      setFormError('Arrival must be after departure.');
      return;
    }

    const departureIso = departureAt.toISOString();
    const arrivalIso = arrivalAt.toISOString();

    const seatLayout =
      layoutKind === 'coaches'
        ? {
            coaches: coaches
              .filter((coach) => coach.coach.trim() && Number(coach.seats) > 0)
              .map((coach) => ({
                coach: coach.coach.trim(),
                seats: Number(coach.seats),
                ...(coach.vehicle_class.trim() ? { vehicle_class: coach.vehicle_class.trim() } : {}),
              })),
          }
        : {
            pattern,
            ...(rows ? { rows: Number(rows) } : {}),
          };

    if (layoutKind === 'pattern' && pattern !== 'sequence') {
      const perRow = SEATS_PER_ROW[pattern] || 4;
      const expected = Number(rows) * perRow;
      if (expected !== Number(totalSeats)) {
        setFormError(
          `Seat layout does not match total seats: ${rows} rows × ${perRow} seats per row = ${expected} seats, but total seats is ${totalSeats}.`
        );
        return;
      }
    }

    if (layoutKind === 'coaches') {
      const sumSeats = coaches.reduce((acc, c) => acc + (Number(c.seats) || 0), 0);
      if (sumSeats !== Number(totalSeats)) {
        setFormError(
          `Coach seats sum (${sumSeats}) does not match Total seats (${totalSeats}).`
        );
        return;
      }
    }

    setSaving(true);
    try {
      const created = await adminService.createTrip({
        route_id: routeId,
        mode,
        vehicle_class: vehicleClass.trim(),
        departure_time: departureIso,
        arrival_time: arrivalIso,
        price: Number(price),
        total_seats: Number(totalSeats),
        seat_layout: seatLayout,
      });
      toast.success({
        title: 'Trip created',
        message: 'New trip has been scheduled.',
      });
      navigate(`/admin/trips/${created.id}`, { state: { trip: created } });
    } catch (err) {
      setFormError(err.message || 'Could not create the trip.');
      toast.error({
        title: 'Creation failed',
        message: err.message || 'Could not create the trip.',
      });
    } finally {
      setSaving(false);
    }
  };

  const selectedRoute = routes.find((r) => r.id === routeId);
  const routeDisplay = selectedRoute ? `${selectedRoute.origin} → ${selectedRoute.destination}` : 'Not chosen';
  const vehicleDisplay = `${modeLabel(mode)} · ${vehicleClass || 'Seater'}`;
  const departsDisplay = departureAt ? departureAt.format('D MMM YYYY, h:mm a') : '—';
  const arrivesDisplay = arrivalAt ? arrivalAt.format('D MMM YYYY, h:mm a') : '—';
  const priceDisplay = price ? formatRupee(price) : '—';
  const seatsDisplay = totalSeats || '—';

  // Seat preview generator
  const renderSeatPreview = () => {
    if (layoutKind === 'coaches') {
      const validCoaches = coaches.filter((c) => c.coach.trim() && Number(c.seats) > 0);
      if (validCoaches.length === 0) {
        return (
          <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
            Add coach names and seats to preview layout.
          </Typography>
        );
      }
      return (
        <Stack spacing={1.5}>
          {validCoaches.map((c, idx) => (
            <Box
              key={idx}
              sx={{
                p: 1.5,
                borderRadius: '8px',
                border: '1px solid #D0E5DE',
                backgroundColor: '#FAFDFB',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Typography fontWeight={700} color="#143D31" sx={{ fontSize: '0.85rem' }}>
                Coach {c.coach}
              </Typography>
              <Typography variant="caption" color="#476C60" sx={{ fontSize: '0.8rem' }}>
                {c.seats} seats · {c.vehicle_class || vehicleClass}
              </Typography>
            </Box>
          ))}
        </Stack>
      );
    }

    // Pattern preview — labels match backend seat_layout.generate_seats (1A, 1B…).
    const previewRows = Math.min(Number(rows) || 6, 6);
    const patternLetters = {
      '1+1': ['A', 'B'],
      '2+1': ['A', 'B', 'C'],
      '2+2': ['A', 'B', 'C', 'D'],
      '2+3': ['A', 'B', 'C', 'D', 'E'],
    };
    const letters = patternLetters[pattern] || null;
    let leftCols = 2;
    let rightCols = 2;
    if (pattern === '1+1') {
      leftCols = 1;
      rightCols = 1;
    } else if (pattern === '2+1') {
      leftCols = 2;
      rightCols = 1;
    } else if (pattern === '2+3') {
      leftCols = 2;
      rightCols = 3;
    } else if (pattern === 'sequence') {
      leftCols = 2;
      rightCols = 2;
    }

    let currentSeatNumber = 1;
    const rowList = [];
    for (let r = 0; r < previewRows; r++) {
      const rowNumber = r + 1;
      const leftSeats = [];
      for (let lc = 0; lc < leftCols; lc++) {
        leftSeats.push(
          letters ? `${rowNumber}${letters[lc]}` : String(currentSeatNumber++)
        );
      }
      const rightSeats = [];
      for (let rc = 0; rc < rightCols; rc++) {
        rightSeats.push(
          letters
            ? `${rowNumber}${letters[leftCols + rc]}`
            : String(currentSeatNumber++)
        );
      }
      rowList.push({ rowIdx: r, leftSeats, rightSeats });
    }

    return (
      <Box
        sx={{
          border: '1.5px solid #D0E5DE',
          borderRadius: '16px',
          p: 2.5,
          backgroundColor: '#FAFDFB',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 1.2,
        }}
      >
        {rowList.map((row) => (
          <Box
            key={row.rowIdx}
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '100%',
              gap: 2.2,
            }}
          >
            {/* Left side seats */}
            <Stack direction="row" spacing={1}>
              {row.leftSeats.map((num) => (
                <Box
                  key={num}
                  sx={{
                    width: 34,
                    height: 34,
                    borderRadius: '8px',
                    backgroundColor: '#DCEDE6',
                    color: '#1A4D3E',
                    fontWeight: 700,
                    fontSize: '0.8rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 1px 3px rgba(26, 77, 62, 0.08)',
                  }}
                >
                  {num}
                </Box>
              ))}
            </Stack>

            {/* Aisle gap */}
            <Box sx={{ width: 10 }} />

            {/* Right side seats */}
            <Stack direction="row" spacing={1}>
              {row.rightSeats.map((num) => (
                <Box
                  key={num}
                  sx={{
                    width: 34,
                    height: 34,
                    borderRadius: '8px',
                    backgroundColor: '#DCEDE6',
                    color: '#1A4D3E',
                    fontWeight: 700,
                    fontSize: '0.8rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 1px 3px rgba(26, 77, 62, 0.08)',
                  }}
                >
                  {num}
                </Box>
              ))}
            </Stack>
          </Box>
        ))}
      </Box>
    );
  };

  const availableClasses = mode === 'train' ? TRAIN_CLASSES : BUS_CLASSES;

  return (
    <AdminLayout>
      {/* HEADER SECTION */}
      <Box sx={{ mb: 3 }}>
        <Button
          component={RouterLink}
          to="/admin/trips"
          startIcon={<ArrowBackIcon fontSize="small" />}
          sx={{
            color: '#476C60',
            fontWeight: 600,
            fontSize: '0.88rem',
            textTransform: 'none',
            p: 0,
            mb: 1,
            '&:hover': { backgroundColor: 'transparent', color: '#163B32' },
          }}
        >
          Back to trips
        </Button>
        <Typography variant="h4" component="h1" fontWeight={700} color="#143D31" sx={{ mb: 0.5 }}>
          New trip
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Pick a route, set the schedule and price, then choose how seats are laid out.
        </Typography>
      </Box>

      {error && <ErrorMessage message={error} />}

      {loading && (
        <Skeleton variant="rounded" height={450} sx={{ borderRadius: surfaceBorderRadius }} />
      )}

      {!loading && (
        <Box
          component="form"
          onSubmit={submit}
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', lg: '1fr 340px' },
            gap: 3,
            alignItems: 'start',
          }}
        >
          {/* LEFT COLUMN: 4 NUMBERED CARDS */}
          <Stack spacing={3}>
            {formError && <ErrorMessage message={formError} />}

            {/* CARD 1: ROUTE AND VEHICLE */}
            <Paper variant="outlined" sx={cardPaperSx}>
              <Typography variant="h6" fontWeight={700} color="#143D31" sx={{ mb: 2 }}>
                1. Route and vehicle
              </Typography>
              <Stack spacing={2.5}>
                {/* Route Select */}
                <Box>
                  <Typography variant="body2" fontWeight={600} color="#143D31" sx={{ mb: 0.8 }}>
                    Route *
                  </Typography>
                  <TextField
                    select
                    fullWidth
                    size="small"
                    value={routeId}
                    onChange={(e) => handleRouteChange(e.target.value)}
                    sx={selectFieldSx}
                    SelectProps={{
                      displayEmpty: true,
                      renderValue: (val) => {
                        if (!val) return <span style={{ color: '#888' }}>Choose a route</span>;
                        const r = routes.find((item) => item.id === val);
                        return r ? `${r.origin} → ${r.destination} (${r.mode})` : 'Choose a route';
                      },
                    }}
                  >
                    <MenuItem value="" disabled>
                      <em>Choose a route</em>
                    </MenuItem>
                    {routes.map((route) => (
                      <MenuItem key={route.id} value={route.id}>
                        {route.origin} → {route.destination} ({route.mode})
                      </MenuItem>
                    ))}
                  </TextField>
                </Box>

                {/* Mode & Vehicle Class Sub-row */}
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                    gap: 2,
                  }}
                >
                  {/* Mode Dropdown */}
                  <Box>
                    <Typography variant="body2" fontWeight={600} color="#143D31" sx={{ mb: 0.8 }}>
                      Mode *
                    </Typography>
                    <TextField
                      select
                      fullWidth
                      size="small"
                      value={mode}
                      onChange={(e) => handleModeChange(e.target.value)}
                      sx={selectFieldSx}
                    >
                      <MenuItem value="bus">Bus</MenuItem>
                      <MenuItem value="train">Train</MenuItem>
                    </TextField>
                  </Box>

                  {/* Vehicle Class Dropdown */}
                  <Box>
                    <Typography variant="body2" fontWeight={600} color="#143D31" sx={{ mb: 0.8 }}>
                      Vehicle class *
                    </Typography>
                    <TextField
                      select
                      fullWidth
                      size="small"
                      value={vehicleClass}
                      onChange={(e) => setVehicleClass(e.target.value)}
                      sx={selectFieldSx}
                    >
                      {availableClasses.map((cls) => (
                        <MenuItem key={cls} value={cls}>
                          {cls}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Box>
                </Box>
              </Stack>
            </Paper>

            {/* CARD 2: SCHEDULE */}
            <Paper variant="outlined" sx={cardPaperSx}>
              <Typography variant="h6" fontWeight={700} color="#143D31" sx={{ mb: 2 }}>
                2. Schedule
              </Typography>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                  gap: 2,
                }}
              >
                <Box>
                  <Typography variant="body2" fontWeight={600} color="#143D31" sx={{ mb: 0.8 }}>
                    Departure date *
                  </Typography>
                  <DatePicker
                    value={departureDate}
                    onChange={(next) => {
                      setDepartureDate(next);
                      if (next?.isValid?.() && arrivalDate?.isValid?.() && arrivalDate.isBefore(next, 'day')) {
                        setArrivalDate(next);
                      }
                    }}
                    minDate={now.startOf('day')}
                    slotProps={{
                      textField: {
                        size: 'small',
                        fullWidth: true,
                        sx: pickerFieldSx,
                      },
                    }}
                  />
                </Box>

                <Box>
                  <Typography variant="body2" fontWeight={600} color="#143D31" sx={{ mb: 0.8 }}>
                    Departure time *
                  </Typography>
                  <TimePicker
                    value={departureClock}
                    onChange={setDepartureClock}
                    minTime={departureIsToday ? now : undefined}
                    ampm
                    slotProps={{
                      textField: {
                        size: 'small',
                        fullWidth: true,
                        sx: pickerFieldSx,
                        helperText: 'Cannot be before now',
                      },
                    }}
                  />
                </Box>

                <Box>
                  <Typography variant="body2" fontWeight={600} color="#143D31" sx={{ mb: 0.8 }}>
                    Arrival date *
                  </Typography>
                  <DatePicker
                    value={arrivalDate}
                    onChange={setArrivalDate}
                    minDate={(departureDate?.isValid?.() ? departureDate : now).startOf('day')}
                    slotProps={{
                      textField: {
                        size: 'small',
                        fullWidth: true,
                        sx: pickerFieldSx,
                      },
                    }}
                  />
                </Box>

                <Box>
                  <Typography variant="body2" fontWeight={600} color="#143D31" sx={{ mb: 0.8 }}>
                    Arrival time *
                  </Typography>
                  <TimePicker
                    value={arrivalClock}
                    onChange={setArrivalClock}
                    minTime={
                      arrivalSameDayAsDeparture
                        ? departureAt.add(1, 'minute')
                        : undefined
                    }
                    ampm
                    slotProps={{
                      textField: {
                        size: 'small',
                        fullWidth: true,
                        sx: pickerFieldSx,
                        helperText: 'Must be after departure',
                      },
                    }}
                  />
                </Box>
              </Box>
            </Paper>

            {/* CARD 3: PRICE AND CAPACITY */}
            <Paper variant="outlined" sx={cardPaperSx}>
              <Typography variant="h6" fontWeight={700} color="#143D31" sx={{ mb: 2 }}>
                3. Price and capacity
              </Typography>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                  gap: 2,
                }}
              >
                {/* Price */}
                <Box>
                  <Typography variant="body2" fontWeight={600} color="#143D31" sx={{ mb: 0.8 }}>
                    Price per seat (₹) *
                  </Typography>
                  <TextField
                    type="number"
                    fullWidth
                    size="small"
                    placeholder="e.g. 299"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    inputProps={{ min: 1, step: '0.01' }}
                    sx={inputFieldSx}
                  />
                </Box>

                {/* Total Seats */}
                <Box>
                  <Typography variant="body2" fontWeight={600} color="#143D31" sx={{ mb: 0.8 }}>
                    Total seats *
                  </Typography>
                  <TextField
                    type="number"
                    fullWidth
                    size="small"
                    placeholder="e.g. 40"
                    value={totalSeats}
                    onChange={(e) => setTotalSeats(e.target.value)}
                    inputProps={{ min: 1, max: 2000 }}
                    sx={inputFieldSx}
                  />
                </Box>
              </Box>
            </Paper>

            {/* CARD 4: SEAT LAYOUT */}
            <Paper variant="outlined" sx={cardPaperSx}>
              <Typography variant="h6" fontWeight={700} color="#143D31" sx={{ mb: 2 }}>
                4. Seat layout
              </Typography>

              {/* Segmented Toggle: Pattern vs Coaches */}
              <Box sx={{ mb: 2.5 }}>
                <Stack direction="row" spacing={0} sx={{ border: '1px solid #2B7A68', borderRadius: '8px', overflow: 'hidden', width: 'fit-content' }}>
                  <Button
                    type="button"
                    size="small"
                    onClick={() => setLayoutKind('pattern')}
                    sx={{
                      backgroundColor: layoutKind === 'pattern' ? '#2B7A68' : '#ffffff',
                      color: layoutKind === 'pattern' ? '#ffffff' : '#2B7A68',
                      fontWeight: 600,
                      px: 2.5,
                      py: 0.7,
                      textTransform: 'none',
                      borderRadius: 0,
                      '&:hover': {
                        backgroundColor: layoutKind === 'pattern' ? '#216354' : '#EDF6F3',
                      },
                    }}
                  >
                    Pattern
                  </Button>
                  <Button
                    type="button"
                    size="small"
                    onClick={() => setLayoutKind('coaches')}
                    sx={{
                      backgroundColor: layoutKind === 'coaches' ? '#2B7A68' : '#ffffff',
                      color: layoutKind === 'coaches' ? '#ffffff' : '#2B7A68',
                      fontWeight: 600,
                      px: 2.5,
                      py: 0.7,
                      textTransform: 'none',
                      borderRadius: 0,
                      '&:hover': {
                        backgroundColor: layoutKind === 'coaches' ? '#216354' : '#EDF6F3',
                      },
                    }}
                  >
                    Coaches
                  </Button>
                </Stack>
              </Box>

              {layoutKind === 'pattern' ? (
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                    gap: 2,
                  }}
                >
                  {/* Pattern Select */}
                  <Box>
                    <Typography variant="body2" fontWeight={600} color="#143D31" sx={{ mb: 0.8 }}>
                      Pattern
                    </Typography>
                    <TextField
                      select
                      fullWidth
                      size="small"
                      value={pattern}
                      onChange={(e) => handlePatternChange(e.target.value)}
                      sx={selectFieldSx}
                    >
                      {PATTERNS.map((p) => (
                        <MenuItem key={p} value={p}>
                          {p}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Box>

                  {/* Rows Input */}
                  <Box>
                    <Typography variant="body2" fontWeight={600} color="#143D31" sx={{ mb: 0.8 }}>
                      Rows
                    </Typography>
                    <TextField
                      type="number"
                      fullWidth
                      size="small"
                      placeholder="e.g. 10"
                      value={rows}
                      onChange={(e) => handleRowsChange(e.target.value)}
                      inputProps={{ min: 1, max: 500 }}
                      sx={inputFieldSx}
                    />
                    <Typography variant="caption" color="#68877E" sx={{ mt: 0.6, display: 'block', fontSize: '0.78rem' }}>
                      Rows × seats per row should match total seats
                    </Typography>
                  </Box>
                </Box>
              ) : (
                <Stack spacing={2}>
                  {coaches.map((coach, index) => (
                    <Box
                      key={index}
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: '1fr 1fr', sm: '1fr 1fr 1fr auto' },
                        gap: 1.5,
                        alignItems: 'center',
                      }}
                    >
                      <TextField
                        size="small"
                        placeholder="Coach (e.g. S1)"
                        value={coach.coach}
                        onChange={(e) => updateCoach(index, 'coach', e.target.value)}
                        sx={inputFieldSx}
                      />
                      <TextField
                        size="small"
                        type="number"
                        placeholder="Seats"
                        value={coach.seats}
                        onChange={(e) => updateCoach(index, 'seats', e.target.value)}
                        inputProps={{ min: 1 }}
                        sx={inputFieldSx}
                      />
                      <TextField
                        size="small"
                        placeholder="Class (e.g. SL)"
                        value={coach.vehicle_class}
                        onChange={(e) => updateCoach(index, 'vehicle_class', e.target.value)}
                        sx={inputFieldSx}
                      />
                      <IconButton
                        size="small"
                        onClick={() => removeCoach(index)}
                        disabled={coaches.length === 1}
                        sx={{ color: '#D32F2F' }}
                      >
                        <DeleteOutlinedIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  ))}
                  <Button
                    type="button"
                    variant="outlined"
                    size="small"
                    startIcon={<AddIcon />}
                    onClick={addCoach}
                    sx={{
                      borderColor: '#D1E1DA',
                      color: '#2B7A68',
                      textTransform: 'none',
                      fontWeight: 600,
                      width: 'fit-content',
                      borderRadius: '8px',
                    }}
                  >
                    Add coach
                  </Button>
                </Stack>
              )}
            </Paper>

            {/* ACTION BUTTONS (ALIGNED RIGHT) */}
            <Stack direction="row" spacing={2} justifyContent="flex-end" sx={{ pt: 1, pb: 4 }}>
              <Button
                type="button"
                variant="outlined"
                onClick={() => navigate('/admin/trips')}
                sx={{
                  borderColor: '#D1E1DA',
                  color: '#153C31',
                  borderRadius: '8px',
                  fontWeight: 600,
                  textTransform: 'none',
                  px: 3,
                  py: 1,
                  '&:hover': {
                    backgroundColor: '#EDF6F3',
                    borderColor: '#2B7A68',
                  },
                }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="contained"
                disabled={saving}
                sx={{
                  backgroundColor: '#2B7A68',
                  '&:hover': { backgroundColor: '#216354' },
                  borderRadius: '8px',
                  textTransform: 'none',
                  fontWeight: 600,
                  px: 3.5,
                  py: 1,
                }}
              >
                {saving ? 'Creating...' : 'Create trip'}
              </Button>
            </Stack>
          </Stack>

          {/* RIGHT COLUMN: STICKY SIDEBAR CARDS */}
          <Stack spacing={3} sx={{ position: { lg: 'sticky' }, top: { lg: 24 } }}>
            {/* CARD A: TRIP SUMMARY */}
            <Paper variant="outlined" sx={cardPaperSx}>
              <Typography variant="h6" fontWeight={700} color="#143D31" sx={{ mb: 2 }}>
                Trip summary
              </Typography>
              <Stack spacing={1.6}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="body2" color="#68877E">Route</Typography>
                  <Typography variant="body2" fontWeight={600} color="#143D31" sx={{ textAlign: 'right' }}>
                    {routeDisplay}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="body2" color="#68877E">Vehicle</Typography>
                  <Typography variant="body2" fontWeight={600} color="#143D31" sx={{ textAlign: 'right' }}>
                    {vehicleDisplay}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="body2" color="#68877E">Departs</Typography>
                  <Typography variant="body2" fontWeight={600} color="#143D31" sx={{ textAlign: 'right' }}>
                    {departsDisplay}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="body2" color="#68877E">Arrives</Typography>
                  <Typography variant="body2" fontWeight={600} color="#143D31" sx={{ textAlign: 'right' }}>
                    {arrivesDisplay}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="body2" color="#68877E">Price</Typography>
                  <Typography variant="body2" fontWeight={600} color="#143D31" sx={{ textAlign: 'right' }}>
                    {priceDisplay}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="body2" color="#68877E">Seats</Typography>
                  <Typography variant="body2" fontWeight={600} color="#143D31" sx={{ textAlign: 'right' }}>
                    {seatsDisplay}
                  </Typography>
                </Box>
              </Stack>
            </Paper>

            {/* CARD B: SEAT PREVIEW */}
            <Paper variant="outlined" sx={cardPaperSx}>
              <Typography variant="h6" fontWeight={700} color="#143D31" sx={{ mb: 0.5 }}>
                {layoutKind === 'coaches' ? 'Coach preview' : `Seat preview · ${pattern}`}
              </Typography>
              <Typography variant="body2" color="#68877E" sx={{ mb: 2, fontSize: '0.82rem' }}>
                Updates as you change pattern and rows.
              </Typography>
              {renderSeatPreview()}
            </Paper>
          </Stack>
        </Box>
      )}
    </AdminLayout>
  );
}

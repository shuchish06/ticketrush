import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import PowerSettingsNewIcon from '@mui/icons-material/PowerSettingsNew';
import SearchIcon from '@mui/icons-material/Search';

import AdminLayout from '../../components/admin/AdminLayout';
import AdminConfirmDialog from '../../components/admin/AdminConfirmDialog';
import DataTableCard from '../../components/admin/DataTableCard';
import TablePaginationBar from '../../components/admin/TablePaginationBar';
import {
  tableBodyCellSx,
  tableHeadCellSx,
  tableRowHoverSx,
} from '../../components/admin/adminTableStyles';
import ErrorMessage from '../../components/common/ErrorMessage';
import { PAGE_SIZE } from '../../components/common/Pagination';
import { adminService } from '../../services/adminService';
import { useToast } from '../../context/ToastContext';
import { modeLabel } from '../../utils/bookingUi';
import { surfaceBorderRadius } from '../../theme/surfaceRadius';

const EMPTY_ROUTE = {
  origin: '',
  destination: '',
  distance_km: '',
  mode: 'bus',
};

const COMMON_CITY_CODES = {
  jaipur: 'JAI',
  delhi: 'DEL',
  'new delhi': 'NDLS',
  bengaluru: 'BLR',
  bangalore: 'BLR',
  chennai: 'MAA',
  mumbai: 'BOM',
  kolkata: 'CCU',
  patna: 'PAT',
  lucknow: 'LKO',
  pune: 'PNQ',
  ahmedabad: 'AMD',
  hyderabad: 'HYD',
  chandigarh: 'IXC',
  agra: 'AGR',
  varanasi: 'VNS',
  amritsar: 'ATQ',
  goa: 'GOI',
  kochi: 'COK',
  cochin: 'COK',
  bhopal: 'BHO',
  indore: 'IDR',
  surat: 'ST',
  kanpur: 'KNP',
  nagpur: 'NAG',
  guwahati: 'GAU',
  visakhapatnam: 'VTZ',
  vizag: 'VTZ',
  shimla: 'SLO',
  manali: 'KUU',
  dehradun: 'DED',
};

const cardPaperSx = {
  borderRadius: surfaceBorderRadius,
  p: 3,
  backgroundColor: '#ffffff',
  border: '1px solid #E0ECE7',
  boxShadow: '0 2px 8px rgba(22, 59, 50, 0.04)',
};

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
};

function formatEstTime(km, mode) {
  const dist = Number(km) || 0;
  if (dist <= 0) return '—';
  const speed = mode === 'train' ? 70 : 55;
  const hours = Math.round(dist / speed);
  return `~${Math.max(1, hours)} h`;
}

export default function RoutesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const page = Math.max(1, Number(searchParams.get('page') || '1'));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [locations, setLocations] = useState([]);
  const [locationsError, setLocationsError] = useState('');
  const [locationForm, setLocationForm] = useState({ name: '', kind: 'city', code: '' });
  const [locationError, setLocationError] = useState('');
  const [routeForm, setRouteForm] = useState(EMPTY_ROUTE);
  const [editingId, setEditingId] = useState(null);
  const [routeError, setRouteError] = useState('');
  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState(null);
  const [selected, setSelected] = useState([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deactivateError, setDeactivateError] = useState('');
  const [blocked, setBlocked] = useState(null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState('all');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await adminService.listRoutes({ page, limit: PAGE_SIZE }));
    } catch (err) {
      setData(null);
      setError(err.message || 'Could not load routes.');
    } finally {
      setLoading(false);
    }
  }, [page]);

  const loadLocations = useCallback(async () => {
    setLocationsError('');
    try {
      const rows = await adminService.listLocations();
      setLocations(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setLocations([]);
      setLocationsError(err.message || 'Could not load locations.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    loadLocations();
  }, [loadLocations]);

  // Auto-fill or suggest Code when Location Name changes
  const handleLocationNameChange = (val) => {
    const clean = val;
    const match = COMMON_CITY_CODES[clean.trim().toLowerCase()];
    setLocationForm((prev) => ({
      ...prev,
      name: clean,
      code: match || (clean.trim().length >= 3 ? clean.trim().slice(0, 3).toUpperCase() : prev.code),
    }));
  };

  const addLocation = async (event) => {
    event.preventDefault();
    setLocationError('');
    setSaving(true);
    try {
      await adminService.createLocation({
        name: locationForm.name.trim(),
        kind: locationForm.kind,
        code: locationForm.code.trim() || null,
      });
      setLocationForm({ name: '', kind: 'city', code: '' });
      toast.success({
        title: 'Location added',
        message: `${locationForm.name.trim()} is now available.`,
      });
      await loadLocations();
    } catch (err) {
      setLocationError(err.message || 'Could not add that location.');
      toast.error({
        title: 'Could not add location',
        message: err.message || 'Could not add that location.',
      });
    } finally {
      setSaving(false);
    }
  };

  const saveRoute = async (event) => {
    event.preventDefault();
    setRouteError('');
    const body = {
      origin: routeForm.origin.trim(),
      destination: routeForm.destination.trim(),
      distance_km: Number(routeForm.distance_km),
      mode: routeForm.mode,
    };
    setSaving(true);
    try {
      if (editingId) await adminService.updateRoute(editingId, body);
      else await adminService.createRoute(body);
      setRouteForm(EMPTY_ROUTE);
      setEditingId(null);
      toast.success({
        title: editingId ? 'Route updated' : 'Route added',
        message: `${body.origin} → ${body.destination} (${body.distance_km} km) saved.`,
      });
      await load();
    } catch (err) {
      setRouteError(err.message || 'Could not save the route.');
      toast.error({
        title: 'Could not save route',
        message: err.message || 'Could not save the route.',
      });
    } finally {
      setSaving(false);
    }
  };

  const deactivate = async () => {
    if (!pending) return;
    setDeactivateError('');
    setSaving(true);
    const target = pending;
    try {
      await adminService.deactivateRoute(target.id);
      setPending(null);
      toast.warning({
        title: 'Route deactivated',
        message: `${target.origin} → ${target.destination} has been deactivated.`,
      });
      await load();
    } catch (err) {
      const name = target ? `${target.origin} → ${target.destination}` : 'This route';
      setPending(null);
      setBlocked({
        title: 'This route cannot be deactivated',
        message: `${name} cannot be deactivated. ${err.message || 'A future trip still uses it.'}`,
      });
    } finally {
      setSaving(false);
    }
  };

  const activate = async (route) => {
    setDeactivateError('');
    setSaving(true);
    try {
      await adminService.activateRoute(route.id);
      toast.success({
        title: 'Route activated',
        message: `${route.origin} → ${route.destination} is active again.`,
      });
      await load();
    } catch (err) {
      setBlocked({
        title: 'This route cannot be activated',
        message: `${route.origin} → ${route.destination} cannot be activated. ${err.message || 'Try again.'}`,
      });
    } finally {
      setSaving(false);
    }
  };

  const toggleSelected = (route) => {
    setSelected((current) => {
      if (current.some((item) => item.id === route.id)) {
        return current.filter((item) => item.id !== route.id);
      }
      return [...current, { id: route.id, origin: route.origin, destination: route.destination }];
    });
  };

  const togglePage = () => {
    const pageIds = new Set(filteredItems.map((route) => route.id));
    const allSelected = filteredItems.every((route) => selected.some((item) => item.id === route.id));
    setSelected((current) => {
      if (allSelected) return current.filter((item) => !pageIds.has(item.id));
      const kept = current.filter((item) => !pageIds.has(item.id));
      return [
        ...kept,
        ...filteredItems.map((route) => ({
          id: route.id,
          origin: route.origin,
          destination: route.destination,
        })),
      ];
    });
  };

  const removeSelected = async () => {
    setDeactivateError('');
    setSaving(true);
    try {
      const result = await adminService.deleteRoutes(selected.map((route) => route.id));
      const deletedCount = result.deleted?.length || 0;
      const blockedRoutes = result.blocked || [];
      setSelected((current) => current.filter((route) => !result.deleted?.includes(route.id)));
      setConfirmDelete(false);
      if (blockedRoutes.length) {
        const reasons = blockedRoutes
          .map((item) => {
            const route = selected.find((row) => row.id === item.id);
            const name = route ? `${route.origin} → ${route.destination}` : 'One selected route';
            return `${name} cannot be deleted. ${item.detail || 'It still has trips.'}`;
          })
          .join('\n');
        const done = deletedCount
          ? `\n\n${deletedCount} ${deletedCount === 1 ? 'route was' : 'routes were'} deleted because ${deletedCount === 1 ? 'it had' : 'they had'} no trips.`
          : '';
        setBlocked({
          title: deletedCount ? 'Some routes were not deleted' : 'These routes cannot be deleted',
          message: `${reasons}${done}`,
        });
      } else {
        toast.success({
          title: 'Routes deleted',
          message: `Deleted ${deletedCount} ${deletedCount === 1 ? 'route' : 'routes'}.`,
        });
      }
      await load();
    } catch (err) {
      setConfirmDelete(false);
      setBlocked({
        title: 'These routes cannot be deleted',
        message: err.message || 'Could not delete the selected routes.',
      });
    } finally {
      setSaving(false);
    }
  };

  const placeKind = routeForm.mode === 'train' ? 'station' : 'city';
  const placeOptions = locations.filter((location) => (location.kind || 'city') === placeKind);

  const items = data?.items || [];

  // Filter items based on real-time search & dropdown filters
  const filteredItems = items.filter((route) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const match =
        route.origin.toLowerCase().includes(q) ||
        route.destination.toLowerCase().includes(q);
      if (!match) return false;
    }
    if (statusFilter === 'active' && !route.is_active) return false;
    if (statusFilter === 'inactive' && route.is_active) return false;
    if (modeFilter !== 'all' && route.mode !== modeFilter) return false;
    return true;
  });

  const pageSelected =
    filteredItems.length > 0 &&
    filteredItems.every((route) => selected.some((item) => item.id === route.id));

  return (
    <AdminLayout>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h4" component="h1" fontWeight={700} color="text.primary" sx={{ mb: 0.5 }}>
          Routes
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Manage the cities, stations and routes travellers can book.
        </Typography>
      </Box>

      {deactivateError && <ErrorMessage message={deactivateError} />}

      {/* TOP SECTION: Adjacent 2-Column Responsive Card Grid */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: '1fr 1.55fr' },
          gap: 3,
          mb: 4,
          alignItems: 'start',
        }}
      >
        {/* CARD 1: Add a city or station */}
        <Paper component="form" onSubmit={addLocation} variant="outlined" sx={cardPaperSx}>
          <Typography variant="h6" fontWeight={700} color="text.primary" sx={{ mb: 0.25 }}>
            Add a city or station
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Step 1: add locations first, then link them as routes.
          </Typography>

          {locationError && <ErrorMessage message={locationError} />}

          <Stack spacing={2}>
            <Box>
              <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
                Name *
              </Typography>
              <TextField
                placeholder="e.g. Jaipur"
                value={locationForm.name}
                onChange={(e) => handleLocationNameChange(e.target.value)}
                required
                fullWidth
                size="small"
              />
            </Box>

            <Stack direction="row" spacing={2}>
              <Box sx={{ flex: '1 1 50%' }}>
                <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
                  Kind
                </Typography>
                <TextField
                  select
                  value={locationForm.kind}
                  onChange={(e) => setLocationForm((form) => ({ ...form, kind: e.target.value }))}
                  fullWidth
                  size="small"
                  sx={selectFieldSx}
                >
                  <MenuItem value="city">City</MenuItem>
                  <MenuItem value="station">Station</MenuItem>
                </TextField>
              </Box>

              <Box sx={{ flex: '1 1 50%' }}>
                <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
                  Code
                </Typography>
                <TextField
                  placeholder="e.g. JAI"
                  value={locationForm.code}
                  inputProps={{ maxLength: 12, list: 'city-code-list' }}
                  onChange={(e) => setLocationForm((form) => ({ ...form, code: e.target.value.toUpperCase() }))}
                  fullWidth
                  size="small"
                />
                <datalist id="city-code-list">
                  {Object.entries(COMMON_CITY_CODES).map(([cityName, code]) => (
                    <option key={code} value={code}>
                      {cityName.toUpperCase()} ({code})
                    </option>
                  ))}
                </datalist>
              </Box>
            </Stack>

            <Button
              type="submit"
              variant="contained"
              size="medium"
              disabled={saving}
              sx={{
                mt: 1,
                py: 1.1,
                backgroundColor: '#2B7A68',
                '&:hover': { backgroundColor: '#216354' },
                borderRadius: '8px',
                fontWeight: 600,
                textTransform: 'none',
              }}
            >
              Add location
            </Button>
          </Stack>
        </Paper>

        {/* CARD 2: Add a route */}
        <Paper component="form" onSubmit={saveRoute} variant="outlined" sx={cardPaperSx}>
          <Typography variant="h6" fontWeight={700} color="text.primary" sx={{ mb: 0.25 }}>
            {editingId ? 'Edit route' : 'Add a route'}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Step 2: connect two locations with distance and travel mode.
          </Typography>

          {routeError && <ErrorMessage message={routeError} />}
          {locationsError && <ErrorMessage message={locationsError} onRetry={loadLocations} />}

          <Stack spacing={2}>
            {/* ROW 1: Origin, Swap Button, Destination */}
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Box sx={{ flex: 1 }}>
                <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
                  Origin *
                </Typography>
                <TextField
                  select
                  value={routeForm.origin}
                  onChange={(e) => setRouteForm((form) => ({ ...form, origin: e.target.value }))}
                  required
                  fullWidth
                  size="small"
                  sx={selectFieldSx}
                  SelectProps={{
                    displayEmpty: true,
                    renderValue: (val) => val || <span style={{ color: '#9E9E9E' }}>Select origin</span>,
                  }}
                >
                  <MenuItem value="" disabled>Select origin</MenuItem>
                  {placeOptions.map((location) => (
                    <MenuItem key={`origin-${location.id}`} value={location.name}>
                      {location.name}
                    </MenuItem>
                  ))}
                </TextField>
              </Box>

              {/* Swap Button (⇄) */}
              <IconButton
                type="button"
                onClick={() => {
                  setRouteForm((prev) => ({
                    ...prev,
                    origin: prev.destination,
                    destination: prev.origin,
                  }));
                }}
                title="Swap origin and destination"
                sx={{
                  mt: 2.2,
                  border: '1.5px solid #D1E1DA',
                  borderRadius: '8px',
                  width: 40,
                  height: 40,
                  color: '#2B7A68',
                  flexShrink: 0,
                  '&:hover': { backgroundColor: '#EDF6F3', borderColor: '#2B7A68' },
                }}
              >
                <SwapHorizIcon fontSize="small" />
              </IconButton>

              <Box sx={{ flex: 1 }}>
                <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
                  Destination *
                </Typography>
                <TextField
                  select
                  value={routeForm.destination}
                  onChange={(e) => setRouteForm((form) => ({ ...form, destination: e.target.value }))}
                  required
                  fullWidth
                  size="small"
                  sx={selectFieldSx}
                  SelectProps={{
                    displayEmpty: true,
                    renderValue: (val) => val || <span style={{ color: '#9E9E9E' }}>Select destination</span>,
                  }}
                >
                  <MenuItem value="" disabled>Select destination</MenuItem>
                  {placeOptions.map((location) => (
                    <MenuItem key={`dest-${location.id}`} value={location.name}>
                      {location.name}
                    </MenuItem>
                  ))}
                </TextField>
              </Box>
            </Stack>

            {/* ROW 2: Distance, Mode, Submit Button inline */}
            <Stack direction="row" spacing={2} alignItems="flex-end">
              <Box sx={{ flex: 1 }}>
                <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
                  Distance (km) *
                </Typography>
                <TextField
                  type="number"
                  inputProps={{ min: 1 }}
                  placeholder="e.g. 285"
                  value={routeForm.distance_km}
                  onChange={(e) => setRouteForm((form) => ({ ...form, distance_km: e.target.value }))}
                  required
                  fullWidth
                  size="small"
                />
              </Box>

              <Box sx={{ flex: 1 }}>
                <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
                  Mode
                </Typography>
                <TextField
                  select
                  value={routeForm.mode}
                  onChange={(event) => {
                    const mode = event.target.value;
                    const kind = mode === 'train' ? 'station' : 'city';
                    const allowed = new Set(
                      locations
                        .filter((loc) => (loc.kind || 'city') === kind)
                        .map((loc) => loc.name),
                    );
                    setRouteForm((form) => ({
                      ...form,
                      mode,
                      origin: allowed.has(form.origin) ? form.origin : '',
                      destination: allowed.has(form.destination) ? form.destination : '',
                    }));
                  }}
                  fullWidth
                  size="small"
                  sx={selectFieldSx}
                >
                  <MenuItem value="bus">Bus</MenuItem>
                  <MenuItem value="train">Train</MenuItem>
                </TextField>
              </Box>

              <Button
                type="submit"
                variant="contained"
                size="medium"
                disabled={saving}
                sx={{
                  py: 1,
                  px: 3,
                  minHeight: 40,
                  backgroundColor: '#2B7A68',
                  '&:hover': { backgroundColor: '#216354' },
                  borderRadius: '8px',
                  fontWeight: 600,
                  textTransform: 'none',
                  whiteSpace: 'nowrap',
                }}
              >
                {editingId ? 'Save route' : 'Add route'}
              </Button>

              {editingId && (
                <Button
                  type="button"
                  variant="outlined"
                  size="medium"
                  onClick={() => {
                    setEditingId(null);
                    setRouteForm(EMPTY_ROUTE);
                    setRouteError('');
                  }}
                  sx={{ minHeight: 40, borderRadius: '8px', textTransform: 'none' }}
                >
                  Cancel
                </Button>
              )}
            </Stack>
          </Stack>
        </Paper>
      </Box>

      {error && <ErrorMessage message={error} onRetry={load} />}

      {loading && (
        <Skeleton variant="rounded" height={320} sx={{ borderRadius: surfaceBorderRadius }} />
      )}

      {!loading && !error && items.length === 0 && (
        <Box sx={{ textAlign: 'center', py: 6 }}>
          <Typography variant="body1" color="text.secondary">
            No routes yet.
          </Typography>
        </Box>
      )}

      {!loading && items.length > 0 && (
        <>
          {/* SEARCH & FILTER BAR (ABOVE TABLE) */}
          <Stack
            direction="row"
            spacing={2}
            alignItems="center"
            flexWrap="wrap"
            sx={{ mb: 2, gap: 1.5 }}
          >
            {/* Search Input */}
            <TextField
              size="small"
              placeholder="Search origin or destination"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              sx={{
                flex: '1 1 260px',
                minWidth: 220,
                backgroundColor: '#ffffff',
                borderRadius: '8px',
              }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                  </InputAdornment>
                ),
              }}
            />

            {/* Status Filter Dropdown */}
            <TextField
              select
              size="small"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              sx={{ minWidth: 140, backgroundColor: '#ffffff', borderRadius: '8px', ...selectFieldSx }}
            >
              <MenuItem value="all">All statuses</MenuItem>
              <MenuItem value="active">Active</MenuItem>
              <MenuItem value="inactive">Inactive</MenuItem>
            </TextField>

            {/* Mode Filter Dropdown */}
            <TextField
              select
              size="small"
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
              sx={{ minWidth: 130, backgroundColor: '#ffffff', borderRadius: '8px', ...selectFieldSx }}
            >
              <MenuItem value="all">All modes</MenuItem>
              <MenuItem value="bus">Bus</MenuItem>
              <MenuItem value="train">Train</MenuItem>
            </TextField>

            {/* Selected Count & Delete Selected */}
            <Typography variant="body2" color="text.secondary" sx={{ ml: 'auto', whiteSpace: 'nowrap' }}>
              {selected.length} selected
            </Typography>

            <Button
              variant="outlined"
              color="inherit"
              disabled={selected.length === 0 || saving}
              onClick={() => setConfirmDelete(true)}
              size="small"
              sx={{
                borderColor: '#D0DCD6',
                color: selected.length > 0 ? '#D32F2F' : 'text.disabled',
                borderRadius: '8px',
                textTransform: 'none',
                minHeight: 36,
                px: 2,
              }}
            >
              Delete selected
            </Button>
          </Stack>

          {/* TABLE */}
          <DataTableCard aria-label="Routes">
            <TableHead>
              <TableRow>
                <TableCell padding="checkbox" sx={{ ...tableHeadCellSx, width: 48 }}>
                  <Checkbox
                    size="small"
                    aria-label="Select all routes on this page"
                    checked={pageSelected}
                    indeterminate={selected.length > 0 && !pageSelected}
                    onChange={togglePage}
                  />
                </TableCell>
                <TableCell component="th" scope="col" sx={tableHeadCellSx}>ROUTE</TableCell>
                <TableCell component="th" scope="col" sx={tableHeadCellSx}>DISTANCE</TableCell>
                <TableCell component="th" scope="col" sx={tableHeadCellSx}>EST. TIME</TableCell>
                <TableCell component="th" scope="col" sx={tableHeadCellSx}>MODE</TableCell>
                <TableCell component="th" scope="col" sx={tableHeadCellSx}>STATUS</TableCell>
                <TableCell component="th" scope="col" sx={{ ...tableHeadCellSx, textAlign: 'right' }}></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredItems.map((route) => {
                const isChecked = selected.some((item) => item.id === route.id);
                return (
                  <TableRow key={route.id} selected={isChecked} sx={tableRowHoverSx}>
                    <TableCell padding="checkbox" sx={tableBodyCellSx}>
                      <Checkbox
                        size="small"
                        aria-label={`Select ${route.origin} to ${route.destination}`}
                        checked={isChecked}
                        onChange={() => toggleSelected(route)}
                      />
                    </TableCell>

                    {/* Combined Route Column */}
                    <TableCell sx={tableBodyCellSx}>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: 'text.primary' }}>
                        {route.origin} <span style={{ color: '#68877E', margin: '0 4px' }}>→</span> {route.destination}
                      </Typography>
                    </TableCell>

                    {/* Distance */}
                    <TableCell sx={tableBodyCellSx}>
                      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                        {route.distance_km} km
                      </Typography>
                    </TableCell>

                    {/* Est. Time */}
                    <TableCell sx={tableBodyCellSx}>
                      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                        {formatEstTime(route.distance_km, route.mode)}
                      </Typography>
                    </TableCell>

                    {/* Mode Pill Badge */}
                    <TableCell sx={tableBodyCellSx}>
                      <Box
                        sx={{
                          display: 'inline-block',
                          px: 1.5,
                          py: 0.35,
                          borderRadius: '999px',
                          backgroundColor: '#E8F5F1',
                          color: '#2B7A68',
                          fontWeight: 600,
                          fontSize: '0.8rem',
                          textTransform: 'capitalize',
                        }}
                      >
                        {modeLabel(route.mode)}
                      </Box>
                    </TableCell>

                    {/* Status Dot */}
                    <TableCell sx={tableBodyCellSx}>
                      <Stack direction="row" spacing={0.9} alignItems="center">
                        <Box
                          sx={{
                            width: 7,
                            height: 7,
                            borderRadius: '50%',
                            backgroundColor: route.is_active ? '#2E7D32' : '#9E9E9E',
                          }}
                        />
                        <Typography
                          variant="body2"
                          sx={{
                            fontWeight: 600,
                            color: route.is_active ? '#2E7D32' : 'text.secondary',
                            fontSize: '0.85rem',
                          }}
                        >
                          {route.is_active ? 'Active' : 'Inactive'}
                        </Typography>
                      </Stack>
                    </TableCell>

                    {/* Separated Action Icons */}
                    <TableCell sx={{ ...tableBodyCellSx, textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                        <IconButton
                          size="small"
                          title="Edit route"
                          onClick={() => {
                            setEditingId(route.id);
                            setRouteForm({
                              origin: route.origin,
                              destination: route.destination,
                              distance_km: String(route.distance_km),
                              mode: route.mode,
                            });
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          sx={{
                            color: '#557B70',
                            p: 0.75,
                            '&:hover': { color: '#2B7A68', backgroundColor: '#EDF6F3' },
                          }}
                        >
                          <EditOutlinedIcon fontSize="small" />
                        </IconButton>
                        <IconButton
                          size="small"
                          title={route.is_active ? 'Deactivate route' : 'Activate route'}
                          disabled={saving}
                          onClick={() => {
                            if (route.is_active) setPending(route);
                            else activate(route);
                          }}
                          sx={{
                            color: route.is_active ? '#557B70' : '#A0A0A0',
                            p: 0.75,
                            '&:hover': {
                              color: route.is_active ? '#D32F2F' : '#2E7D32',
                              backgroundColor: '#EDF6F3',
                            },
                          }}
                        >
                          <PowerSettingsNewIcon fontSize="small" />
                        </IconButton>
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </DataTableCard>

          <TablePaginationBar
            page={data.page || page}
            total={data.total || 0}
            limit={data.limit || PAGE_SIZE}
            onPageChange={(nextPage) => {
              const params = new URLSearchParams();
              if (nextPage > 1) params.set('page', String(nextPage));
              setSearchParams(params);
            }}
          />
        </>
      )}

      {/* DIALOGS */}
      <AdminConfirmDialog
        open={Boolean(pending)}
        title="Deactivate this route?"
        message={
          pending
            ? `${pending.origin} → ${pending.destination} will be hidden from new trips. This is rejected if a future trip still uses it.`
            : ''
        }
        confirmLabel="Deactivate"
        cancelLabel="Keep active"
        busy={saving}
        onConfirm={deactivate}
        onCancel={() => setPending(null)}
      />
      <AdminConfirmDialog
        open={confirmDelete}
        title="Delete the selected routes?"
        message={
          selected.length
            ? `${selected.map((route) => `${route.origin} → ${route.destination}`).join(', ')}. This removes the route permanently. A route that still has trips is kept.`
            : ''
        }
        confirmLabel="Delete"
        cancelLabel="Keep routes"
        destructive
        busy={saving}
        onConfirm={removeSelected}
        onCancel={() => setConfirmDelete(false)}
      />
      <AdminConfirmDialog
        open={Boolean(blocked)}
        alert
        title={blocked?.title || 'This cannot be done'}
        message={blocked?.message || ''}
        confirmLabel="OK"
        onCancel={() => setBlocked(null)}
      />
    </AdminLayout>
  );
}

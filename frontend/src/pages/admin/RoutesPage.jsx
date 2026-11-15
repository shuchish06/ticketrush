import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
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
import AdminLayout from '../../components/admin/AdminLayout';
import AdminConfirmDialog from '../../components/admin/AdminConfirmDialog';
import AdminStatusChip from '../../components/admin/AdminStatusChip';
import DataTableCard from '../../components/admin/DataTableCard';
import TablePaginationBar from '../../components/admin/TablePaginationBar';
import {
  tableBodyCellSx,
  tableHeadCellSx,
  tableRowHoverSx,
} from '../../components/admin/adminTableStyles';
import ErrorMessage from '../../components/common/ErrorMessage';
import Notice from '../../components/common/Notice';
import { PAGE_SIZE } from '../../components/common/Pagination';
import { adminService } from '../../services/adminService';
import { modeLabel } from '../../utils/bookingUi';
import { surfaceBorderRadius } from '../../theme/surfaceRadius';

const EMPTY_ROUTE = {
  origin: '',
  destination: '',
  distance_km: '',
  mode: 'bus',
};

const filterPaperSx = () => ({
  borderRadius: surfaceBorderRadius,
  p: 3,
  mb: 3,
});

export default function RoutesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(1, Number(searchParams.get('page') || '1'));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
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

  const addLocation = async (event) => {
    event.preventDefault();
    setLocationError('');
    setNotice('');
    setSaving(true);
    try {
      await adminService.createLocation({
        name: locationForm.name.trim(),
        kind: locationForm.kind,
        code: locationForm.code.trim() || null,
      });
      setLocationForm({ name: '', kind: 'city', code: '' });
      setNotice('Location added.');
      await loadLocations();
    } catch (err) {
      setLocationError(err.message || 'Could not add that location.');
    } finally {
      setSaving(false);
    }
  };

  const saveRoute = async (event) => {
    event.preventDefault();
    setRouteError('');
    setNotice('');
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
      setNotice(editingId ? 'Route updated.' : 'Route added.');
      await load();
    } catch (err) {
      setRouteError(err.message || 'Could not save the route.');
    } finally {
      setSaving(false);
    }
  };

  const deactivate = async () => {
    if (!pending) return;
    setDeactivateError('');
    setSaving(true);
    try {
      await adminService.deactivateRoute(pending.id);
      setPending(null);
      setNotice('Route deactivated.');
      await load();
    } catch (err) {
      const name = pending ? `${pending.origin} → ${pending.destination}` : 'This route';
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
    setNotice('');
    setSaving(true);
    try {
      await adminService.activateRoute(route.id);
      setNotice(`${route.origin} → ${route.destination} is active again.`);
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
    const pageIds = new Set(items.map((route) => route.id));
    const allSelected = items.every((route) => selected.some((item) => item.id === route.id));
    setSelected((current) => {
      if (allSelected) return current.filter((item) => !pageIds.has(item.id));
      const kept = current.filter((item) => !pageIds.has(item.id));
      return [
        ...kept,
        ...items.map((route) => ({
          id: route.id,
          origin: route.origin,
          destination: route.destination,
        })),
      ];
    });
  };

  const removeSelected = async () => {
    setDeactivateError('');
    setNotice('');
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
        setNotice(`Deleted ${deletedCount} ${deletedCount === 1 ? 'route' : 'routes'}.`);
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
  const placeLabel = placeKind === 'station' ? 'station' : 'city';

  const items = data?.items || [];
  const pageSelected = items.length > 0 && items.every((route) => selected.some((item) => item.id === route.id));

  return (
    <AdminLayout>
      <Typography variant="h4" component="h1" fontWeight={700} color="text.primary" sx={{ mb: 3 }}>
        Routes
      </Typography>

      <Notice message={notice} />
      {deactivateError && <ErrorMessage message={deactivateError} />}

      <Paper component="form" onSubmit={addLocation} variant="outlined" sx={filterPaperSx}>
        <Typography variant="h6" fontWeight={700} color="text.primary" sx={{ width: '100%', mb: 1 }}>
          Add a city or station
        </Typography>
        {locationError && <ErrorMessage message={locationError} />}
        <Stack direction="row" flexWrap="wrap" gap={2} alignItems="flex-end" sx={{ width: '100%' }}>
          <TextField
            label="Name"
            value={locationForm.name}
            onChange={(event) => setLocationForm((form) => ({ ...form, name: event.target.value }))}
            required
            sx={{ flex: '1 1 180px', minWidth: 180 }}
          />
          <TextField
            select
            label="Kind"
            value={locationForm.kind}
            onChange={(event) => setLocationForm((form) => ({ ...form, kind: event.target.value }))}
            sx={{ minWidth: 140 }}
          >
            <MenuItem value="city">City</MenuItem>
            <MenuItem value="station">Station</MenuItem>
          </TextField>
          <TextField
            label="Code"
            value={locationForm.code}
            inputProps={{ maxLength: 12 }}
            onChange={(event) => setLocationForm((form) => ({ ...form, code: event.target.value }))}
            sx={{ minWidth: 120 }}
          />
          <Button type="submit" variant="contained" size="large" disabled={saving} sx={{ minHeight: 56 }}>
            Add location
          </Button>
        </Stack>
      </Paper>

      <Paper component="form" onSubmit={saveRoute} variant="outlined" sx={filterPaperSx}>
        <Typography variant="h6" fontWeight={700} color="text.primary" sx={{ width: '100%', mb: 1 }}>
          {editingId ? 'Edit route' : 'Add a route'}
        </Typography>
        {routeError && <ErrorMessage message={routeError} />}
        {locationsError && <ErrorMessage message={locationsError} onRetry={loadLocations} />}
        <Stack direction="row" flexWrap="wrap" gap={2} alignItems="flex-end" sx={{ width: '100%' }}>
          <TextField
            select
            label="Origin"
            value={routeForm.origin}
            onChange={(event) => setRouteForm((form) => ({ ...form, origin: event.target.value }))}
            required
            sx={{ flex: '1 1 160px', minWidth: 160 }}
          >
            <MenuItem value="">{`Select a ${placeLabel}`}</MenuItem>
            {placeOptions.map((location) => (
              <MenuItem key={`origin-${location.id}`} value={location.name}>
                {location.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Destination"
            value={routeForm.destination}
            onChange={(event) => setRouteForm((form) => ({ ...form, destination: event.target.value }))}
            required
            sx={{ flex: '1 1 160px', minWidth: 160 }}
          >
            <MenuItem value="">{`Select a ${placeLabel}`}</MenuItem>
            {placeOptions.map((location) => (
              <MenuItem key={`destination-${location.id}`} value={location.name}>
                {location.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Distance (km)"
            type="number"
            inputProps={{ min: 1 }}
            value={routeForm.distance_km}
            onChange={(event) => setRouteForm((form) => ({ ...form, distance_km: event.target.value }))}
            required
            sx={{ minWidth: 140 }}
          />
          <TextField
            select
            label="Mode"
            value={routeForm.mode}
            onChange={(event) => {
              const mode = event.target.value;
              const kind = mode === 'train' ? 'station' : 'city';
              const allowed = new Set(
                locations
                  .filter((location) => (location.kind || 'city') === kind)
                  .map((location) => location.name),
              );
              setRouteForm((form) => ({
                ...form,
                mode,
                origin: allowed.has(form.origin) ? form.origin : '',
                destination: allowed.has(form.destination) ? form.destination : '',
              }));
            }}
            sx={{ minWidth: 120 }}
          >
            <MenuItem value="bus">Bus</MenuItem>
            <MenuItem value="train">Train</MenuItem>
          </TextField>
          <Button type="submit" variant="contained" size="large" disabled={saving} sx={{ minHeight: 56 }}>
            {editingId ? 'Save route' : 'Add route'}
          </Button>
          {editingId && (
            <Button
              type="button"
              variant="outlined"
              size="large"
              onClick={() => {
                setEditingId(null);
                setRouteForm(EMPTY_ROUTE);
                setRouteError('');
              }}
            >
              Cancel edit
            </Button>
          )}
        </Stack>
      </Paper>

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
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            flexWrap="wrap"
            gap={2}
            sx={{ mb: 2 }}
          >
            <Typography variant="body2" color="text.secondary">
              {selected.length === 0 ? 'Select routes to delete them.' : `${selected.length} selected`}
            </Typography>
            <Button
              variant="outlined"
              color="error"
              disabled={selected.length === 0 || saving}
              onClick={() => setConfirmDelete(true)}
            >
              Delete selected
            </Button>
          </Stack>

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
                {['Origin', 'Destination', 'Km', 'Mode', 'Status', ''].map((heading) => (
                  <TableCell key={heading || 'actions'} component="th" scope="col" sx={tableHeadCellSx}>
                    {heading}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((route) => (
                <TableRow key={route.id} selected={selected.some((item) => item.id === route.id)} sx={tableRowHoverSx}>
                  <TableCell padding="checkbox" sx={tableBodyCellSx}>
                    <Checkbox
                      size="small"
                      aria-label={`Select ${route.origin} to ${route.destination}`}
                      checked={selected.some((item) => item.id === route.id)}
                      onChange={() => toggleSelected(route)}
                    />
                  </TableCell>
                  <TableCell sx={tableBodyCellSx}>{route.origin}</TableCell>
                  <TableCell sx={tableBodyCellSx}>{route.destination}</TableCell>
                  <TableCell sx={tableBodyCellSx}>{route.distance_km}</TableCell>
                  <TableCell sx={tableBodyCellSx}>{modeLabel(route.mode)}</TableCell>
                  <TableCell sx={tableBodyCellSx}>
                    <AdminStatusChip status={route.is_active ? 'active' : 'inactive'} />
                  </TableCell>
                  <TableCell sx={{ ...tableBodyCellSx, whiteSpace: 'nowrap' }}>
                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => {
                          setEditingId(route.id);
                          setRouteForm({
                            origin: route.origin,
                            destination: route.destination,
                            distance_km: String(route.distance_km),
                            mode: route.mode,
                          });
                        }}
                      >
                        Edit
                      </Button>
                      {route.is_active ? (
                        <Button size="small" variant="outlined" onClick={() => setPending(route)}>
                          Deactivate
                        </Button>
                      ) : (
                        <Button size="small" variant="outlined" disabled={saving} onClick={() => activate(route)}>
                          Activate
                        </Button>
                      )}
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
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
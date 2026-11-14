import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Navbar from '../../components/layout/Navbar';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import EmptyState from '../../components/common/EmptyState';
import LoadingBlock from '../../components/common/LoadingBlock';
import Notice from '../../components/common/Notice';
import Pagination, { PAGE_SIZE } from '../../components/common/Pagination';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import StatusBadge from '../../components/common/StatusBadge';
import { adminService } from '../../services/adminService';

const EMPTY_ROUTE = {
  origin: '',
  destination: '',
  distance_km: '',
  mode: 'bus',
};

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
      const blocked = result.blocked || [];
      setSelected((current) => current.filter((route) => !result.deleted?.includes(route.id)));
      setConfirmDelete(false);
      if (blocked.length) {
        const reasons = blocked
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
    <>
      <Navbar />
      <main style={{ flex: 1, paddingTop: '2rem', paddingBottom: '2rem' }}>
        <PageContainer>
          <h1 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>Routes</h1>
          <Notice message={notice} />
          {deactivateError && <ErrorMessage message={deactivateError} />}

          <form
            onSubmit={addLocation}
            style={{ border: '1px solid var(--color-border)', borderRadius: '4px', padding: '1rem', marginBottom: '1.5rem' }}
          >
            <h2 style={{ fontSize: '1.05rem', marginBottom: '0.75rem' }}>Add a city or station</h2>
            {locationError && <ErrorMessage message={locationError} />}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end' }}>
              <div style={{ flex: '1 1 180px' }}>
                <label htmlFor="loc-name">Name</label>
                <input
                  id="loc-name"
                  value={locationForm.name}
                  onChange={(event) => setLocationForm((form) => ({ ...form, name: event.target.value }))}
                  required
                />
              </div>
              <div style={{ flex: '1 1 140px' }}>
                <label htmlFor="loc-kind">Kind</label>
                <select
                  id="loc-kind"
                  value={locationForm.kind}
                  onChange={(event) => setLocationForm((form) => ({ ...form, kind: event.target.value }))}
                >
                  <option value="city">City</option>
                  <option value="station">Station</option>
                </select>
              </div>
              <div style={{ flex: '1 1 120px' }}>
                <label htmlFor="loc-code">Code</label>
                <input
                  id="loc-code"
                  value={locationForm.code}
                  maxLength={12}
                  onChange={(event) => setLocationForm((form) => ({ ...form, code: event.target.value }))}
                />
              </div>
              <Button type="submit" disabled={saving}>Add location</Button>
            </div>
          </form>

          <form
            onSubmit={saveRoute}
            style={{ border: '1px solid var(--color-border)', borderRadius: '4px', padding: '1rem', marginBottom: '1.5rem' }}
          >
            <h2 style={{ fontSize: '1.05rem', marginBottom: '0.75rem' }}>
              {editingId ? 'Edit route' : 'Add a route'}
            </h2>
            {routeError && <ErrorMessage message={routeError} />}
            {locationsError && <ErrorMessage message={locationsError} onRetry={loadLocations} />}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end' }}>
              <div style={{ flex: '1 1 160px' }}>
                <label htmlFor="route-origin">Origin</label>
                <select
                  id="route-origin"
                  value={routeForm.origin}
                  onChange={(event) => setRouteForm((form) => ({ ...form, origin: event.target.value }))}
                  required
                >
                  <option value="">{`Select a ${placeLabel}`}</option>
                  {placeOptions.map((location) => (
                    <option key={`origin-${location.id}`} value={location.name}>
                      {location.name}
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ flex: '1 1 160px' }}>
                <label htmlFor="route-destination">Destination</label>
                <select
                  id="route-destination"
                  value={routeForm.destination}
                  onChange={(event) => setRouteForm((form) => ({ ...form, destination: event.target.value }))}
                  required
                >
                  <option value="">{`Select a ${placeLabel}`}</option>
                  {placeOptions.map((location) => (
                    <option key={`destination-${location.id}`} value={location.name}>
                      {location.name}
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ flex: '1 1 120px' }}>
                <label htmlFor="route-distance">Distance (km)</label>
                <input
                  id="route-distance"
                  type="number"
                  min="1"
                  value={routeForm.distance_km}
                  onChange={(event) => setRouteForm((form) => ({ ...form, distance_km: event.target.value }))}
                  required
                />
              </div>
              <div style={{ flex: '1 1 120px' }}>
                <label htmlFor="route-mode">Mode</label>
                <select
                  id="route-mode"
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
                >
                  <option value="bus">Bus</option>
                  <option value="train">Train</option>
                </select>
              </div>
              <Button type="submit" disabled={saving}>{editingId ? 'Save route' : 'Add route'}</Button>
              {editingId && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setEditingId(null);
                    setRouteForm(EMPTY_ROUTE);
                    setRouteError('');
                  }}
                >
                  Cancel edit
                </Button>
              )}
            </div>
          </form>

          {error && <ErrorMessage message={error} onRetry={load} />}
          <LoadingBlock active={loading} />
          {!loading && !error && items.length === 0 && <EmptyState message="No routes yet." />}
          {!loading && items.length > 0 && (
            <div style={{ overflowX: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
                <span style={{ color: 'var(--color-muted)' }}>
                  {selected.length === 0 ? 'Select routes to delete them.' : `${selected.length} selected`}
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={selected.length === 0 || saving}
                  onClick={() => setConfirmDelete(true)}
                >
                  Delete selected
                </Button>
              </div>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left', padding: '0.5rem', borderBottom: '1px solid var(--color-border)' }}>
                      <input
                        type="checkbox"
                        aria-label="Select all routes on this page"
                        checked={pageSelected}
                        onChange={togglePage}
                      />
                    </th>
                    {['Origin', 'Destination', 'Km', 'Mode', 'Status', ''].map((heading) => (
                      <th key={heading} style={{ textAlign: 'left', padding: '0.5rem', borderBottom: '1px solid var(--color-border)' }}>
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((route) => (
                    <tr key={route.id}>
                      <td style={{ padding: '0.5rem' }}>
                        <input
                          type="checkbox"
                          aria-label={`Select ${route.origin} to ${route.destination}`}
                          checked={selected.some((item) => item.id === route.id)}
                          onChange={() => toggleSelected(route)}
                        />
                      </td>
                      <td style={{ padding: '0.5rem' }}>{route.origin}</td>
                      <td style={{ padding: '0.5rem' }}>{route.destination}</td>
                      <td style={{ padding: '0.5rem' }}>{route.distance_km}</td>
                      <td style={{ padding: '0.5rem' }}>{route.mode}</td>
                      <td style={{ padding: '0.5rem' }}>
                        <StatusBadge>{route.is_active ? 'active' : 'inactive'}</StatusBadge>
                      </td>
                      <td style={{ padding: '0.5rem', whiteSpace: 'nowrap' }}>
                        <Button
                          type="button"
                          variant="secondary"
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
                        </Button>{' '}
                        {route.is_active ? (
                          <Button type="button" variant="secondary" onClick={() => setPending(route)}>
                            Deactivate
                          </Button>
                        ) : (
                          <Button type="button" variant="secondary" disabled={saving} onClick={() => activate(route)}>
                            Activate
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pagination
                page={data.page || page}
                total={data.total || 0}
                limit={data.limit || PAGE_SIZE}
                onPageChange={(nextPage) => {
                  const params = new URLSearchParams();
                  if (nextPage > 1) params.set('page', String(nextPage));
                  setSearchParams(params);
                }}
              />
            </div>
          )}
        </PageContainer>
      </main>
      <ConfirmDialog
        open={Boolean(pending)}
        title="Deactivate this route?"
        message={
          pending
            ? `${pending.origin} → ${pending.destination} will be hidden from new trips. This is rejected if a future trip still uses it.`
            : ''
        }
        confirmLabel="Deactivate"
        busy={saving}
        onConfirm={deactivate}
        onCancel={() => setPending(null)}
      />
      <ConfirmDialog
        open={confirmDelete}
        title="Delete the selected routes?"
        message={
          selected.length
            ? `${selected.map((route) => `${route.origin} → ${route.destination}`).join(', ')}. This removes the route permanently. A route that still has trips is kept.`
            : ''
        }
        confirmLabel="Delete"
        busy={saving}
        onConfirm={removeSelected}
        onCancel={() => setConfirmDelete(false)}
      />
      <ConfirmDialog
        open={Boolean(blocked)}
        alert
        title={blocked?.title || 'This cannot be done'}
        message={blocked?.message || ''}
        confirmLabel="OK"
        onCancel={() => setBlocked(null)}
      />
    </>
  );
}

import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../../components/layout/Navbar';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingBlock from '../../components/common/LoadingBlock';
import { adminService } from '../../services/adminService';
import { toIso } from '../../utils/format';

const PATTERNS = ['2+2', '2+3', '2+1', '1+1', 'sequence'];
const SEATS_PER_ROW = { '2+2': 4, '2+3': 5, '2+1': 3, '1+1': 2 };

const emptyCoach = () => ({ coach: '', seats: '', vehicle_class: '' });

export default function TripFormPage() {
  const navigate = useNavigate();
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [layoutKind, setLayoutKind] = useState('pattern');
  const [pattern, setPattern] = useState('2+2');
  const [rows, setRows] = useState('');
  const [coaches, setCoaches] = useState([emptyCoach()]);

  useEffect(() => {
    adminService
      .listRoutes({ page: 1, limit: 100 })
      .then((page) => setRoutes((page.items || []).filter((route) => route.is_active)))
      .catch((err) => setError(err.message || 'Could not load routes.'))
      .finally(() => setLoading(false));
  }, []);

  const expectedSeats = () => {
    if (layoutKind === 'coaches') {
      return coaches.reduce((sum, coach) => sum + (Number(coach.seats) || 0), 0);
    }
    if (pattern === 'sequence' || !rows) return null;
    return Number(rows) * (SEATS_PER_ROW[pattern] || 0);
  };

  const submit = async (event) => {
    event.preventDefault();
    setFormError('');
    const form = new FormData(event.currentTarget);
    const departure = toIso(form.get('departure_time'));
    const arrival = toIso(form.get('arrival_time'));
    if (!departure || !arrival) {
      setFormError('Enter a departure and an arrival time.');
      return;
    }
    const seatLayout = layoutKind === 'coaches'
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
    setSaving(true);
    try {
      const created = await adminService.createTrip({
        route_id: form.get('route_id'),
        mode: form.get('mode'),
        vehicle_class: String(form.get('vehicle_class') || '').trim(),
        departure_time: departure,
        arrival_time: arrival,
        price: Number(form.get('price')),
        total_seats: Number(form.get('total_seats')),
        seat_layout: seatLayout,
      });
      navigate(`/admin/trips/${created.id}`, { state: { trip: created } });
    } catch (err) {
      setFormError(err.message || 'Could not create the trip.');
    } finally {
      setSaving(false);
    }
  };

  const hint = expectedSeats();

  return (
    <>
      <Navbar />
      <main style={{ flex: 1, paddingTop: '2rem', paddingBottom: '2rem' }}>
        <PageContainer>
          <Link to="/admin/trips" style={{ color: 'var(--color-muted)', fontSize: '0.9rem' }}>← Trips</Link>
          <h1 style={{ fontSize: '1.5rem', margin: '0.75rem 0 1rem' }}>New trip</h1>
          {error && <ErrorMessage message={error} />}
          <LoadingBlock active={loading} />
          {!loading && !error && (
            <form onSubmit={submit} style={{ maxWidth: '640px', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {formError && <ErrorMessage message={formError} />}
              <div>
                <label htmlFor="create-route">Route</label>
                <select id="create-route" name="route_id" required defaultValue="">
                  <option value="" disabled>Choose a route</option>
                  {routes.map((route) => (
                    <option key={route.id} value={route.id}>
                      {route.origin} → {route.destination} ({route.mode})
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 140px' }}>
                  <label htmlFor="create-mode">Mode</label>
                  <select id="create-mode" name="mode" defaultValue="bus">
                    <option value="bus">Bus</option>
                    <option value="train">Train</option>
                  </select>
                </div>
                <div style={{ flex: '1 1 160px' }}>
                  <label htmlFor="create-class">Vehicle class</label>
                  <input id="create-class" name="vehicle_class" defaultValue="seater" maxLength={20} required />
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 200px' }}>
                  <label htmlFor="create-departure">Departure</label>
                  <input id="create-departure" name="departure_time" type="datetime-local" required />
                </div>
                <div style={{ flex: '1 1 200px' }}>
                  <label htmlFor="create-arrival">Arrival</label>
                  <input id="create-arrival" name="arrival_time" type="datetime-local" required />
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 140px' }}>
                  <label htmlFor="create-price">Price</label>
                  <input id="create-price" name="price" type="number" min="1" step="0.01" required />
                </div>
                <div style={{ flex: '1 1 140px' }}>
                  <label htmlFor="create-seats">Total seats</label>
                  <input id="create-seats" name="total_seats" type="number" min="1" max="2000" required />
                </div>
              </div>
              <fieldset style={{ border: '1px solid var(--color-border)', borderRadius: '4px', padding: '0.75rem' }}>
                <legend>Seat layout</legend>
                <div style={{ display: 'flex', gap: '1rem', marginBottom: '0.75rem' }}>
                  <label>
                    <input type="radio" checked={layoutKind === 'pattern'} onChange={() => setLayoutKind('pattern')} /> Pattern
                  </label>
                  <label>
                    <input type="radio" checked={layoutKind === 'coaches'} onChange={() => setLayoutKind('coaches')} /> Coaches
                  </label>
                </div>
                {layoutKind === 'pattern' ? (
                  <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <div>
                      <label htmlFor="layout-pattern">Pattern</label>
                      <select id="layout-pattern" value={pattern} onChange={(event) => setPattern(event.target.value)}>
                        {PATTERNS.map((item) => (
                          <option key={item} value={item}>{item}</option>
                        ))}
                      </select>
                    </div>
                    {pattern !== 'sequence' && (
                      <div>
                        <label htmlFor="layout-rows">Rows</label>
                        <input id="layout-rows" type="number" min="1" value={rows} onChange={(event) => setRows(event.target.value)} />
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {coaches.map((coach, index) => (
                      <div key={index} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <input
                          aria-label={`Coach ${index + 1} code`}
                          placeholder="S1"
                          value={coach.coach}
                          onChange={(event) => {
                            const next = [...coaches];
                            next[index] = { ...coach, coach: event.target.value };
                            setCoaches(next);
                          }}
                        />
                        <input
                          aria-label={`Coach ${index + 1} seats`}
                          type="number"
                          min="1"
                          placeholder="Seats"
                          value={coach.seats}
                          onChange={(event) => {
                            const next = [...coaches];
                            next[index] = { ...coach, seats: event.target.value };
                            setCoaches(next);
                          }}
                        />
                        <input
                          aria-label={`Coach ${index + 1} class`}
                          placeholder="Class"
                          value={coach.vehicle_class}
                          onChange={(event) => {
                            const next = [...coaches];
                            next[index] = { ...coach, vehicle_class: event.target.value };
                            setCoaches(next);
                          }}
                        />
                      </div>
                    ))}
                    <Button type="button" variant="secondary" onClick={() => setCoaches([...coaches, emptyCoach()])}>
                      Add coach
                    </Button>
                  </div>
                )}
                {hint != null && (
                  <p style={{ color: 'var(--color-muted)', marginTop: '0.75rem' }}>
                    This layout produces {hint} seats. Total seats must match.
                  </p>
                )}
              </fieldset>
              <Button type="submit" disabled={saving || routes.length === 0}>
                {saving ? 'Creating…' : 'Create trip'}
              </Button>
            </form>
          )}
        </PageContainer>
      </main>
    </>
  );
}

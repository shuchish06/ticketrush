import React, { useState, useEffect } from 'react';
import Button from '../common/Button';

const formStyle = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '0.75rem',
  alignItems: 'flex-end',
  backgroundColor: 'var(--color-surface)',
  border: '1px solid var(--color-border)',
  borderRadius: '4px',
  padding: '1rem',
  marginBottom: '1.5rem',
};

const fieldStyle = {
  display: 'flex',
  flexDirection: 'column',
  flex: '1 1 160px',
  minWidth: '130px',
};

const btnGroupStyle = {
  display: 'flex',
  gap: '0.5rem',
  alignItems: 'flex-end',
  flex: '0 0 auto',
};

const EMPTY = {
  origin: '',
  destination: '',
  date: '',
  mode: '',
  min_price: '',
  max_price: '',
  sort: '',
};

export default function TripFilters({ filters, onFilterChange }) {
  const [local, setLocal] = useState({ ...EMPTY, ...filters });

  useEffect(() => {
    setLocal({
      origin: filters.origin || '',
      destination: filters.destination || '',
      date: filters.date || '',
      mode: filters.mode || '',
      min_price: filters.min_price || '',
      max_price: filters.max_price || '',
      sort: filters.sort || '',
    });
  }, [
    filters.origin,
    filters.destination,
    filters.date,
    filters.mode,
    filters.min_price,
    filters.max_price,
    filters.sort,
  ]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onFilterChange(local);
  };

  const handleClear = () => {
    setLocal(EMPTY);
    onFilterChange(EMPTY);
  };

  const setField = (key) => (e) => {
    setLocal((prev) => ({ ...prev, [key]: e.target.value }));
  };

  return (
    <form onSubmit={handleSubmit} style={formStyle}>
      <div style={fieldStyle}>
        <label htmlFor="filter-origin">Origin</label>
        <input
          id="filter-origin"
          type="text"
          placeholder="e.g. Mumbai"
          value={local.origin}
          onChange={setField('origin')}
        />
      </div>
      <div style={fieldStyle}>
        <label htmlFor="filter-destination">Destination</label>
        <input
          id="filter-destination"
          type="text"
          placeholder="e.g. Pune"
          value={local.destination}
          onChange={setField('destination')}
        />
      </div>
      <div style={fieldStyle}>
        <label htmlFor="filter-date">Date</label>
        <input id="filter-date" type="date" value={local.date} onChange={setField('date')} />
      </div>
      <div style={fieldStyle}>
        <label htmlFor="filter-mode">Mode</label>
        <select id="filter-mode" value={local.mode} onChange={setField('mode')}>
          <option value="">All</option>
          <option value="bus">Bus</option>
          <option value="train">Train</option>
        </select>
      </div>
      <div style={fieldStyle}>
        <label htmlFor="filter-min-price">Min price</label>
        <input
          id="filter-min-price"
          type="number"
          min="0"
          step="1"
          placeholder="0"
          value={local.min_price}
          onChange={setField('min_price')}
        />
      </div>
      <div style={fieldStyle}>
        <label htmlFor="filter-max-price">Max price</label>
        <input
          id="filter-max-price"
          type="number"
          min="0"
          step="1"
          placeholder="Any"
          value={local.max_price}
          onChange={setField('max_price')}
        />
      </div>
      <div style={fieldStyle}>
        <label htmlFor="filter-sort">Sort</label>
        <select id="filter-sort" value={local.sort} onChange={setField('sort')}>
          <option value="">Departure</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
          <option value="mode_asc">Mode: bus then train</option>
          <option value="mode_desc">Mode: train then bus</option>
          <option value="departure_asc">Departure: earliest</option>
        </select>
      </div>
      <div style={btnGroupStyle}>
        <Button type="submit">Search</Button>
        <Button type="button" variant="secondary" onClick={handleClear}>
          Clear
        </Button>
      </div>
    </form>
  );
}

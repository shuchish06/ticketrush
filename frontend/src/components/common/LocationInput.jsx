import React, { useEffect, useState } from 'react';
import { locationService } from '../../services/locationService';

const listStyle = {
  position: 'absolute',
  zIndex: 5,
  left: 0,
  right: 0,
  top: '100%',
  margin: 0,
  padding: 0,
  listStyle: 'none',
  backgroundColor: 'var(--color-bg)',
  border: '1px solid var(--color-border)',
  borderRadius: '4px',
  maxHeight: '220px',
  overflowY: 'auto',
};

export default function LocationInput({ id, label, value, onChange, placeholder, kind = '' }) {
  const [options, setOptions] = useState([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const handle = setTimeout(async () => {
      try {
        const rows = await locationService.search(value, kind);
        if (active) setOptions(Array.isArray(rows) ? rows : []);
      } catch {
        if (active) setOptions([]);
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(handle);
    };
  }, [value, kind]);

  return (
    <div style={{ position: 'relative' }}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="text"
        placeholder={placeholder}
        value={value}
        autoComplete="off"
        onChange={(event) => {
          onChange(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      {open && options.length > 0 && (
        <ul role="listbox" style={listStyle}>
          {options.map((option) => (
            <li key={option.id}>
              <button
                type="button"
                onMouseDown={(event) => {
                  event.preventDefault();
                  onChange(option.name);
                  setOpen(false);
                }}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  background: 'transparent',
                  border: 'none',
                  padding: '0.45rem 0.75rem',
                  cursor: 'pointer',
                }}
              >
                {option.name}
                {option.code ? ` (${option.code})` : ''} · {option.kind}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
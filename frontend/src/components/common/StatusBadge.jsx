import React from 'react';

export default function StatusBadge({ children }) {
  return (
    <span
      style={{
        display: 'inline-block',
        backgroundColor: 'var(--color-surface)',
        border: '1px solid var(--color-border)',
        borderRadius: '4px',
        padding: '0.1rem 0.45rem',
        fontSize: '0.8rem',
        textTransform: 'capitalize',
        color: 'var(--color-text)',
      }}
    >
      {children}
    </span>
  );
}

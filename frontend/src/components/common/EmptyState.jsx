import React from 'react';

export default function EmptyState({ message }) {
  return (
    <p style={{ color: 'var(--color-muted)', padding: '2rem 0' }}>{message}</p>
  );
}

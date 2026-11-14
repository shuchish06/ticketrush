import React from 'react';
import Spinner from './Spinner';
import { useSlowNotice } from '../../hooks/useSlowNotice';

export default function LoadingBlock({ active = true }) {
  const slow = useSlowNotice(active);
  if (!active) return null;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '0.75rem',
        padding: '2rem 0',
      }}
    >
      <Spinner />
      {slow && (
        <p style={{ color: 'var(--color-muted)', fontSize: '0.9rem' }}>
          Server is waking up, please wait
        </p>
      )}
    </div>
  );
}

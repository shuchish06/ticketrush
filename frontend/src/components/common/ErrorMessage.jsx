import React from 'react';
import Button from './Button';

export default function ErrorMessage({ message, onRetry }) {
  if (!message) return null;

  return (
    <div
      role="alert"
      style={{
        backgroundColor: '#FFEBEE',
        border: '1px solid var(--color-error)',
        borderRadius: '4px',
        color: 'var(--color-error)',
        padding: '0.75rem 1rem',
        fontSize: '0.9rem',
        marginBottom: '1rem',
      }}
    >
      <p>{message}</p>
      {onRetry && (
        <div style={{ marginTop: '0.75rem' }}>
          <Button type="button" variant="secondary" onClick={onRetry}>
            Retry
          </Button>
        </div>
      )}
    </div>
  );
}

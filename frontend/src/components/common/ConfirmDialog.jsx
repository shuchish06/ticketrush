import React from 'react';
import Button from './Button';

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  onConfirm,
  onCancel,
  busy = false,
  alert = false,
}) {
  if (!open) return null;

  return (
    <div
      role="presentation"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.4)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
        zIndex: 20,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        style={{
          backgroundColor: 'var(--color-bg)',
          borderRadius: '4px',
          padding: '1.25rem',
          maxWidth: '420px',
          width: '100%',
        }}
      >
        <h2 id="confirm-title" style={{ fontSize: '1.15rem', marginBottom: '0.5rem' }}>
          {title}
        </h2>
        <p style={{ color: 'var(--color-muted)', marginBottom: '1rem', whiteSpace: 'pre-line' }}>{message}</p>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {alert ? (
            <Button onClick={onCancel}>{confirmLabel}</Button>
          ) : (
            <>
              <Button onClick={onConfirm} disabled={busy}>
                {busy ? 'Working…' : confirmLabel}
              </Button>
              <Button variant="secondary" onClick={onCancel} disabled={busy}>
                Cancel
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

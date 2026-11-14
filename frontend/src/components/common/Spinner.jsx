import React from 'react';

const spinnerStyle = {
  width: '2rem',
  height: '2rem',
  borderRadius: '50%',
  border: '3px solid var(--color-border)',
  borderTopColor: 'var(--color-primary)',
  animation: 'spin 0.8s linear infinite',
  display: 'inline-block',
};

const keyframesStyle = `
@keyframes spin {
  to { transform: rotate(360deg); }
}
`;

export default function Spinner() {
  return (
    <>
      <style>{keyframesStyle}</style>
      <div style={spinnerStyle} role="status" aria-label="Loading">
        <span className="sr-only">Loading...</span>
      </div>
    </>
  );
}

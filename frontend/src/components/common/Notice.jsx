import React from 'react';

export default function Notice({ message }) {
  if (!message) return null;
  return (
    <div
      role="status"
      style={{
        backgroundColor: '#E8F5E9',
        border: '1px solid #388E3C',
        borderRadius: '4px',
        color: '#1B5E20',
        padding: '0.75rem 1rem',
        fontSize: '0.9rem',
        marginBottom: '1rem',
      }}
    >
      {message}
    </div>
  );
}

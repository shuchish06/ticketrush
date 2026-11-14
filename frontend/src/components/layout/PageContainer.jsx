import React from 'react';

export default function PageContainer({ children }) {
  return (
    <div
      style={{
        maxWidth: '1000px',
        margin: '0 auto',
        padding: '1rem',
        width: '100%',
      }}
    >
      {children}
    </div>
  );
}

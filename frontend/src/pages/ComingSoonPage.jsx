import React from 'react';
import Navbar from '../components/layout/Navbar';
import PageContainer from '../components/layout/PageContainer';

export default function ComingSoonPage({ title }) {
  return (
    <>
      <Navbar />
      <main style={{ flex: 1, paddingTop: '2rem' }}>
        <PageContainer>
          <h1 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>{title}</h1>
          <p style={{ color: 'var(--color-muted)' }}>This page is added in the next phase.</p>
        </PageContainer>
      </main>
    </>
  );
}

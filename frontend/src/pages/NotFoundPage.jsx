import React from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import PageContainer from '../components/layout/PageContainer';

export default function NotFoundPage() {
  return (
    <>
      <Navbar />
      <main style={{ flex: 1 }}>
        <PageContainer>
          <div
            style={{
              textAlign: 'center',
              padding: '4rem 1rem',
            }}
          >
            <h1
              style={{
                fontSize: '3rem',
                fontWeight: '700',
                color: 'var(--color-primary)',
                marginBottom: '0.5rem',
              }}
            >
              404
            </h1>
            <p
              style={{
                fontSize: '1.25rem',
                color: 'var(--color-muted)',
                marginBottom: '2rem',
              }}
            >
              Page Not Found
            </p>
            <p style={{ color: 'var(--color-muted)', marginBottom: '1.5rem' }}>
              The page you&apos;re looking for doesn&apos;t exist or has been
              moved.
            </p>
            <Link
              to="/"
              style={{
                color: 'var(--color-primary)',
                fontWeight: '600',
                fontSize: '1rem',
              }}
            >
              ← Back to Home
            </Link>
          </div>
        </PageContainer>
      </main>
    </>
  );
}

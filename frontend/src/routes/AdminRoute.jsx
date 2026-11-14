import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import Spinner from '../components/common/Spinner';
import Navbar from '../components/layout/Navbar';
import PageContainer from '../components/layout/PageContainer';

export default function AdminRoute({ children }) {
  const { user, profile, profileState, loading } = useAuth();
  const location = useLocation();

  if (loading || profileState === 'loading') {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
        <Spinner />
      </div>
    );
  }

  if (!user) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }

  if (profileState === 'error' || !profile) {
    return (
      <>
        <Navbar />
        <main style={{ flex: 1 }}>
          <PageContainer>
            <h1 style={{ fontSize: '1.5rem', margin: '2rem 0 0.5rem' }}>Could not load your account</h1>
            <p style={{ color: 'var(--color-muted)' }}>
              Sign in again. A disabled account cannot open admin pages.
            </p>
          </PageContainer>
        </main>
      </>
    );
  }

  if (profile.role !== 'admin') {
    return (
      <>
        <Navbar />
        <main style={{ flex: 1 }}>
          <PageContainer>
            <h1 style={{ fontSize: '1.5rem', margin: '2rem 0 0.5rem' }}>You don&apos;t have access</h1>
            <p style={{ color: 'var(--color-muted)' }}>This page is for admins.</p>
          </PageContainer>
        </main>
      </>
    );
  }

  return children;
}

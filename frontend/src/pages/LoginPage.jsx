import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { safeNext } from '../utils/format';
import Navbar from '../components/layout/Navbar';
import PageContainer from '../components/layout/PageContainer';
import Button from '../components/common/Button';
import ErrorMessage from '../components/common/ErrorMessage';
import { useAuth } from '../hooks/useAuth';
import YatraGoLogo from '../components/brand/YatraGoLogo';
import '../styles/auth.css';

const formCardStyle = {
  maxWidth: '420px',
  margin: '2rem auto',
  backgroundColor: 'var(--color-bg)',
  border: '1px solid var(--color-border)',
  borderRadius: '4px',
  padding: '2rem',
};

const fieldStyle = {
  marginBottom: '1rem',
};

export default function LoginPage() {
  const { user, profile, login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = safeNext(searchParams.get('next'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user && profile) {
      const fallback = profile.role === 'admin' ? '/admin' : '/';
      navigate(nextPath || fallback, { replace: true });
    }
  }, [user, profile, navigate, nextPath]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const me = await login(email, password);
      const fallback = me?.role === 'admin' ? '/admin' : '/';
      navigate(nextPath || fallback);
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Navbar />
      <main
        className="auth-page"
        style={{
          flex: 1,
          backgroundColor: '#f6fbf9',
          backgroundImage: 'linear-gradient(180deg, #c7efe8 0%, #dff4ef 22%, #f6fbf9 58%)',
          backgroundAttachment: 'fixed',
        }}
      >
        <img className="auth-page__deer" src="/login/barasingha.svg" alt="" />
        <div className="auth-page__content">
        <PageContainer>
          <div style={formCardStyle}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.5rem' }}>
              <YatraGoLogo size="auth" />
            </div>
            <h1
              style={{
                fontSize: '1.5rem',
                fontWeight: '700',
                marginBottom: '1.5rem',
                color: 'var(--color-text)',
              }}
            >
              Log In
            </h1>

            <ErrorMessage message={error} />

            <form onSubmit={handleSubmit}>
              <div style={fieldStyle}>
                <label htmlFor="login-email">Email</label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div style={fieldStyle}>
                <label htmlFor="login-password">Password</label>
                <input
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Logging in…' : 'Log In'}
              </Button>
            </form>

            <p
              style={{
                marginTop: '1.25rem',
                fontSize: '0.9rem',
                color: 'var(--color-muted)',
              }}
            >
              Don&apos;t have an account?{' '}
              <Link to="/signup">Sign up</Link>
            </p>
          </div>
        </PageContainer>
        </div>
      </main>
    </>
  );
}

import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import { safeNext } from '../utils/format';
import Navbar from '../components/layout/Navbar';
import PageContainer from '../components/layout/PageContainer';
import Button from '../components/common/Button';
import ErrorMessage from '../components/common/ErrorMessage';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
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
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = safeNext(searchParams.get('next'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
      toast.success({
        title: 'Welcome back',
        message: `Signed in as ${me?.display_name || me?.email || 'user'}.`,
      });
      navigate(nextPath || fallback);
    } catch (err) {
      const msg = err.message || 'Login failed. Please check your credentials.';
      setError(msg);
      toast.error({
        title: 'Login failed',
        message: msg,
      });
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
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    style={{ paddingRight: '2.5rem' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    style={{
                      position: 'absolute',
                      right: '0.5rem',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'transparent',
                      border: 'none',
                      padding: '0.25rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--color-muted, #6B7280)',
                    }}
                  >
                    {showPassword ? (
                      <VisibilityOffOutlinedIcon fontSize="small" />
                    ) : (
                      <VisibilityOutlinedIcon fontSize="small" />
                    )}
                  </button>
                </div>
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

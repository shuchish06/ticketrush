import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import ErrorMessage from '../common/ErrorMessage';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../context/ToastContext';

export default function LoginPrompt({ open, onClose }) {
  const { login, signup } = useAuth();
  const toast = useToast();
  const [mode, setMode] = useState('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const firstFieldRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();

  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event) => {
      if (event.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      setMode('login');
      setError('');
      setNotice(null);
      setPassword('');
      return;
    }
    firstFieldRef.current?.focus();
  }, [open, mode]);

  if (!open) return null;

  const showLogin = () => {
    setMode('login');
    setError('');
    setNotice(null);
    setPassword('');
  };

  const showSignup = () => {
    setMode('signup');
    setError('');
    setNotice(null);
    setPassword('');
  };

  const submitLogin = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      setPassword('');
      toast.success({
        title: 'Logged in',
        message: 'You can now proceed with your booking.',
      });
      onCloseRef.current();
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
      toast.error({
        title: 'Login failed',
        message: err.message || 'Please check your credentials.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const submitSignup = async (event) => {
    event.preventDefault();
    setError('');
    setNotice(null);
    setSubmitting(true);
    try {
      const result = await signup(email, password, displayName);
      if (result.status === 'verified') {
        setNotice({
          type: 'info',
          message: result.message || 'User already exists, please log in to your account.',
        });
        toast.info({
          title: 'Account exists',
          message: 'User already exists, please log in to your account.',
        });
      } else if (result.status === 'unverified') {
        setNotice({
          type: 'warning',
          message: result.message || 'Confirmation email already sent, please check your inbox.',
        });
        toast.warning({
          title: 'Check your email',
          message: `Confirmation email already sent to ${email}.`,
        });
      } else if (result.session) {
        setPassword('');
        toast.success({
          title: 'Account ready',
          message: 'Welcome! You can now complete your booking.',
        });
        onCloseRef.current();
      } else {
        setNotice({
          type: 'success',
          message: result.message || 'Check your email to confirm your account.',
        });
        toast.info({
          title: 'Check your email',
          message: `We sent a confirmation link to ${email}.`,
        });
      }
    } catch (err) {
      setError(err.message || 'Signup failed. Please try again.');
      toast.error({
        title: 'Signup failed',
        message: err.message || 'Signup failed. Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const signingUp = mode === 'signup';
  const hideSignupForm = signingUp && notice?.type === 'success';

  return createPortal(
    <div className="login-prompt" onClick={() => onCloseRef.current()}>
      <div
        className="login-prompt__card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" className="login-prompt__close" onClick={() => onCloseRef.current()} aria-label="Close">
          ×
        </button>
        <h2 id={titleId}>{signingUp ? 'Create an account' : 'Log in to continue'}</h2>
        <p className="login-prompt__note">
          Your seats stay selected. Booking starts when you press Continue to pay.
        </p>
        <ErrorMessage message={error} />
        {notice && (
          <div className={`login-prompt__notice login-prompt__notice--${notice.type}`} role="status">
            <p>{notice.message}</p>
            {notice.type === 'info' && (
              <button type="button" className="login-prompt__text" onClick={showLogin}>
                Log in
              </button>
            )}
          </div>
        )}
        {signingUp && !hideSignupForm && (
          <form onSubmit={submitSignup}>
            <label htmlFor="prompt-name">Display name</label>
            <input
              ref={firstFieldRef}
              id="prompt-name"
              type="text"
              required
              autoComplete="name"
              value={displayName}
              placeholder="Your name"
              onChange={(event) => setDisplayName(event.target.value)}
            />
            <label htmlFor="prompt-email">Email</label>
            <input
              id="prompt-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <label htmlFor="prompt-password">Password</label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input
                id="prompt-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="new-password"
                minLength={6}
                placeholder="At least 6 characters"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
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
            <button type="submit" className="login-prompt__submit" disabled={submitting}>
              {submitting ? 'Signing up…' : 'Sign up'}
            </button>
          </form>
        )}
        {!signingUp && (
          <form onSubmit={submitLogin}>
            <label htmlFor="prompt-email">Email</label>
            <input
              ref={firstFieldRef}
              id="prompt-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <label htmlFor="prompt-password">Password</label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input
                id="prompt-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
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
            <button type="submit" className="login-prompt__submit" disabled={submitting}>
              {submitting ? 'Logging in…' : 'Log in'}
            </button>
          </form>
        )}
        <p className="login-prompt__switch">
          {signingUp ? (
            <>
              Already have an account?{' '}
              <button type="button" className="login-prompt__text" onClick={showLogin}>
                Log in
              </button>
            </>
          ) : (
            <>
              Don&apos;t have an account?{' '}
              <button type="button" className="login-prompt__text" onClick={showSignup}>
                Sign up
              </button>
            </>
          )}
        </p>
      </div>
    </div>,
    document.body
  );
}

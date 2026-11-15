import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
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

const noticeBoxStyle = (type) => {
  if (type === 'success') {
    return {
      backgroundColor: '#E8F5E9',
      border: '1px solid #388E3C',
      borderRadius: '4px',
      padding: '0.85rem 1rem',
      color: '#1B5E20',
      fontSize: '0.95rem',
      marginBottom: '1rem',
    };
  }
  if (type === 'warning') {
    return {
      backgroundColor: '#FFF3E0',
      border: '1px solid #FB8C00',
      borderRadius: '4px',
      padding: '0.85rem 1rem',
      color: '#E65100',
      fontSize: '0.95rem',
      marginBottom: '1rem',
    };
  }
  // info / existing user
  return {
    backgroundColor: '#E3F2FD',
    border: '1px solid #1E88E5',
    borderRadius: '4px',
    padding: '0.85rem 1rem',
    color: '#0D47A1',
    fontSize: '0.95rem',
    marginBottom: '1rem',
  };
};

export default function SignupPage() {
  const { signup } = useAuth();
  const toast = useToast();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(null); // { type, message, linkToLogin }
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice(null);
    setSubmitting(true);

    try {
      const result = await signup(email, password, displayName);

      if (result.status === 'verified') {
        setNotice({
          type: 'info',
          message: result.message || 'User already exists, please log in to your account.',
          linkToLogin: true,
        });
        toast.info({
          title: 'Account exists',
          message: 'An account already exists for this email. Please log in.',
        });
      } else if (result.status === 'unverified') {
        setNotice({
          type: 'warning',
          message: result.message || 'Confirmation email already sent, please check your inbox.',
          linkToLogin: false,
        });
        toast.warning({
          title: 'Check your email',
          message: `Confirmation already sent to ${email}.`,
          action: {
            label: 'Resend',
            onClick: () => {
              signup(email, password, displayName).then(() => {
                toast.info({
                  title: 'Confirmation resent',
                  message: `Sent a new link to ${email}.`,
                });
              });
            },
          },
        });
      } else if (result.status === 'created') {
        setNotice({
          type: 'success',
          message: result.message || 'Check your email to confirm your account.',
          linkToLogin: false,
        });
        toast.info({
          title: 'Check your email',
          message: `We sent a confirmation link to ${email}.`,
          action: {
            label: 'Resend',
            onClick: () => {
              signup(email, password, displayName).then(() => {
                toast.info({
                  title: 'Confirmation resent',
                  message: `Sent a new link to ${email}.`,
                });
              });
            },
          },
        });
      }
    } catch (err) {
      setError(err.message || 'Signup failed. Please try again.');
      toast.error({
        title: 'Signup failed',
        message: err.message || 'Please check your information and try again.',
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
              Create Account
            </h1>

            <ErrorMessage message={error} />

            {notice && (
              <div style={noticeBoxStyle(notice.type)}>
                <p style={{ margin: 0, fontWeight: '500' }}>{notice.message}</p>
                {notice.linkToLogin && (
                  <p style={{ margin: '0.5rem 0 0 0' }}>
                    <Link to="/login" style={{ color: '#0D47A1', fontWeight: '700' }}>
                      Click here to log in &rarr;
                    </Link>
                  </p>
                )}
              </div>
            )}

            {(!notice || notice.type !== 'success') && (
              <form onSubmit={handleSubmit}>
                <div style={fieldStyle}>
                  <label htmlFor="signup-name">Display Name</label>
                  <input
                    id="signup-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your name"
                  />
                </div>
                <div style={fieldStyle}>
                  <label htmlFor="signup-email">Email</label>
                  <input
                    id="signup-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div style={fieldStyle}>
                  <label htmlFor="signup-password">Password</label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      id="signup-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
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
                  {submitting ? 'Checking…' : 'Sign Up'}
                </Button>
              </form>
            )}

            <p
              style={{
                marginTop: '1.25rem',
                fontSize: '0.9rem',
                color: 'var(--color-muted)',
              }}
            >
              Already have an account?{' '}
              <Link to="/login">Log in</Link>
            </p>
          </div>
        </PageContainer>
        </div>
      </main>
    </>
  );
}

import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';

const navStyle = {
  backgroundColor: 'var(--color-primary)',
  color: '#ffffff',
  padding: '0 1rem',
};

const innerStyle = {
  maxWidth: '1000px',
  margin: '0 auto',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  minHeight: '56px',
  gap: '1rem',
  flexWrap: 'wrap',
  padding: '0.4rem 0',
};

const brandStyle = {
  color: '#ffffff',
  fontWeight: '700',
  fontSize: '1.25rem',
  textDecoration: 'none',
  letterSpacing: '0.5px',
};

const navLinksStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.85rem',
  listStyle: 'none',
  flexWrap: 'wrap',
};

const navLinkStyle = {
  color: '#ffffff',
  textDecoration: 'none',
  fontSize: '0.95rem',
  fontWeight: '500',
};

const logoutBtnStyle = {
  background: 'transparent',
  border: '1px solid rgba(255,255,255,0.6)',
  color: '#ffffff',
  padding: '0.3rem 0.75rem',
  borderRadius: '4px',
  cursor: 'pointer',
  fontSize: '0.95rem',
  fontWeight: '500',
};

const PASSENGER_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/bookings', label: 'My Bookings' },
  { to: '/profile', label: 'Profile' },
];

const ADMIN_LINKS = [
  { to: '/admin', label: 'Admin Dashboard' },
  { to: '/admin/routes', label: 'Routes' },
  { to: '/admin/trips', label: 'Trips' },
  { to: '/admin/bookings', label: 'Bookings' },
  { to: '/admin/users', label: 'Users' },
];

export default function Navbar() {
  const { user, profile, logout } = useAuth();
  const navigate = useNavigate();
  const links = profile?.role === 'admin' ? ADMIN_LINKS : user ? PASSENGER_LINKS : [];

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/');
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  return (
    <nav style={navStyle}>
      <div style={innerStyle}>
        <Link to="/" style={brandStyle}>
          YatraGo
        </Link>
        <ul style={navLinksStyle}>
          {!user && (
            <li>
              <Link to="/trips" style={navLinkStyle}>
                Trips
              </Link>
            </li>
          )}
          {links.map((link) => (
            <li key={link.to}>
              <Link to={link.to} style={navLinkStyle}>
                {link.label}
              </Link>
            </li>
          ))}
          {user ? (
            <li>
              <button type="button" onClick={handleLogout} style={logoutBtnStyle}>
                Logout
              </button>
            </li>
          ) : (
            <>
              <li>
                <Link to="/login" style={navLinkStyle}>
                  Log In
                </Link>
              </li>
              <li>
                <Link
                  to="/signup"
                  style={{
                    ...navLinkStyle,
                    border: '1px solid rgba(255,255,255,0.6)',
                    padding: '0.3rem 0.75rem',
                    borderRadius: '4px',
                  }}
                >
                  Sign Up
                </Link>
              </li>
            </>
          )}
        </ul>
      </div>
    </nav>
  );
}

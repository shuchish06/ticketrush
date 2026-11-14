import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import YatraGoLogo from '../brand/YatraGoLogo';
import '../../styles/nav.css';

const ADMIN_LINKS = [
  { to: '/admin', label: 'Admin' },
  { to: '/admin/routes', label: 'Routes' },
  { to: '/admin/trips', label: 'Trips' },
  { to: '/admin/bookings', label: 'Bookings' },
  { to: '/admin/users', label: 'Users' },
];

function accountLetter(profile, user) {
  const email = profile?.email || user?.email || '';
  const letter = email.trim().charAt(0);
  return letter ? letter.toUpperCase() : 'Y';
}

export default function Navbar({ variant = 'bar' }) {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const isAdmin = profile?.role === 'admin';

  return (
    <nav className={`site-nav site-nav--${variant}`} aria-label="Main">
      <div className="site-nav__inner">
        <YatraGoLogo size="nav" className="site-nav__logo" />
        <ul className="site-nav__links">
          {isAdmin &&
            ADMIN_LINKS.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  end={link.to === '/admin'}
                  className={({ isActive }) =>
                    isActive ? 'site-nav__link site-nav__link--active' : 'site-nav__link'
                  }
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
        </ul>
        <div className="site-nav__account">
          {user ? (
            <button
              type="button"
              className="site-nav__letter"
              aria-label={`Profile, ${accountLetter(profile, user)}`}
              onClick={() => navigate('/profile')}
            >
              {accountLetter(profile, user)}
            </button>
          ) : (
            <p className="site-nav__auth">
              <Link to="/login">Login</Link>
              <span aria-hidden="true">/</span>
              <Link to="/signup">Sign up</Link>
            </p>
          )}
        </div>
      </div>
    </nav>
  );
}

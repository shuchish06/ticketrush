import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import '../../styles/nav.css';

const ADMIN_LINKS = [
  { to: '/admin', label: 'Admin' },
  { to: '/admin/routes', label: 'Routes' },
  { to: '/admin/trips', label: 'Trips' },
  { to: '/admin/bookings', label: 'Bookings' },
  { to: '/admin/users', label: 'Users' },
];

export default function Navbar({ variant = 'bar' }) {
  const { user, profile, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const accountRef = useRef(null);
  const isAdmin = profile?.role === 'admin';

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onPointer = (event) => {
      if (accountRef.current && !accountRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointer);
    return () => document.removeEventListener('mousedown', onPointer);
  }, [menuOpen]);

  const handleLogout = async () => {
    setMenuOpen(false);
    try {
      await logout();
      navigate('/');
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const onAvatarClick = () => {
    if (!user) {
      navigate('/login');
      return;
    }
    setMenuOpen((open) => !open);
  };

  return (
    <nav className={`site-nav site-nav--${variant}`} aria-label="Main">
      <div className="site-nav__inner">
        <Link to="/" className="site-nav__logo" aria-label="YatraGo home">
          <img src="/brand/logo.png" alt="YatraGo" />
        </Link>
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
        <div className="site-nav__account" ref={accountRef}>
          <button
            type="button"
            className="site-nav__avatar"
            aria-label={user ? 'Account menu' : 'Log in'}
            aria-expanded={user ? menuOpen : undefined}
            onClick={onAvatarClick}
          >
            <img src="/brand/avatar.png" alt="" />
          </button>
          {user && menuOpen && (
            <ul className="site-nav__menu">
              <li>
                <Link to="/profile" onClick={() => setMenuOpen(false)}>
                  Profile
                </Link>
              </li>
              <li>
                <button type="button" onClick={handleLogout}>
                  Logout
                </button>
              </li>
            </ul>
          )}
        </div>
      </div>
    </nav>
  );
}

import React from 'react';
import { Link } from 'react-router-dom';
import '../../styles/yatrago-logo.css';

export default function YatraGoLogo({ size = 'nav', variant, className = '' }) {
  const classes = [
    'logo',
    size === 'auth' ? 'logo--auth' : 'logo--nav',
    variant === 'on-dark' ? 'logo--on-dark' : '',
    variant === 'mono' ? 'logo--mono' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Link to="/" className={classes} aria-label="YatraGo home">
      <svg className="logo__mark" viewBox="10 8 52 66" aria-hidden="true" focusable="false">
        <path className="logo__route logo__route--left" d="M16 14 C16 36 36 38 36 54" />
        <path className="logo__route logo__route--right" d="M56 14 C56 36 36 38 36 54" />
        <circle className="logo__dot" cx="36" cy="66" r="6" />
      </svg>
      <span className="logo__word">
        yatra<span className="logo__go">go</span>
      </span>
    </Link>
  );
}

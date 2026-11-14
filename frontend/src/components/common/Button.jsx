import React from 'react';

const buttonStyles = {
  base: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0.5rem 1.25rem',
    border: 'none',
    borderRadius: '4px',
    fontSize: '1rem',
    fontWeight: '500',
    cursor: 'pointer',
    lineHeight: '1.5',
    transition: 'none',
  },
  primary: {
    backgroundColor: 'var(--color-primary)',
    color: '#ffffff',
    border: '1px solid var(--color-primary)',
  },
  primaryHover: {
    backgroundColor: 'var(--color-primary-dark)',
  },
  secondary: {
    backgroundColor: '#ffffff',
    color: 'var(--color-primary)',
    border: '1px solid var(--color-primary)',
  },
  disabled: {
    backgroundColor: 'var(--color-border)',
    color: 'var(--color-muted)',
    border: '1px solid var(--color-border)',
    cursor: 'not-allowed',
  },
};

export default function Button({
  children,
  onClick,
  type = 'button',
  disabled = false,
  variant = 'primary',
}) {
  const variantStyle =
    disabled
      ? buttonStyles.disabled
      : variant === 'secondary'
      ? buttonStyles.secondary
      : buttonStyles.primary;

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      style={{ ...buttonStyles.base, ...variantStyle }}
    >
      {children}
    </button>
  );
}

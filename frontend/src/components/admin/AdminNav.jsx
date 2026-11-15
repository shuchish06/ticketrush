import React from 'react';
import { NavLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import { useTheme } from '@mui/material/styles';

const LINKS = [
  { to: '/admin', label: 'Admin', end: true },
  { to: '/admin/routes', label: 'Routes' },
  { to: '/admin/trips', label: 'Trips' },
  { to: '/admin/bookings', label: 'Bookings' },
  { to: '/admin/users', label: 'Users' },
];

export default function AdminNav() {
  const theme = useTheme();

  return (
    <Box
      component="nav"
      aria-label="Admin"
      sx={{
        display: 'flex',
        alignItems: 'stretch',
        gap: 0,
        overflowX: 'auto',
        maxWidth: '100%',
        mx: 'auto',
      }}
    >
      {LINKS.map((link) => (
        <Box
          key={link.to}
          component={NavLink}
          to={link.to}
          end={link.end}
          sx={{
            display: 'flex',
            alignItems: 'center',
            height: theme.spacing(9),
            px: 1.75,
            typography: 'button',
            fontWeight: 500,
            color: 'text.primary',
            textDecoration: 'none',
            borderBottom: '3px solid transparent',
            whiteSpace: 'nowrap',
            '&:hover': { color: 'primary.main' },
            '&.active': {
              color: 'primary.main',
              fontWeight: 600,
              borderBottomColor: 'primary.main',
            },
          }}
        >
          {link.label}
        </Box>
      ))}
    </Box>
  );
}
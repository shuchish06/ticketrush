import React from 'react';
import { useNavigate } from 'react-router-dom';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import IconButton from '@mui/material/IconButton';
import Toolbar from '@mui/material/Toolbar';
import { alpha, useTheme } from '@mui/material/styles';
import { useAuth } from '../../hooks/useAuth';
import YatraGoLogo from '../brand/YatraGoLogo';

function accountLetter(profile, user) {
  const email = profile?.email || user?.email || '';
  const letter = email.trim().charAt(0);
  return letter ? letter.toUpperCase() : 'Y';
}

export default function PassengerAppBar() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const letter = accountLetter(profile, user);

  return (
    <AppBar
      position="static"
      elevation={0}
      sx={{
        bgcolor: alpha(theme.palette.primary.main, 0.14),
        color: 'text.primary',
      }}
    >
      <Container maxWidth="lg" disableGutters sx={{ px: { xs: 3 } }}>
        <Toolbar disableGutters sx={{ minHeight: { xs: 72, sm: 72 }, height: 72, gap: 2 }}>
          <YatraGoLogo size="nav" />
          <Box sx={{ flexGrow: 1 }} />
          {user && (
            <IconButton
              onClick={() => navigate('/profile')}
              aria-label="Account"
              sx={{
                p: 0,
                width: 44,
                height: 44,
                borderRadius: '50%',
                bgcolor: 'secondary.main',
                color: 'secondary.contrastText',
                '&:hover': { bgcolor: 'secondary.dark' },
              }}
            >
              <Box
                component="span"
                sx={{ typography: 'subtitle1', fontWeight: 700, lineHeight: 1 }}
              >
                {letter}
              </Box>
            </IconButton>
          )}
        </Toolbar>
      </Container>
    </AppBar>
  );
}
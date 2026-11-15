import React from 'react';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import IconButton from '@mui/material/IconButton';
import Toolbar from '@mui/material/Toolbar';
import { alpha, useTheme } from '@mui/material/styles';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import YatraGoLogo from '../brand/YatraGoLogo';
import AdminNav from './AdminNav';

function accountLetter(profile, user) {
  const email = profile?.email || user?.email || '';
  const letter = email.trim().charAt(0);
  return letter ? letter.toUpperCase() : 'A';
}

export default function AdminLayout({ children }) {
  const theme = useTheme();
  const navigate = useNavigate();
  const { user, profile } = useAuth();

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <AppBar
        position="static"
        elevation={0}
        sx={{ bgcolor: alpha(theme.palette.primary.main, 0.14), color: 'text.primary' }}
      >
        <Container maxWidth="lg" disableGutters sx={{ px: 3 }}>
          <Toolbar
            disableGutters
            sx={{
              minHeight: theme.spacing(9),
              height: theme.spacing(9),
              display: 'grid',
              gridTemplateColumns: { xs: 'auto 1fr auto', md: '1fr auto 1fr' },
              alignItems: 'center',
              gap: 2,
            }}
          >
            <YatraGoLogo size="nav" />
            <Box sx={{ display: 'flex', justifyContent: 'center', minWidth: 0 }}>
              <AdminNav />
            </Box>
            {user ? (
              <IconButton
                onClick={() => navigate('/profile')}
                aria-label="Account"
                sx={{
                  justifySelf: 'end',
                  p: 0,
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  bgcolor: 'secondary.main',
                  color: 'secondary.contrastText',
                  '&:hover': { bgcolor: 'secondary.dark' },
                }}
              >
                <Box component="span" sx={{ typography: 'subtitle1', fontWeight: 700, lineHeight: 1 }}>
                  {accountLetter(profile, user)}
                </Box>
              </IconButton>
            ) : (
              <Box />
            )}
          </Toolbar>
        </Container>
      </AppBar>
      <Box
        component="main"
        sx={{
          flex: 1,
          bgcolor: 'background.default',
          backgroundImage: `linear-gradient(180deg, ${alpha(theme.palette.primary.main, 0.38)} 0%, ${alpha(theme.palette.primary.main, 0.18)} 22%, ${alpha(theme.palette.primary.main, 0.04)} 58%)`,
          backgroundAttachment: 'fixed',
        }}
      >
        <Container maxWidth="lg" sx={{ py: 5, px: 3, pb: 6 }}>
          {children}
        </Container>
      </Box>
    </Box>
  );
}
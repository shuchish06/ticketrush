import React from 'react';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import { alpha, useTheme } from '@mui/material/styles';
import PassengerAppBar from './PassengerAppBar';

export default function PassengerPageShell({ children }) {
  const theme = useTheme();

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <PassengerAppBar />
      <Box
        component="main"
        sx={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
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
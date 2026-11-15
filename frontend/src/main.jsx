import React from 'react';
import ReactDOM from 'react-dom/client';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import App from './App';
import './styles/yatrago-theme.css';
import './styles/global.css';

const theme = createTheme({
  shape: { borderRadius: 4 },
  palette: {
    primary: { main: '#2F9E8F', contrastText: '#FFFFFF' },
    success: { main: '#2E7D32', contrastText: '#FFFFFF' },
    error: { main: '#B3261E', contrastText: '#FFFFFF' },
    info: { main: '#1E88A8', contrastText: '#FFFFFF' },
    background: { paper: '#FFFFFF', default: '#F6FBF9' },
    secondary: { main: '#F2994A', dark: '#E0842F', contrastText: '#3A2108' },
    text: { primary: '#17302E', secondary: 'rgba(0, 0, 0, 0.6)' },
    divider: 'rgba(0, 0, 0, 0.12)',
  },
  typography: {
    fontFamily: '"Poppins", system-ui, sans-serif',
    body1: { fontSize: '1rem', lineHeight: 1.5, fontWeight: 400 },
    subtitle2: { fontSize: '0.875rem', lineHeight: 1.4, fontWeight: 600 },
    button: { fontWeight: 600, textTransform: 'none' },
  },
  components: {
    MuiTextField: {
      defaultProps: { variant: 'outlined', size: 'medium' },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: ({ theme: current }) => ({
          borderRadius: current.shape.borderRadius * 2,
          backgroundColor: current.palette.background.paper,
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: current.palette.divider,
          },
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: 'rgba(23, 48, 46, 0.4)',
          },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderWidth: 2,
            borderColor: current.palette.primary.main,
          },
          '& .MuiOutlinedInput-input::placeholder': {
            color: current.palette.text.secondary,
            opacity: 1,
          },
        }),
        input: {
          fontWeight: 400,
        },
      },
    },
    MuiSelect: {
      styleOverrides: {
        icon: ({ theme: current }) => ({
          fontSize: 20,
          color: current.palette.action.active,
        }),
      },
    },
    MuiPickersOutlinedInput: {
      styleOverrides: {
        root: ({ theme: current }) => ({
          borderRadius: current.shape.borderRadius * 2,
          backgroundColor: current.palette.background.paper,
          '& .MuiPickersOutlinedInput-notchedOutline': {
            borderColor: current.palette.divider,
          },
          '&:hover .MuiPickersOutlinedInput-notchedOutline': {
            borderColor: 'rgba(23, 48, 46, 0.4)',
          },
          '&.Mui-focused .MuiPickersOutlinedInput-notchedOutline': {
            borderWidth: 2,
            borderColor: current.palette.primary.main,
          },
        }),
      },
    },
    MuiButton: {
      styleOverrides: {
        root: ({ theme: current }) => ({
          textTransform: 'none',
          fontWeight: 600,
          borderRadius: current.shape.borderRadius * 2,
        }),
      },
    },
    MuiCard: {
      styleOverrides: {
        root: ({ theme: current }) => ({
          borderRadius: current.shape.borderRadius * 3,
        }),
      },
    },
    MuiChip: {
      styleOverrides: {
        root: ({ theme: current, ownerState }) => ({
          borderRadius: current.shape.borderRadius * 1.5,
          height: 24,
          ...(ownerState.color === 'default' || !ownerState.color
            ? { color: current.palette.text.secondary, borderColor: current.palette.divider }
            : {}),
        }),
      },
    },
    MuiLink: {
      defaultProps: { underline: 'hover', color: 'primary' },
      styleOverrides: {
        root: { fontWeight: 600 },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: ({ theme: current }) => ({
          minHeight: current.spacing(5.5),
        }),
      },
    },
    MuiPaginationItem: {
      styleOverrides: {
        root: ({ theme: current }) => ({
          minWidth: current.spacing(5.5),
          height: current.spacing(5.5),
        }),
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          borderColor: 'rgba(0, 0, 0, 0.12)',
        },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: ({ theme: current }) => ({
          height: current.spacing(0.5),
          borderRadius: current.shape.borderRadius,
        }),
      },
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ThemeProvider theme={theme}>
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <App />
      </LocalizationProvider>
    </ThemeProvider>
  </React.StrictMode>
);

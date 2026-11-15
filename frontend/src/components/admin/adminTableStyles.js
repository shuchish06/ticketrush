import { alpha } from '@mui/material/styles';

export const tableHeadCellSx = {
  typography: 'caption',
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  color: 'text.secondary',
  bgcolor: (theme) => alpha(theme.palette.primary.main, 0.06),
  py: 1.5,
  px: 2.5,
  borderBottom: 1,
  borderColor: 'divider',
};

export const tableBodyCellSx = {
  py: 1.5,
  px: 2.5,
  borderTop: 1,
  borderColor: 'divider',
  verticalAlign: 'middle',
  typography: 'body2',
};

export const tableRowHoverSx = {
  '&:hover': { bgcolor: 'action.hover' },
};
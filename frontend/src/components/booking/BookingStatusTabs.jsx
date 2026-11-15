import React from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { alpha, useTheme } from '@mui/material/styles';

const TAB_ITEMS = [
  ['upcoming', 'Upcoming'],
  ['past', 'Past'],
  ['cancelled', 'Cancelled'],
];

function TabLabel({ label, count, selected }) {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
      {label}
      <Box
        component="span"
        sx={(theme) => ({
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          minWidth: theme.spacing(2.75),
          height: theme.spacing(2.75),
          px: 0.75,
          borderRadius: `${Number(theme.shape.borderRadius) * 2.75}px`,
          typography: 'caption',
          fontWeight: 600,
          bgcolor: selected
            ? alpha(theme.palette.common.white, 0.22)
            : theme.palette.action.hover,
        })}
      >
        {count ?? 0}
      </Box>
    </Box>
  );
}

export default function BookingStatusTabs({ value, onChange, counts = {} }) {
  const theme = useTheme();

  return (
    <Box
      role="tablist"
      aria-label="Booking status"
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 2,
        mb: 3,
      }}
    >
      {TAB_ITEMS.map(([tabValue, label]) => {
        const selected = value === tabValue;
        return (
          <ButtonBase
            key={tabValue}
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tabValue)}
            sx={{
              minHeight: theme.spacing(5.5),
              height: theme.spacing(5.5),
              px: 2.5,
              py: 0,
              borderRadius: `${Number(theme.shape.borderRadius) * 5.5}px`,
              border: `1px solid ${theme.palette.divider}`,
              typography: 'button',
              fontWeight: selected ? 600 : 500,
              fontFamily: theme.typography.fontFamily,
              bgcolor: selected ? 'primary.main' : 'background.paper',
              color: selected ? 'primary.contrastText' : 'text.primary',
              transition: 'background-color 150ms, border-color 150ms',
              '&:hover': {
                bgcolor: selected ? 'primary.main' : 'action.hover',
              },
            }}
          >
            <TabLabel label={label} count={counts[tabValue]} selected={selected} />
          </ButtonBase>
        );
      })}
    </Box>
  );
}
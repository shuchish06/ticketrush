import React from 'react';
import Chip from '@mui/material/Chip';
import { statusChipProps } from '../../utils/bookingUi';

export default function StatusChip({ state, ...rest }) {
  const { color, label } = statusChipProps(state);
  return <Chip size="small" variant="outlined" color={color} label={label} {...rest} />;
}
import React from 'react';
import Chip from '@mui/material/Chip';
import { statusChipProps } from '../../utils/statusChip';

export default function StatusChip({ state, ...rest }) {
  const { color, label, variant } = statusChipProps(state);
  return <Chip size="small" variant={variant} color={color} label={label} {...rest} />;
}
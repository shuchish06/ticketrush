import React from 'react';
import Chip from '@mui/material/Chip';
import { statusChipProps } from '../../utils/statusChip';

export default function AdminStatusChip({ status, ...rest }) {
  const props = statusChipProps(status);
  return <Chip size="small" variant={props.variant} color={props.color} label={props.label} {...rest} />;
}
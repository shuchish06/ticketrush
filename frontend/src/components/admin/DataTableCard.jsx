import React from 'react';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableContainer from '@mui/material/TableContainer';
import { surfacePaperSx } from '../../theme/surfaceRadius';

export default function DataTableCard({ children, 'aria-label': ariaLabel }) {
  return (
    <Paper variant="outlined" sx={{ ...surfacePaperSx, overflow: 'hidden' }}>
      <TableContainer>
        <Table aria-label={ariaLabel} sx={{ minWidth: (theme) => theme.spacing(80) }}>
          {children}
        </Table>
      </TableContainer>
    </Paper>
  );
}
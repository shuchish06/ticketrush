import React from 'react';
import Box from '@mui/material/Box';
import Pagination from '@mui/material/Pagination';
import Typography from '@mui/material/Typography';
import { PAGE_SIZE } from '../common/Pagination';

export default function TablePaginationBar({ page, total, limit = PAGE_SIZE, onPageChange, itemLabel = '' }) {
  const safeLimit = Math.max(1, Number(limit) || PAGE_SIZE);
  const safeTotal = Math.max(0, Number(total) || 0);
  if (safeTotal === 0) return null;

  const totalPages = Math.max(1, Math.ceil(safeTotal / safeLimit));
  const current = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const start = (current - 1) * safeLimit + 1;
  const end = Math.min(safeTotal, current * safeLimit);

  return (
    <Box
      component="nav"
      aria-label="Table pagination"
      sx={{
        display: 'flex',
        flexDirection: { xs: 'column', sm: 'row' },
        justifyContent: 'space-between',
        alignItems: { xs: 'flex-start', sm: 'center' },
        gap: 2,
        mt: 3,
        width: '100%',
      }}
    >
      <Typography variant="body2" color="text.secondary">
        Showing {start}–{end} of {safeTotal}{itemLabel ? ` ${itemLabel}` : ''}
      </Typography>
      <Pagination
        color="primary"
        shape="rounded"
        page={current}
        count={totalPages}
        onChange={(_, next) => onPageChange(next)}
      />
    </Box>
  );
}
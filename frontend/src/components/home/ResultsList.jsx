import React from 'react';
import DirectionsBusOutlinedIcon from '@mui/icons-material/DirectionsBusOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Pagination from '@mui/material/Pagination';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import ErrorMessage from '../common/ErrorMessage';
import ResultCard from './ResultCard';

export default function ResultsList({
  trips,
  loading,
  error,
  total,
  page,
  limit,
  mode,
  onPageChange,
  onRetry,
  onClearFilters,
}) {
  const safeLimit = Math.max(1, Number(limit) || 1);
  const safeTotal = Math.max(0, Number(total) || 0);
  const totalPages = Math.max(1, Math.ceil(safeTotal / safeLimit));
  const current = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const start = safeTotal === 0 ? 0 : (current - 1) * safeLimit + 1;
  const end = Math.min(safeTotal, current * safeLimit);
  const emptyTitle = mode === 'train' ? 'No trains found' : mode === 'bus' ? 'No buses found' : 'No trips found';

  return (
    <Box className="home-results">
      <Typography variant="h5" component="h2" fontWeight={700} color="text.primary" sx={{ mb: 2 }}>
        Results
      </Typography>
      {error && <ErrorMessage message={error} onRetry={onRetry} />}
      {loading && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {[0, 1, 2].map((item) => (
            <Skeleton
              key={item}
              variant="rounded"
              height={132}
              sx={(theme) => ({ borderRadius: `${theme.shape.borderRadius * 3}px` })}
            />
          ))}
        </Box>
      )}
      {!loading && !error && trips.length === 0 && (
        <Box sx={{ textAlign: 'center', py: 6 }}>
          <DirectionsBusOutlinedIcon sx={{ fontSize: 40, color: 'text.secondary' }} />
          <Typography variant="h6" fontWeight={600} color="text.primary" sx={{ mt: 1 }}>
            {emptyTitle}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Try changing the date or removing filters
          </Typography>
          <Button variant="text" color="primary" onClick={onClearFilters} sx={{ mt: 1 }}>
            Clear filters
          </Button>
        </Box>
      )}
      {!loading && trips.length > 0 && (
        <>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {trips.map((trip) => (
              <ResultCard key={trip.id} trip={trip} />
            ))}
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2, mt: 3 }}>
            <Typography variant="body2" color="text.secondary">
              {`Showing ${start}–${end} of ${safeTotal}`}
            </Typography>
            {totalPages > 1 && (
              <Pagination
                count={totalPages}
                page={current}
                color="primary"
                shape="rounded"
                onChange={(_, nextPage) => {
                  if (nextPage !== current) onPageChange(nextPage);
                }}
              />
            )}
          </Box>
        </>
      )}
    </Box>
  );
}

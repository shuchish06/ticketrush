import React from 'react';
import Button from './Button';

/** Rows shown on each paged list. Five keeps a table short and splits the rest onto later pages. */
export const PAGE_SIZE = 5;

function pageWindow(current, totalPages) {
  const shown = [];
  for (let number = 1; number <= totalPages; number += 1) {
    const nearCurrent = Math.abs(number - current) <= 1;
    if (number === 1 || number === totalPages || nearCurrent) {
      shown.push(number);
    } else if (shown[shown.length - 1] !== 'gap') {
      shown.push('gap');
    }
  }
  return shown;
}

export default function Pagination({ page, total, limit, onPageChange }) {
  const safeLimit = Math.max(1, Number(limit) || 1);
  const safeTotal = Math.max(0, Number(total) || 0);
  if (safeTotal === 0) return null;

  const totalPages = Math.max(1, Math.ceil(safeTotal / safeLimit));
  const current = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const start = (current - 1) * safeLimit + 1;
  const end = Math.min(safeTotal, current * safeLimit);

  return (
    <nav
      aria-label="Pagination"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.75rem',
        marginTop: '1.25rem',
        flexWrap: 'wrap',
      }}
    >
      <span style={{ color: 'var(--color-muted)' }}>
        Showing {start}–{end} of {safeTotal}
      </span>
      <Button variant="secondary" disabled={current <= 1} onClick={() => onPageChange(current - 1)}>
        Previous
      </Button>
      {pageWindow(current, totalPages).map((entry, index) =>
        entry === 'gap' ? (
          <span key={`gap-${index}`} style={{ color: 'var(--color-muted)' }}>
            …
          </span>
        ) : (
          <Button
            key={entry}
            variant={entry === current ? 'primary' : 'secondary'}
            onClick={() => {
              if (entry !== current) onPageChange(entry);
            }}
          >
            {entry}
          </Button>
        ),
      )}
      <Button
        variant="secondary"
        disabled={current >= totalPages}
        onClick={() => onPageChange(current + 1)}
      >
        Next
      </Button>
    </nav>
  );
}

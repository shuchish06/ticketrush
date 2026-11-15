export function statusChipProps(state) {
  const normalized = String(state || '').toLowerCase();
  if (normalized === 'upcoming') {
    return { color: 'success', label: 'Upcoming' };
  }
  if (normalized === 'cancelled') {
    return { color: 'error', label: 'Cancelled' };
  }
  return { color: 'default', label: 'Past' };
}

export function formatRupee(amount) {
  const value = Number(amount);
  if (!Number.isFinite(value)) return '—';
  const whole = Math.abs(value - Math.round(value)) < 0.005;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: whole ? 0 : 2,
    minimumFractionDigits: whole ? 0 : 2,
  }).format(whole ? Math.round(value) : value);
}

export function modeLabel(mode) {
  const normalized = String(mode || '').toLowerCase();
  if (normalized === 'train') return 'Train';
  return 'Bus';
}
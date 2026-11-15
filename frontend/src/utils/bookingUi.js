import dayjs from 'dayjs';

export { statusChipProps } from './statusChip';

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

export function boardingCode(id) {
  const body = String(id || '').replace(/-/g, '').slice(0, 6).toUpperCase();
  return `BK-${body || 'TICKET'}`;
}

export function departurePhrase(value) {
  const when = dayjs(value);
  if (!when.isValid()) return '';
  const diff = when.startOf('day').diff(dayjs().startOf('day'), 'day');
  if (diff === 0) return 'Departs today';
  if (diff === 1) return 'Departs tomorrow';
  if (diff > 1) return `Departs ${when.format('D MMM')}`;
  if (diff === -1) return 'Departed yesterday';
  return `Departed ${when.format('D MMM')}`;
}

export function passengerLabel(seat, index) {
  const name = String(seat?.passenger_name || '').trim();
  const number = String(seat?.seat_number || '').trim();
  const generic = !name || name.toLowerCase() === `seat ${number}`.toLowerCase() || name === number;
  return generic ? `Passenger ${index + 1}` : name;
}
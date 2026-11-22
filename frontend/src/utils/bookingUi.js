import dayjs from 'dayjs';
import { compareSeatNumbers } from './seats';

export { statusChipProps } from './statusChip';

export function seatTakenMessage(numbers) {
  const list = [...(numbers || [])].sort(compareSeatNumbers);
  if (list.length === 0) {
    return 'One or more of your seats were just booked. You were not charged.';
  }
  if (list.length === 1) {
    return `Seat ${list[0]} was just booked. You were not charged.`;
  }
  const earlier = list.slice(0, -1).join(', ');
  return `Seats ${earlier} and ${list[list.length - 1]} were just booked. You were not charged.`;
}

export function isSeatTakenError(err) {
  if (!err) return false;
  if (err.code === 'SEAT_ALREADY_BOOKED' || err.status === 409) return true;
  if (err.status !== 422 || !Array.isArray(err.fields)) return false;
  return err.fields.some((field) => field.field === 'seats');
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
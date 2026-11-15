import dayjs from 'dayjs';

export function formatWhen(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}

/** Time and date strings aligned with homepage result cards. */
export function formatDepartureParts(value) {
  const date = dayjs(value);
  if (!date.isValid()) {
    return { time: '—', date: '—' };
  }
  return {
    time: date.format('h:mm A'),
    date: date.format('ddd, D MMM YYYY'),
  };
}

export function toIso(localValue) {
  if (!localValue) return null;
  const date = new Date(localValue);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function toDateTimeLocal(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (part) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function safeNext(value) {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return null;
  return value;
}

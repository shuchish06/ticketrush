function titleCase(value) {
  if (!value) return '';
  return String(value).charAt(0).toUpperCase() + String(value).slice(1).toLowerCase();
}

/** Shared status chip mapping for passenger and admin UIs. */
export function statusChipProps(status) {
  const normalized = String(status || '').toLowerCase();

  if (normalized === 'upcoming' || normalized === 'confirmed') {
    return { color: 'success', variant: 'outlined', label: 'Upcoming' };
  }
  if (normalized === 'past') {
    return { color: 'default', variant: 'outlined', label: 'Past' };
  }
  if (normalized === 'cancelled') {
    return { color: 'error', variant: 'outlined', label: 'Cancelled' };
  }
  if (normalized === 'scheduled') {
    return { color: 'info', variant: 'outlined', label: 'Scheduled' };
  }
  if (normalized === 'active') {
    return { color: 'success', variant: 'outlined', label: 'Active' };
  }
  if (normalized === 'inactive' || normalized === 'disabled') {
    return { color: 'default', variant: 'outlined', label: normalized === 'disabled' ? 'Disabled' : 'Inactive' };
  }
  return { color: 'default', variant: 'outlined', label: titleCase(status) || 'Unknown' };
}
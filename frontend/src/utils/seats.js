export function groupSeats(seats) {
  if (!seats.length) return [];

  if (seats.some((seat) => seat.coach)) {
    const groups = new Map();
    seats.forEach((seat) => {
      const label = seat.coach || 'Other';
      const rows = groups.get(label) || [];
      rows.push(seat);
      groups.set(label, rows);
    });
    return [...groups.entries()].map(([label, items]) => ({ label, items }));
  }

  const lettered = seats.every((seat) => /\d+[A-Za-z]+$/.test(String(seat.seat_number)));
  if (lettered) {
    const groups = new Map();
    seats.forEach((seat) => {
      const row = String(seat.seat_number).match(/^\d+/)?.[0] || '?';
      const label = `Row ${row}`;
      const rows = groups.get(label) || [];
      rows.push(seat);
      groups.set(label, rows);
    });
    return [...groups.entries()].map(([label, items]) => ({ label, items }));
  }

  const chunks = [];
  for (let index = 0; index < seats.length; index += 4) {
    chunks.push({
      label: `Seats ${index + 1}–${Math.min(index + 4, seats.length)}`,
      items: seats.slice(index, index + 4),
    });
  }
  return chunks;
}

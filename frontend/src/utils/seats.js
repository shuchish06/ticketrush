/** Letters used by backend bus patterns in seat_layout.generate_seats. */
const PATTERN_LETTERS = {
  '2+2': ['A', 'B', 'C', 'D'],
  '2+3': ['A', 'B', 'C', 'D', 'E'],
  '2+1': ['A', 'B', 'C'],
  '1+1': ['A', 'B'],
};

/** How many seats sit left of the aisle for a known pattern. */
const AISLE_AFTER = {
  AB: 1,
  ABC: 2,
  ABCD: 2,
  ABCDE: 2,
};

export function patternLetters(pattern) {
  return PATTERN_LETTERS[pattern] || null;
}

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

  const lettered = seats.every((seat) => /^\d+[A-Za-z]+$/.test(String(seat.seat_number)));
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

/**
 * Infer how to draw the passenger seat map from the seat numbers the API returns.
 * Backend bus patterns store 1A/1B/…; sequence stores 1/2/3; trains store S1-1.
 */
export function resolveSeatLayout(seats) {
  if (!seats.length) {
    return { kind: 'empty' };
  }

  if (seats.some((seat) => seat.coach) || seats.some((seat) => /^.+-\d+$/.test(String(seat.seat_number)))) {
    return { kind: 'coaches', groups: groupSeats(seats) };
  }

  const parsed = seats
    .map((seat) => {
      const match = String(seat.seat_number).match(/^(\d+)([A-Za-z]+)$/);
      if (!match) return null;
      return { row: Number(match[1]), letter: match[2].toUpperCase(), seat };
    })
    .filter(Boolean);

  if (parsed.length === seats.length) {
    const letterSet = new Set(parsed.map((item) => item.letter));
    const letters = [...letterSet].sort();
    const key = letters.join('');
    const known = Object.values(PATTERN_LETTERS).find((list) => list.join('') === key);
    const orderedLetters = known || letters;
    const aisleAfter = AISLE_AFTER[orderedLetters.join('')] ?? Math.ceil(orderedLetters.length / 2);
    const columns = Math.max(...parsed.map((item) => item.row));
    return {
      kind: 'lettered',
      letters: orderedLetters,
      aisleAfter,
      columns,
    };
  }

  const numeric = seats.every((seat) => /^\d+$/.test(String(seat.seat_number)));
  if (numeric) {
    return {
      kind: 'sequence',
      perColumn: 4,
      columns: Math.max(1, Math.ceil(seats.length / 4)),
    };
  }

  return { kind: 'coaches', groups: groupSeats(seats) };
}

/** CSS grid row numbers for seats, skipping the aisle track. */
function gridRowsForLetters(letterCount, aisleAfter) {
  const rows = [];
  for (let index = 0; index < letterCount; index += 1) {
    const seatRow = index < aisleAfter ? index + 1 : index + 2;
    rows.push(seatRow);
  }
  return rows;
}

export function seatGridTemplate(layout) {
  if (layout.kind === 'lettered') {
    const tracks = [];
    for (let index = 0; index < layout.letters.length; index += 1) {
      if (index === layout.aisleAfter) tracks.push('20px');
      tracks.push('44px');
    }
    return {
      gridTemplateColumns: `repeat(${layout.columns}, 52px)`,
      gridTemplateRows: tracks.join(' '),
      aisleRow: layout.aisleAfter + 1,
    };
  }

  if (layout.kind === 'sequence') {
    return {
      gridTemplateColumns: `repeat(${layout.columns}, 52px)`,
      gridTemplateRows: '44px 44px 20px 44px 44px',
      aisleRow: 3,
    };
  }

  return null;
}

export function seatPlace(seatNumber, layout) {
  const raw = String(seatNumber);

  if (layout?.kind === 'lettered') {
    const match = raw.match(/^(\d+)([A-Za-z]+)$/);
    if (!match) return null;
    const column = Number(match[1]);
    const letter = match[2].toUpperCase();
    const letterIndex = layout.letters.indexOf(letter);
    if (letterIndex < 0) return null;
    const rows = gridRowsForLetters(layout.letters.length, layout.aisleAfter);
    return { gridColumn: column, gridRow: rows[letterIndex] };
  }

  if (layout?.kind === 'sequence' || !layout) {
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 1) return null;
    const perColumn = layout?.perColumn || 4;
    const seatRows = gridRowsForLetters(perColumn, Math.ceil(perColumn / 2));
    return {
      gridColumn: Math.floor((n - 1) / perColumn) + 1,
      gridRow: seatRows[(n - 1) % perColumn],
    };
  }

  return null;
}

export function compareSeatNumbers(a, b) {
  const left = String(a);
  const right = String(b);
  const leftMatch = left.match(/^(\d+)([A-Za-z]*)$/);
  const rightMatch = right.match(/^(\d+)([A-Za-z]*)$/);
  if (leftMatch && rightMatch) {
    const rowDiff = Number(leftMatch[1]) - Number(rightMatch[1]);
    if (rowDiff !== 0) return rowDiff;
    return leftMatch[2].localeCompare(rightMatch[2]);
  }
  return left.localeCompare(right, undefined, { numeric: true });
}

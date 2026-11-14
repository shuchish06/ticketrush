"""Turn a seat_layout document into the seat rows for a new trip."""


_BUS_PATTERNS = {
    "2+2": ("A", "B", "C", "D"),
    "2+3": ("A", "B", "C", "D", "E"),
    "2+1": ("A", "B", "C"),
    "1+1": ("A", "B"),
}


class SeatLayoutError(Exception):
    """The layout cannot produce exactly total_seats rows."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


def generate_seats(
    vehicle_class: str,
    total_seats: int,
    layout: dict,
) -> list[dict]:
    """
    Build free seat rows.

    A bus pattern such as 2+2 numbers seats 1A, 1B, 1C, 1D. A train layout
    lists coaches and numbers seats COACH-1. `sequence` numbers seats 1..N.
    The generated count must equal total_seats.
    """
    coaches = layout.get("coaches") or []
    if coaches:
        return _from_coaches(coaches, vehicle_class, total_seats)

    pattern = layout.get("pattern") or "sequence"
    if pattern == "sequence":
        return [
            _seat(str(number), vehicle_class, None)
            for number in range(1, total_seats + 1)
        ]

    letters = _BUS_PATTERNS.get(pattern)
    if letters is None:
        raise SeatLayoutError("LAYOUT_INVALID")

    rows = layout.get("rows")
    per_row = len(letters)
    if rows is None:
        if total_seats % per_row != 0:
            raise SeatLayoutError("LAYOUT_MISMATCH")
        rows = total_seats // per_row
    if rows < 1:
        raise SeatLayoutError("LAYOUT_INVALID")

    seats = []
    for row in range(1, int(rows) + 1):
        for letter in letters:
            seats.append(_seat(f"{row}{letter}", vehicle_class, None))
    if len(seats) != total_seats:
        raise SeatLayoutError("LAYOUT_MISMATCH")
    return seats


def _from_coaches(coaches: list, vehicle_class: str, total_seats: int) -> list[dict]:
    seats = []
    seen = set()
    for coach in coaches:
        code = str(coach.get("coach") or "").strip()
        count = int(coach.get("seats") or 0)
        if not code or count < 1:
            raise SeatLayoutError("LAYOUT_INVALID")
        if code in seen:
            raise SeatLayoutError("LAYOUT_INVALID")
        seen.add(code)
        klass = (coach.get("vehicle_class") or vehicle_class or "").strip() or vehicle_class
        for number in range(1, count + 1):
            seats.append(_seat(f"{code}-{number}", klass, code))
    if len(seats) != total_seats:
        raise SeatLayoutError("LAYOUT_MISMATCH")
    return seats


def _seat(number: str, vehicle_class: str, coach: str | None) -> dict:
    return {
        "seat_number": number,
        "vehicle_class": vehicle_class,
        "coach": coach,
        "status": "free",
    }

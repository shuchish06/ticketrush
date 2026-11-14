# YatraGo API

Base URL: `http://localhost:8000`

JSON only. UUIDs are strings. Timestamps are ISO 8601.

Authenticated calls send `Authorization: Bearer <supabase access token>`. The user id comes from that token.

Error body:

```json
{"detail": "Human-readable message", "code": "OPTIONAL_MACHINE_CODE"}
```

`code` is included only when the endpoint sets one. Validation failures return `422` with FastAPI's usual `detail` list.

Auth levels:

| Level | Meaning |
| --- | --- |
| public | No token |
| user | Any logged-in user (`passenger` or `admin`) |
| passenger | Logged-in user whose stored role is `passenger` |
| admin | Logged-in user whose role is `admin` |

Admin routes are under `/api/v1/admin`. A disabled account receives `403` `USER_INACTIVE` on every protected route, including these.

## Health

### `GET /health`

Auth: public

```json
{"status": "ok", "environment": "development"}
```

### `GET /api/v1/health`

Same response as `GET /health`.

## Auth

### `POST /api/v1/auth/check-status`

Auth: public

Request:

```json
{"email": "passenger@example.com"}
```

Response `200`:

```json
{
  "status": "verified",
  "email": "passenger@example.com",
  "message": "User already exists, please log in to your account."
}
```

`status` is `verified`, `unverified`, or `not_found`. `message` is `null` when the email is not registered.

## Current user

### `GET /api/v1/me`

Auth: user

Response `200`:

```json
{
  "uid": "uuid",
  "email": "passenger@example.com",
  "role": "passenger",
  "display_name": "Ada",
  "phone": null,
  "is_active": true
}
```

`401` when the bearer token is missing or invalid. The profile row is created on the first successful call with `role` `passenger`. The token identifies the user. `role`, `display_name`, and `is_active` are read from `public.users` and are not copied out of the token on later calls. `display_name` is the person's name.

`403` when the stored account is disabled:

```json
{"detail": "This account is disabled.", "code": "USER_INACTIVE"}
```

### `PATCH /api/v1/me`

Auth: passenger

Request, both fields optional. `role` and `email` are rejected:

```json
{"display_name": "Ada Lovelace", "phone": "+91 99999 00000"}
```

Response `200`: the same profile object as `GET /api/v1/me`, with the new name and phone. `display_name` is the person's name.

`401` without a token. `403` `PASSENGER_REQUIRED` for an admin. `403` `USER_INACTIVE` when the account is disabled. `422` when `role`, `email`, or another unknown field is sent.

### `GET /api/v1/me/dashboard`

Auth: passenger

```json
{
  "next_trip": {
    "booking_id": "uuid",
    "trip_id": "uuid",
    "origin": "Delhi",
    "destination": "Jaipur",
    "departure_time": "2026-11-20T08:00:00+00:00",
    "mode": "bus",
    "seat_numbers": ["1", "2"]
  },
  "upcoming_count": 1,
  "past_count": 0,
  "cancelled_count": 0
}
```

`next_trip` is `null` when the passenger has no confirmed trip still to depart.

## Bookings

Auth for every booking route: passenger. The user id comes from the token.

A booking and its seat rows are written in one Postgres transaction. If any requested seat is already taken, none of the seats in that request are booked.

### `POST /api/v1/bookings`

Request, 1 to 6 seats:

```json
{
  "trip_id": "uuid",
  "seats": [
    {"seat_number": "1", "passenger_name": "Ada"},
    {"seat_number": "2", "passenger_name": "Grace"}
  ]
}
```

Response `201`:

```json
{
  "id": "uuid",
  "trip_id": "uuid",
  "status": "confirmed",
  "state": "upcoming",
  "total_price": 698.0,
  "created_at": "2026-11-12T12:00:00+00:00",
  "origin": "Delhi",
  "destination": "Jaipur",
  "departure_time": "2026-11-20T08:00:00+00:00",
  "mode": "bus",
  "seats": [
    {"seat_number": "1", "passenger_name": "Ada"},
    {"seat_number": "2", "passenger_name": "Grace"}
  ]
}
```

`total_price` is the trip price at booking time multiplied by the number of seats.

| Status | Code | When |
| --- | --- | --- |
| 400 | `DUPLICATE_SEAT` | The same seat number is sent twice |
| 400 | `SEAT_NOT_ON_TRIP` | A seat number is not on the trip |
| 400 | `TRIP_DEPARTED` | The trip has already left |
| 400 | `TRIP_CANCELLED` | The trip is cancelled |
| 404 | `TRIP_NOT_FOUND` | Unknown trip |
| 409 | `SEAT_ALREADY_BOOKED` | Any requested seat is already held |

### `GET /api/v1/bookings/me`

Query: `status` optional (`upcoming`, `past`, or `cancelled`), `page` default 1, `limit` default 20, maximum 100.

Response `200`: `{ "items": [ <booking> ], "total": n, "page": n, "limit": n }`.

`upcoming` is a confirmed booking whose departure is still in the future. `past` is a confirmed booking whose departure has passed. `cancelled` is a cancelled booking.

### `GET /api/v1/bookings/{booking_id}`

Response `200`: one booking object, as in the create response.

`404` `BOOKING_NOT_FOUND` when the id does not exist. `403` `BOOKING_FORBIDDEN` when it belongs to another passenger.

### `DELETE /api/v1/bookings/{booking_id}`

Cancels the caller's booking and frees its seats.

Response `200`: the booking with `status` `cancelled` and `state` `cancelled`.

`400` `TRIP_DEPARTED` after departure. `400` `BOOKING_ALREADY_CANCELLED` when it is already cancelled. `403` `BOOKING_FORBIDDEN` for another passenger. `404` `BOOKING_NOT_FOUND` when the id does not exist.

## Trips

### `GET /api/v1/trips`

Auth: public

Query (all optional):

| Param | Meaning |
| --- | --- |
| `origin`, `destination` | Exact city match, case-insensitive |
| `date` | Departure date `YYYY-MM-DD` |
| `mode` | `bus` or `train` |
| `min_price`, `max_price` | Inclusive price bounds |
| `sort` | `departure_asc` (default), `price_asc`, `price_desc`, `mode_asc`, `mode_desc` |
| `page` | Default `1` |
| `limit` | Default `20`, maximum `100` |

Response `200`:

```json
{
  "items": [
    {
      "id": "uuid",
      "route_id": "uuid",
      "origin": "Delhi",
      "destination": "Jaipur",
      "distance_km": 285,
      "departure_time": "2026-11-15T08:00:00+00:00",
      "price": 349.0,
      "total_seats": 45,
      "seats_booked": 0,
      "mode": "bus"
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 20
}
```

`total` is the number of trips that match the filters, before paging. `400` `INVALID_PRICE_RANGE` when `min_price` is greater than `max_price`. `422` when `sort`, `mode`, `page`, or `limit` is invalid.

### `GET /api/v1/trips/{trip_id}`

Auth: public

Response `200`: one trip object with the same fields as an item in the list, including `mode`.

`404`:

```json
{"detail": "Trip '<trip_id>' not found."}
```

### `GET /api/v1/trips/{trip_id}/seats`

Auth: public

Seat map for one trip. Status is `free` or `booked`. Class and coach are `null` when the seat has none. Other passengers are never identified.

Response `200`:

```json
{
  "trip_id": "uuid",
  "seats": [
    {
      "seat_number": "1",
      "status": "free",
      "vehicle_class": "seater",
      "coach": null
    },
    {
      "seat_number": "2",
      "status": "booked",
      "vehicle_class": "seater",
      "coach": "S1"
    }
  ]
}
```

A trip that exists but has no seat rows returns `"seats": []`.

`404`:

```json
{"detail": "Trip '<trip_id>' not found.", "code": "TRIP_NOT_FOUND"}
```

## Locations

### `GET /api/v1/locations`

Auth: public

Query: `q` optional, max 80 characters. Matches city name or station code, case-insensitive. Blank `q` returns the first names in alphabetical order. `kind` optional, `city` or `station`. A bus search uses `city`. A train search uses `station`. Omit `kind` to return both.

Response `200`, at most 10 active locations:

```json
[
  {"id": "uuid", "name": "Delhi", "kind": "city", "code": null},
  {"id": "uuid", "name": "Jaipur", "kind": "station", "code": "JP"}
]
```

`kind` is `city` or `station`. `422` when `q` is longer than 80 characters.

## Routes

### `GET /api/v1/routes/popular`

Auth: public

Up to 10 active routes, highest confirmed-booking count first. Ties break by origin, then destination. Routes with no bookings are included.

Response `200`:

```json
[
  {
    "id": "uuid",
    "origin": "Mumbai",
    "destination": "Pune",
    "distance_km": 150,
    "mode": "bus",
    "booking_count": 0
  }
]
```

`mode` is `bus` or `train`. Existing routes default to `bus`.

## Admin

Every route below requires `admin`. No token returns `401`. A passenger token returns `403` with code `ADMIN_REQUIRED`.

### `GET /api/v1/admin/locations`

Auth: admin. Every active city and station, sorted by name. This is the list the route form offers. It is not capped at 10.

### `POST /api/v1/admin/locations`

Body: `name`, `kind` (`city` or `station`), optional `code`.

Response `201`: the location object used by autocomplete. `409` `LOCATION_EXISTS` when that name and kind already exist.

### `POST /api/v1/admin/routes`

Body: `origin`, `destination`, `distance_km`, `mode` (`bus` or `train`).

Response `201`:

```json
{
  "id": "uuid",
  "origin": "Delhi",
  "destination": "Agra",
  "distance_km": 200,
  "mode": "bus",
  "is_active": true
}
```

`400` `SAME_PLACE` when origin and destination match. `400` `LOCATION_NOT_FOUND` when either name is not an active location. `400` `LOCATION_WRONG_KIND` when a bus route uses a station, or a train route uses a city. The stored name uses the catalog spelling.

### `GET /api/v1/admin/routes`

Auth: admin. Includes inactive routes.

Response `200`: `{items, total, page, limit}`. `page` defaults to 1, `limit` defaults to 20 and maxes at 100.

### `PATCH /api/v1/admin/routes/{route_id}`

Body: any of `origin`, `destination`, `distance_km`, `mode`. `404` `ROUTE_NOT_FOUND`. `400` `NOTHING_TO_UPDATE`, `SAME_PLACE`, `LOCATION_NOT_FOUND`, or `LOCATION_WRONG_KIND`. A bus route must use cities. A train route must use stations.

### `POST /api/v1/admin/routes/{route_id}/activate`

Sets `is_active` to true. `404` `ROUTE_NOT_FOUND`.

### `POST /api/v1/admin/routes/delete`

Body: `{ "route_ids": ["uuid"] }`, 1 to 100 ids.

Response `200`: `{ "deleted": ["uuid"], "blocked": [{ "id", "detail", "code" }] }`. A route is deleted only when it has no trips. A route that still has a trip is left in place with code `ROUTE_HAS_TRIPS`. An unknown id is `ROUTE_NOT_FOUND`.

### `DELETE /api/v1/admin/routes/{route_id}`

Sets `is_active` to false. `409` `ROUTE_HAS_FUTURE_TRIPS` when a scheduled trip on this route has not departed. `404` `ROUTE_NOT_FOUND`. This does not remove the row.

### `POST /api/v1/admin/trips`

Creates the trip and its seat rows in one database transaction.

Body: `route_id`, `mode`, `vehicle_class`, `departure_time`, `arrival_time`, `price`, `total_seats`, `seat_layout`.

`seat_layout` is one of:

- `{"pattern": "2+2", "rows": 10}` — seats `1A`..`1D`, `2A`.., for `2+2`, `2+3`, `2+1`, or `1+1`. `rows` may be omitted when `total_seats` divides evenly.
- `{"pattern": "sequence"}` — seats `1`..`total_seats`.
- `{"coaches": [{"coach": "S1", "seats": 24, "vehicle_class": "SL"}]}` — seats `S1-1`.. with the coach stored on each row.

The generated seat count must equal `total_seats`. Otherwise `400` `LAYOUT_MISMATCH` or `LAYOUT_INVALID`.

`404` `ROUTE_NOT_FOUND`. `400` `ROUTE_INACTIVE` or `ARRIVAL_BEFORE_DEPARTURE`.

Response `201` includes `status: "scheduled"`, `seats_booked: 0`, and the stored `seat_layout`.

### `GET /api/v1/admin/trips`

Includes past and cancelled trips. Query: `mode`, `status` (`scheduled` or `cancelled`), `route_id`, `date` (`YYYY-MM-DD`), `page`, `limit`.

Response `200`: `{items, total, page, limit}`. Each item has origin, destination, times, price, seat counts, status, and seat_layout.

### `PATCH /api/v1/admin/trips/{trip_id}`

Body: any of `departure_time`, `arrival_time`, `price`. Updates the trip row only. Existing `bookings.total_price` values stay as they were when the passenger booked. `400` `TRIP_CANCELLED`, `NOTHING_TO_UPDATE`, or `ARRIVAL_BEFORE_DEPARTURE`. `404` `TRIP_NOT_FOUND`.

### `POST /api/v1/admin/trips/{trip_id}/cancel`

Cancels the trip, cancels its confirmed bookings, and frees the seats, in one transaction. An admin can cancel a trip that has already departed.

Response `200`:

```json
{"trip_id": "uuid", "status": "cancelled", "bookings_cancelled": 2}
```

`400` `TRIP_ALREADY_CANCELLED`. `404` `TRIP_NOT_FOUND`.

### `DELETE /api/v1/admin/trips/{trip_id}`

Removes the trip row, its seats, and every booking on it. Cancelling a trip does not do this. A route can be deleted only after its trip rows are removed.

Response `200`: `{"trip_id": "uuid", "bookings_removed": 2}`. `404` `TRIP_NOT_FOUND`.

### `GET /api/v1/admin/trips/{trip_id}/summary`

```json
{"trip_id": "uuid", "total_seats": 40, "sold": 3, "remaining": 37, "revenue": 1497.0}
```

`sold` and `revenue` count confirmed bookings only.

### `GET /api/v1/admin/trips/{trip_id}/bookings`

Passenger list for that trip, paginated `{items, total, page, limit}`. Each item has `booking_id`, `user_id`, `passenger_name`, `seat_number`, and the booking `status`.

### `GET /api/v1/admin/dashboard/stats`

```json
{"trip_count": 12, "booking_count": 30, "seats_sold": 40, "revenue": 14970.0}
```

`trip_count` and `booking_count` include cancelled rows. `seats_sold` and `revenue` count confirmed bookings only.

### `GET /api/v1/admin/bookings`

Query: `status` (`confirmed`, `cancelled`, `upcoming`, or `past`), `trip_id`, `date` (trip departure, `YYYY-MM-DD`), `user` (id, email, or display name), `page`, `limit`.

Response `200`: `{items, total, page, limit}`. Each item includes `user_id`, `email`, `display_name`, trip fields, `status`, `state`, `total_price`, and `seats`.

### `POST /api/v1/admin/bookings/{booking_id}/cancel`

Cancels that booking and frees its seats. This is allowed after departure. `400` `BOOKING_ALREADY_CANCELLED`. `404` `BOOKING_NOT_FOUND`. Response is the same booking object with `status: "cancelled"`.

### `GET /api/v1/admin/users`

Query: `q` matches id, email, or display name. Inactive users are included. Response `200`: `{items, total, page, limit}` of user objects (`uid`, `email`, `role`, `display_name`, `phone`, `is_active`).

### `POST /api/v1/admin/users/{user_id}/role`

Body: `{ "role": "admin" | "passenger" }`.

`403` `CANNOT_DEMOTE_SELF` when the admin sets their own role to `passenger`. `404` `USER_NOT_FOUND`.

### `PATCH /api/v1/admin/users/{user_id}/status`

Body: `{ "is_active": true | false }`. A user with `is_active: false` receives `403` `USER_INACTIVE` on every protected endpoint. `404` `USER_NOT_FOUND`.

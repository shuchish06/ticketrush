# YatraGo frontend

React 18 and Vite. Auth uses the Supabase client already in `src/services/supabase.js`. API calls go through `src/services/apiClient.js`, which reads `VITE_API_BASE_URL`.

Copy `.env.example` to `.env` and  fill in the Supabase URL and anon key. Do not put secrets in this file.

## Pages

### Phase 1

| Page | Route | API |
| --- | --- | --- |
| Home | `/` | `GET /locations?q=`, `GET /routes/popular`, `GET /health` |
| Trip list | `/trips` | `GET /trips` |
| Trip detail | `/trips/:id` | `GET /trips/{trip_id}` |
| Login / Signup | `/login`, `/signup` | Supabase auth, `POST /auth/check-status`, then `GET /me` |
| Profile | `/profile` | `GET /me`, `PATCH /me` |
| My Bookings | `/bookings` | `GET /bookings/me` |
| Ticket | `/bookings/:id` | `GET /bookings/{id}`, `DELETE /bookings/{id}` |
| Trip detail seats  | `/trips/:id` | `GET /trips/{id}/seats` every 4 seconds, `POST /bookings` |
| Home, signed-in passenger | `/` | `GET /me/dashboard` |
| Admin routes | `/admin/routes` | `GET/POST/PATCH/DELETE /admin/routes`, `POST /admin/locations` |
| Admin trips | `/admin/trips` | `GET /admin/trips` |
| New trip | `/admin/trips/new` | `POST /admin/trips` |
| Trip summary | `/admin/trips/:id` | `GET /admin/trips/{id}/summary`, `GET /admin/trips/{id}/bookings`, `PATCH /admin/trips/{id}`, `POST /admin/trips/{id}/cancel` |
| Admin dashboard | `/admin` | `GET /admin/dashboard/stats` |
| Admin bookings | `/admin/bookings` | `GET /admin/bookings`, `POST /admin/bookings/{id}/cancel` |
| Users | `/admin/users` | `GET /admin/users`, `POST /admin/users/{id}/role`, `PATCH /admin/users/{id}/status` |

The public trip object does not include `arrival_time` or `vehicle_class`. The cards show those labels as "—" until the API returns them.

## Manual check (phase 1)

1. Open `/`. Popular routes load. Clicking one fills origin, destination, and mode.
2. Type a city in Origin. Suggestions come from `/locations`.
3. Search with mode Bus. The trip list URL contains `origin`, `destination`, `date`, and `mode`. Refresh keeps the same results.
4. Change price and sort, then search. The URL updates and the list matches.
5. Open a trip with View. The detail page shows the route, departure, price, and a Select seats placeholder.
6. Log in as a passenger. The nav shows Home, My Bookings, and Profile. My Bookings says it arrives in the next phase.
7. Log in as an admin. The nav shows Admin Dashboard, Routes, Trips, Bookings, and Users. A passenger who opens `/admin` sees "You don't have access".

## Manual check (phase 2)

1. Open a trip. Free seats can be selected, booked seats cannot, and at most 6 seats stay selected. The legend matches those three states.
2. Leave the trip page open. In another browser, book one of the free seats. Within 4 seconds that seat turns booked on the first page. Hide the tab and confirm polling stops until you come back.
3. Enter a name for each selected seat and click Book while logged out. You land on login, and after login you return to the same trip.
4. Book as a passenger. You land on the ticket. My Bookings shows it under Upcoming.
5. Cancel the ticket from the confirmation dialog. It moves to Cancelled, and the seat is free on the trip page.
6. On the trip page, select a seat that another person books first. Book returns a "just taken" message, clears the selection, and refreshes the map.
7. Profile shows email and role as read-only. Saving a new name and phone updates the page. An admin account cannot save.

## Manual check (phase 3)

1. Log in as an admin. Open Routes. Add a city, then add a route. The new route appears in the table.
2. Edit that route’s distance. Deactivate a route that has a future trip and confirm the backend message is shown. Deactivate a route with no future trip and confirm it shows inactive.
3. Open Trips. Filter by mode, status, route, and date. The URL keeps the filters after refresh. Summary opens a trip, including a past or cancelled one.
4. Create a trip with a `2+2` layout whose rows times 4 equals total seats. The summary opens and the public trip page shows those seats.
5. Change the price. An existing booking’s total stays the same. Cancel the trip from the confirmation dialog and confirm the passenger list shows the bookings as cancelled.

## Manual check (phase 4)

1. Log in as an admin. The dashboard shows trips, bookings, seats sold, and revenue.
2. Open Bookings. Filter by status, trip id, departure date, and user. Refresh keeps the same list. Cancel a passenger’s booking from the confirmation dialog.
3. Open Users. Search by email. Change another user’s role to admin, then back to passenger.
4. The role control on your own row is disabled. If the API still rejects a role change, the message appears on the page.
5. Disable a passenger, then sign in as that passenger and confirm protected pages return “account disabled” or access denied. Enable the account again.

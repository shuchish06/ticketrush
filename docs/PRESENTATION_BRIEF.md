# YatraGo presentation brief

Use this as the source for a design-team deck. It describes the product that exists in the app today. Endpoint detail lives in `docs/API.md`. Do not put secrets, `.env` values, or the admin password on slides.

## What to say in one line

YatraGo is a bus and train seat-booking product. A passenger searches a trip, picks seats, and holds a ticket. An admin keeps the catalog of places, routes, and trips, and can cancel or remove them when the rules allow.

## What it is, and what it is not

YatraGo is a working web application: a React site, a FastAPI API, and a Postgres database with Supabase login. Demo cities, routes, and trips are loaded by a seed script so the product can be shown without a live operator.

It is not a payments product, a return-journey planner, or a native mobile app. Signup always creates a passenger. An admin account is created once, outside the signup form.

## Audiences

**Passenger.** Looks up a bus or train, chooses free seats, sees upcoming and past tickets, and can cancel a booking before travel.

**Admin.** Sees demand, adds places and routes, schedules trips, watches who is booked, and can cancel a trip, remove a trip, or remove a route when nothing is still attached to it. An admin can also change another user’s role or turn an account off.

**Guest.** Can search and open a trip. Login is required to book, to see “My Bookings,” and to open any admin screen.

## Story for the deck

1. Someone opens YatraGo and searches by origin, destination, date, and bus or train.
2. Popular routes are shortcuts into that same search.
3. A trip card opens the trip. The seat map shows which seats are free.
4. The passenger signs in, picks seats, and gets a booking. The price is copied onto the ticket so a later price change does not rewrite old tickets.
5. The home page then shows the next trip and counts of upcoming, past, and cancelled bookings.
6. An admin, on a separate set of screens, keeps the catalog honest: real places only, cities for buses, stations for trains, and a route that cannot be deleted while trips still exist.

## Screens to show

The bar is red (`#D32F2F`) with white text. The page is white, with light grey panels and dark grey body text. The product name in the bar is YatraGo.

| Screen | Who | What the audience should notice |
| --- | --- | --- |
| Home | Everyone, richer when logged in as a passenger | Search: origin, destination, date, All / Bus / Train. Popular routes underneath. A passenger also sees “Your trips.” |
| Trip list | Everyone | Filters, five trips per page, each route name opens the trip. |
| Trip detail | Everyone; booking needs login | Mode, times, price, seat map. |
| Login and signup | Guest | Email and password. Signup cannot choose admin. |
| My Bookings and booking detail | Passenger | Upcoming, past, and cancelled. Cancel frees the seats. |
| Profile | Passenger | Name and phone. Email and role stay fixed. |
| Admin dashboard | Admin | Counts the admin uses to see the catalog at a glance. |
| Admin routes | Admin | Places come from a list. Bus routes offer cities. Train routes offer stations. Deactivate, activate, and delete selected. |
| Admin trips | Admin | Five per page. Summary, cancel, and remove. |
| Trip summary | Admin | Times and price, passenger list, cancel, and remove. |
| Admin bookings | Admin | Find a booking and cancel it for the passenger. |
| Admin users | Admin | Change role or disable an account. |

Suggested demo path for a live click-through: Home → a popular route → a trip → seat map → (logged-in) booking → My Bookings. Then log in as admin and show Routes, then Trips, then one trip summary.

## Rules that belong on a slide

These are product rules, not engineering notes. If a slide shows a button, the caption should match the rule.

**Places.** A location is either a city or a station. A bus route can use only cities. A train route can use only stations. Origin and destination must already exist, and they must be different places.

**Routes.** Deactivate hides a route from new trips. That is refused while a future, non-cancelled trip still uses it. Activate brings it back. Permanent delete removes the route only when no trip row remains, including cancelled trips. If some selected routes still have trips, those stay, and a popup says why.

**Trips.** Cancel marks the trip cancelled and frees seats. The trip row stays, so the route still cannot be deleted. Remove deletes the trip, its seats, and its bookings. After every trip on a route is removed, the route can be deleted.

**Seats.** Two active bookings cannot hold the same seat on the same trip. Cancelling a booking frees the seat.

**Accounts.** The role that matters is the one stored for the user, not a label inside the login token. A disabled account cannot use protected screens. Passengers do not see admin links. Admins see the admin links instead of My Bookings and Profile.

**Lists.** Admin and public trip lists show five rows per page, with a count and page controls.

## How it is built, in presentation language

Keep this to one slide.

- The website is React, opened in the browser.
- The API is FastAPI. It checks the request and applies the rules above.
- Login is Supabase. The API trusts the login token only to identify the person, then reads the role from the database.
- Data sits in Postgres. Ordinary reads use the Supabase API. Booking, trip create, trip cancel, trip delete, and the first-admin setup use a direct database transaction so a seat cannot be sold twice.

Do not diagram secret keys. Do not show the database password.

## Visual notes for the design team

Current UI, so a slide that shows the product should match it:

- Primary red `#D32F2F`, pressed red `#B71C1C`.
- Page white `#FFFFFF`, panels `#FAFAFA`, text `#212121`, secondary text `#757575`, borders `#E0E0E0`.
- Corners are slightly rounded. Type is the system font, not a custom brand font.
- Status is shown as a small badge (bus, train, booked, cancelled).
- Destructive actions ask in a dialog first. If the action cannot be done, a second dialog states the reason and waits for OK.

A cyan hero with an illustrated bus was tried and removed. Do not present that as the current product.

## What not to claim

- Payments, refunds, or wallets.
- Round trips or a return date.
- Live GPS, delays, or operator-run inventory.
- That a passenger can become an admin from signup.
- That cancelling a trip deletes it. Cancel and remove are different.
- That deactivating a route lets you delete it. Trips must be removed first.

## Suggested slide order

1. Title and one-line description.
2. Who it is for: passenger, admin, guest.
3. Passenger journey, five beats, with screenshots.
4. Seat rule: one seat, one active booking.
5. Admin journey: place → route → trip → passengers.
6. The three route outcomes: deactivate, activate, delete, and why delete can be refused.
7. Cancel versus remove.
8. One architecture slide.
9. What is in the demo data, and what the product does not do yet.

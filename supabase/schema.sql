-- YatraGo Database Schema
-- All writes go through the FastAPI backend using the service-role key, which bypasses RLS.
-- Run this in the Supabase SQL Editor (Dashboard -> SQL Editor -> New Query).

-- ============================================================
-- TABLES
-- ============================================================

CREATE TABLE IF NOT EXISTS routes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  origin text NOT NULL,
  destination text NOT NULL,
  distance_km integer NOT NULL
);

CREATE TABLE IF NOT EXISTS trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id uuid NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
  departure_time timestamptz NOT NULL,
  price numeric(10,2) NOT NULL,
  total_seats integer NOT NULL,
  seats_booked integer NOT NULL DEFAULT 0,
  CONSTRAINT seats_booked_non_negative CHECK (seats_booked >= 0),
  CONSTRAINT seats_booked_not_exceed_total CHECK (seats_booked <= total_seats)
);

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  display_name text,
  role text NOT NULL DEFAULT 'passenger',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================
-- INDEXES
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_trips_route_id ON trips(route_id);
CREATE INDEX IF NOT EXISTS idx_trips_departure_time ON trips(departure_time);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- Routes: anon and authenticated can SELECT; no insert/update/delete
DROP POLICY IF EXISTS "routes_select_public" ON routes;
CREATE POLICY "routes_select_public" ON routes
  FOR SELECT TO anon, authenticated USING (true);

-- Trips: anon and authenticated can SELECT; no insert/update/delete
DROP POLICY IF EXISTS "trips_select_public" ON trips;
CREATE POLICY "trips_select_public" ON trips
  FOR SELECT TO anon, authenticated USING (true);

-- Users: users can only SELECT their own row; no insert/update/delete
DROP POLICY IF EXISTS "users_select_own" ON users;
CREATE POLICY "users_select_own" ON users
  FOR SELECT TO authenticated USING (auth.uid() = id);

-- ============================================================
-- AUTH TRIGGER: Insert into public.users only AFTER email confirmation
-- ============================================================
-- Fires AFTER UPDATE on auth.users ONLY when email_confirmed_at changes
-- from NULL to a non-null timestamp (i.e. user clicks their confirmation link).

CREATE OR REPLACE FUNCTION public.handle_user_confirmed()
RETURNS trigger AS $$
BEGIN
  IF OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL THEN
    INSERT INTO public.users (id, email, display_name, role)
    VALUES (
      NEW.id,
      NEW.email,
      COALESCE(NEW.raw_user_meta_data->>'display_name', ''),
      'passenger'
    )
    ON CONFLICT (id) DO UPDATE
    SET
      email = EXCLUDED.email,
      display_name = CASE
        WHEN EXCLUDED.display_name <> '' THEN EXCLUDED.display_name
        ELSE public.users.display_name
      END;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Remove old triggers and functions if they exist
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP TRIGGER IF EXISTS on_auth_user_confirmed ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

-- Create the trigger that fires on UPDATE when email becomes confirmed
CREATE TRIGGER on_auth_user_confirmed
  AFTER UPDATE ON auth.users
  FOR EACH ROW
  WHEN (OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL)
  EXECUTE FUNCTION public.handle_user_confirmed();

-- ============================================================
-- HELPER: Check user status in auth.users
-- ============================================================
-- Used by the backend to check if an email exists and is verified before signup.

CREATE OR REPLACE FUNCTION public.check_user_status(lookup_email text)
RETURNS text AS $$
DECLARE
  v_confirmed boolean;
BEGIN
  SELECT (email_confirmed_at IS NOT NULL)
  INTO v_confirmed
  FROM auth.users
  WHERE lower(email) = lower(lookup_email)
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN 'not_found';
  ELSIF v_confirmed THEN
    RETURN 'verified';
  ELSE
    RETURN 'unverified';
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- DISCOVERY AND BOOKING TABLES
-- ============================================================
-- Safe to re-run. Existing rows keep their data.
-- Routes stay origin/destination text. `locations` is the autocomplete
-- catalog for those names, not a foreign key.
-- Seat rows for trips that already exist are numbered 1..total_seats.
-- Layout-based generation is used when a trip is created later.
-- Double-booking is reserved by the partial unique index below. The booking
-- write itself must still run inside one database transaction.

ALTER TABLE users ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

ALTER TABLE routes ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'bus';
ALTER TABLE routes ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

ALTER TABLE trips ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'bus';
ALTER TABLE trips ADD COLUMN IF NOT EXISTS vehicle_class text NOT NULL DEFAULT 'seater';
ALTER TABLE trips ADD COLUMN IF NOT EXISTS arrival_time timestamptz;
ALTER TABLE trips ADD COLUMN IF NOT EXISTS seat_layout jsonb NOT NULL DEFAULT '{"pattern":"2+2"}'::jsonb;
ALTER TABLE trips ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'scheduled';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'routes_mode_check') THEN
    ALTER TABLE routes
      ADD CONSTRAINT routes_mode_check CHECK (mode IN ('bus', 'train'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'trips_mode_check') THEN
    ALTER TABLE trips
      ADD CONSTRAINT trips_mode_check CHECK (mode IN ('bus', 'train'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'trips_status_check') THEN
    ALTER TABLE trips
      ADD CONSTRAINT trips_status_check CHECK (status IN ('scheduled', 'cancelled'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'city',
  code text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT locations_name_not_blank CHECK (length(btrim(name)) > 0),
  CONSTRAINT locations_kind_check CHECK (kind IN ('city', 'station')),
  CONSTRAINT locations_name_kind_unique UNIQUE (name, kind)
);

CREATE TABLE IF NOT EXISTS seats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  seat_number text NOT NULL,
  vehicle_class text,
  coach text,
  status text NOT NULL DEFAULT 'free',
  CONSTRAINT seats_status_check CHECK (status IN ('free', 'booked')),
  CONSTRAINT seats_trip_seat_unique UNIQUE (trip_id, seat_number)
);

CREATE TABLE IF NOT EXISTS bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  trip_id uuid NOT NULL REFERENCES trips(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'confirmed',
  total_price numeric(10,2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz,
  CONSTRAINT bookings_status_check CHECK (status IN ('confirmed', 'cancelled'))
);

-- status lives on the seat row of the booking so a partial unique index can
-- cover only seats that are still held. Cancelling sets status to 'cancelled'
-- and frees (trip_id, seat_number) for a new booking.
CREATE TABLE IF NOT EXISTS booking_seats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  seat_id uuid NOT NULL REFERENCES seats(id) ON DELETE RESTRICT,
  trip_id uuid NOT NULL REFERENCES trips(id) ON DELETE RESTRICT,
  seat_number text NOT NULL,
  passenger_name text NOT NULL,
  status text NOT NULL DEFAULT 'booked',
  CONSTRAINT booking_seats_status_check CHECK (status IN ('booked', 'cancelled')),
  CONSTRAINT booking_seats_name_not_blank CHECK (length(btrim(passenger_name)) > 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_booking_seats_active
  ON booking_seats (trip_id, seat_number)
  WHERE status = 'booked';

CREATE INDEX IF NOT EXISTS idx_locations_name ON locations(name);
CREATE INDEX IF NOT EXISTS idx_routes_is_active ON routes(is_active);
CREATE INDEX IF NOT EXISTS idx_trips_status ON trips(status);
CREATE INDEX IF NOT EXISTS idx_seats_trip_id ON seats(trip_id);
CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_trip_id ON bookings(trip_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);
CREATE INDEX IF NOT EXISTS idx_booking_seats_booking_id ON booking_seats(booking_id);

-- Cities already used as route endpoints become autocomplete rows.
INSERT INTO locations (name, kind)
SELECT DISTINCT origin, 'city'
FROM routes
WHERE length(btrim(origin)) > 0
ON CONFLICT (name, kind) DO NOTHING;

INSERT INTO locations (name, kind)
SELECT DISTINCT destination, 'city'
FROM routes
WHERE length(btrim(destination)) > 0
ON CONFLICT (name, kind) DO NOTHING;

-- One seat row per seat for trips that do not have a map yet.
INSERT INTO seats (trip_id, seat_number, vehicle_class, status)
SELECT t.id, gs.n::text, t.vehicle_class, 'free'
FROM trips t
CROSS JOIN LATERAL generate_series(1, t.total_seats) AS gs(n)
WHERE t.total_seats BETWEEN 1 AND 2000
ON CONFLICT (trip_id, seat_number) DO NOTHING;

ALTER TABLE locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE seats ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_seats ENABLE ROW LEVEL SECURITY;

-- Locations and seat maps are public and contain no passenger identity.
DROP POLICY IF EXISTS "locations_select_public" ON locations;
CREATE POLICY "locations_select_public" ON locations
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "seats_select_public" ON seats;
CREATE POLICY "seats_select_public" ON seats
  FOR SELECT TO anon, authenticated USING (true);

-- bookings and booking_seats have no policies on purpose.
-- The anon key cannot read passenger names. The backend uses the service role.

-- ============================================================
-- DISCOVERY AND BOOKING TABLES
-- ============================================================
-- Safe to re-run. Existing rows keep their data.
-- Routes stay origin/destination text. `locations` is the autocomplete
-- catalog for those names, not a foreign key.
-- Seat rows for trips that already exist are numbered 1..total_seats.
-- Layout-based generation is used when a trip is created later.
-- Double-booking is reserved by the partial unique index below. The booking
-- write itself must still run inside one database transaction.

ALTER TABLE users ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

ALTER TABLE routes ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'bus';
ALTER TABLE routes ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

ALTER TABLE trips ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'bus';
ALTER TABLE trips ADD COLUMN IF NOT EXISTS vehicle_class text NOT NULL DEFAULT 'seater';
ALTER TABLE trips ADD COLUMN IF NOT EXISTS arrival_time timestamptz;
ALTER TABLE trips ADD COLUMN IF NOT EXISTS seat_layout jsonb NOT NULL DEFAULT '{"pattern":"2+2"}'::jsonb;
ALTER TABLE trips ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'scheduled';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'routes_mode_check') THEN
    ALTER TABLE routes
      ADD CONSTRAINT routes_mode_check CHECK (mode IN ('bus', 'train'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'trips_mode_check') THEN
    ALTER TABLE trips
      ADD CONSTRAINT trips_mode_check CHECK (mode IN ('bus', 'train'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'trips_status_check') THEN
    ALTER TABLE trips
      ADD CONSTRAINT trips_status_check CHECK (status IN ('scheduled', 'cancelled'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'city',
  code text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT locations_name_not_blank CHECK (length(btrim(name)) > 0),
  CONSTRAINT locations_kind_check CHECK (kind IN ('city', 'station')),
  CONSTRAINT locations_name_kind_unique UNIQUE (name, kind)
);

CREATE TABLE IF NOT EXISTS seats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  seat_number text NOT NULL,
  vehicle_class text,
  coach text,
  status text NOT NULL DEFAULT 'free',
  CONSTRAINT seats_status_check CHECK (status IN ('free', 'booked')),
  CONSTRAINT seats_trip_seat_unique UNIQUE (trip_id, seat_number)
);

CREATE TABLE IF NOT EXISTS bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  trip_id uuid NOT NULL REFERENCES trips(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'confirmed',
  total_price numeric(10,2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz,
  CONSTRAINT bookings_status_check CHECK (status IN ('confirmed', 'cancelled'))
);

-- status lives on the seat row of the booking so a partial unique index can
-- cover only seats that are still held. Cancelling sets status to 'cancelled'
-- and frees (trip_id, seat_number) for a new booking.
CREATE TABLE IF NOT EXISTS booking_seats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  seat_id uuid NOT NULL REFERENCES seats(id) ON DELETE RESTRICT,
  trip_id uuid NOT NULL REFERENCES trips(id) ON DELETE RESTRICT,
  seat_number text NOT NULL,
  passenger_name text NOT NULL,
  status text NOT NULL DEFAULT 'booked',
  CONSTRAINT booking_seats_status_check CHECK (status IN ('booked', 'cancelled')),
  CONSTRAINT booking_seats_name_not_blank CHECK (length(btrim(passenger_name)) > 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_booking_seats_active
  ON booking_seats (trip_id, seat_number)
  WHERE status = 'booked';

CREATE INDEX IF NOT EXISTS idx_locations_name ON locations(name);
CREATE INDEX IF NOT EXISTS idx_routes_is_active ON routes(is_active);
CREATE INDEX IF NOT EXISTS idx_trips_status ON trips(status);
CREATE INDEX IF NOT EXISTS idx_seats_trip_id ON seats(trip_id);
CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_trip_id ON bookings(trip_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);
CREATE INDEX IF NOT EXISTS idx_booking_seats_booking_id ON booking_seats(booking_id);

-- Cities already used as route endpoints become autocomplete rows.
INSERT INTO locations (name, kind)
SELECT DISTINCT origin, 'city'
FROM routes
WHERE length(btrim(origin)) > 0
ON CONFLICT (name, kind) DO NOTHING;

INSERT INTO locations (name, kind)
SELECT DISTINCT destination, 'city'
FROM routes
WHERE length(btrim(destination)) > 0
ON CONFLICT (name, kind) DO NOTHING;

-- One seat row per seat for trips that do not have a map yet.
INSERT INTO seats (trip_id, seat_number, vehicle_class, status)
SELECT t.id, gs.n::text, t.vehicle_class, 'free'
FROM trips t
CROSS JOIN LATERAL generate_series(1, t.total_seats) AS gs(n)
WHERE t.total_seats BETWEEN 1 AND 2000
ON CONFLICT (trip_id, seat_number) DO NOTHING;

ALTER TABLE locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE seats ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_seats ENABLE ROW LEVEL SECURITY;

-- Locations and seat maps are public and contain no passenger identity.
DROP POLICY IF EXISTS "locations_select_public" ON locations;
CREATE POLICY "locations_select_public" ON locations
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "seats_select_public" ON seats;
CREATE POLICY "seats_select_public" ON seats
  FOR SELECT TO anon, authenticated USING (true);

-- bookings and booking_seats have no policies on purpose.
-- The anon key cannot read passenger names. The backend uses the service role.

2# YatraGo

A bus/train seat booking platform. React frontend + FastAPI backend, backed by Supabase Auth and Postgres.

## Project Structure

```
yatrago/
├── frontend/          # React + Vite app
├── backend/           # FastAPI app
├── supabase/          # SQL schema
└── README.md
```

## One-Time Supabase Setup

Step-by-step:
1. Go to https://supabase.com and create a new project.
2. In the dashboard: Authentication → Providers → Email → make sure Email provider is enabled.
3. For testing (to skip email confirmation): Authentication → Settings → disable "Confirm email".
4. Open SQL Editor (Dashboard → SQL Editor → New Query), paste the contents of `supabase/schema.sql`, and click Run.
5. Get your keys: Settings → API:
   - **Project URL** (e.g. `https://xxxx.supabase.co`)
   - **anon/public key** (safe for frontend)
   - **service_role/secret key** (KEEP SECRET - backend only, never commit)
6. Copy these into your `.env` files (see below).

> **JWT Signing Keys Note:** New Supabase projects use asymmetric signing (ES256/RS256). The backend fetches the public key automatically from the JWKS endpoint. You do NOT need `SUPABASE_JWT_SECRET` for new projects. Legacy projects using HS256 need to set `SUPABASE_JWT_SECRET` in `backend/.env`.

## Backend Setup

```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env and fill in SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY
uvicorn app.main:app --reload --port 8000
```

API docs available at: http://localhost:8000/docs

## Seed Database

After setting up the backend and running the schema:

```bash
cd backend
source venv/bin/activate
python -m scripts.seed_data
```

This inserts 5 routes and ~15 trips (idempotent — safe to run multiple times).

### First admin

Nobody can sign up as an admin. After `supabase/schema.sql` has been applied, create the first admin once:

```bash
cd backend
source .venv/bin/activate
python -m scripts.seed_admin
```

Put `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env` first. See `backend/.env.example`. That file stays out of git.

The script connects with `DATABASE_URL` through psycopg. It creates the Auth user only when that email is not already in `auth.users`, hashes the password in Postgres, and marks the email confirmed. It then sets `public.users.role` to `admin`. Running it again does not change the password. It only makes sure the role is admin. Do not run it from application startup. Sign in afterward on the normal login page. The password is stored in `auth.users`, not in `public.users`.

## Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
# Edit .env: add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
```

App runs at: http://localhost:5173

## Environment Variables

### backend/.env
```
ENVIRONMENT=development
FRONTEND_ORIGIN=http://localhost:5173
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key   # SECRET - never commit
DATABASE_URL=postgresql://postgres.your-project-ref:your-db-password@aws-0-your-region.pooler.supabase.com:5432/postgres?sslmode=require
ADMIN_EMAIL=you@example.com                       # seed_admin.py only
ADMIN_PASSWORD=choose-a-long-password             # seed_admin.py only, never commit
# SUPABASE_JWT_SECRET=your-jwt-secret             # Only for legacy HS256 projects
```

### frontend/.env
```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key              # Safe for frontend
VITE_API_BASE_URL=http://localhost:8000/api/v1
```

⚠️ **Never** put `SUPABASE_SERVICE_ROLE_KEY` in frontend files. Only use the anon key there.

## How to Verify It Works

Work through this checklist in order:

1. **Health check:** `curl http://localhost:8000/health` → `{"status":"ok","environment":"development"}`

2. **Trips (after seeding):**
   - `curl http://localhost:8000/api/v1/trips` → list of trips with route info
   - `curl "http://localhost:8000/api/v1/trips?origin=Delhi"` → filtered trips
   - `curl "http://localhost:8000/api/v1/trips?date=YYYY-MM-DD"` → trips for a date
   - Run seed twice — no duplicates appear
   
3. **Single trip:** `curl http://localhost:8000/api/v1/trips/<valid-id>` → trip detail
   - `curl http://localhost:8000/api/v1/trips/not-a-uuid` → 404 JSON (not 500)

4. **Auth protection:**
   - `curl http://localhost:8000/api/v1/me` → 401 JSON
   - Sign up on the frontend, then in Profile → "Test backend login" → shows uid, email, role

5. **Frontend checks:**
   - Home page shows "✓ Backend: online" when backend is running
   - Home page shows "✗ Backend: unreachable" when backend is stopped
   - Sign up → verify email (if confirmation enabled) → log in → log out → log in again works
   - After signup/login, refreshing the page keeps you logged in
   - Browse trips, click a trip card → detail page works
   - Trip filters (origin, destination, date) narrow the list
   - Loading spinner appears while fetching; error message on network failure; "No trips found" when empty

6. **Seed idempotency:** `python -m scripts.seed_data` run twice → same trip count in DB

7. **Tests:** `cd backend && pytest` → passes (at minimum the health test)

8. **Security check:** Grep the repo for the service-role key string — it must not appear in any frontend file or git-tracked file.

## Architecture

### Backend (FastAPI)
```
api/      ← HTTP layer: validates input, calls service, returns response
services/ ← Business logic: filtering, mapping, orchestration
repos/    ← Database layer: only place that touches Supabase
```

### Frontend (React)
```
pages/    ← Compose components, no direct network calls
services/ ← All network and Supabase calls live here
context/  ← Auth state (AuthContext + useAuth hook)
```

## Running Tests

```bash
cd backend
source venv/bin/activate
pytest
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + Vite, react-router-dom v6, @supabase/supabase-js |
| Backend | FastAPI, Uvicorn, supabase-py |
| Auth | Supabase Auth (Email/Password) |
| Database | Supabase Postgres |
| JWT Verification | PyJWT with JWKS (ES256/RS256) or HS256 fallback |

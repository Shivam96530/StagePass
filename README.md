# StagePass — Event Ticket Booking System

A full-stack ticket-booking kata with a React/Tailwind website, Node.js/TypeScript REST API, PostgreSQL persistence, JWT authentication, and transaction-safe seat inventory.

**The product:** discover upcoming concerts, theatre, sports and conferences; search by venue, category, date and price; book whole-number quantities; review and cancel your own reservations. Administrators can create and edit events, add seats, and delete events **only when no booking history would be lost**. There is no payment integration: amounts are reservation totals, not charges.

**Architecture note:** The REST endpoints are implemented as **Next.js App Router route handlers running on Node.js/TypeScript**, not as a separate Express/NestJS process. The requested endpoint paths and behaviors are implemented; if the assessment interprets Express/NestJS as mandatory rather than illustrative, this framework choice must be cleared with the evaluator.

- [Product requirements](docs/PRD.md) · [Test report](docs/TEST_REPORT.md) · [Baseline audit and remediation](docs/INDEPENDENT_AUDIT.md)

## What matters in the implementation

- **Atomic inventory:** Bookings, cancellations, capacity edits, and deletion decisions lock the relevant PostgreSQL rows. Database checks enforce `0 <= seats_available <= total_seats` and `total_price_cents = unit_price_cents × tickets`.
- **Clear booking rules:** 1 or more whole tickets, never more than remaining availability, and never after the event starts. Only the owner can cancel before showtime; calling cancel without a quantity cancels the entire booking once and restores all its seats, while an optional `{ "tickets": N }` body supports partial cancellation from **My bookings** or the API (releasing those seats and recalculating the locked order total).
- **Reconciled seed inventory:** Seeded event capacities (`total_seats - seats_available`) are backed 1:1 by realistic 1–6 ticket confirmed `bookings` rows (`2,441` tickets sold across `701` confirmed orders and `1` cancelled order), ensuring Admin dashboard metrics (`Tickets Sold`, `Seats Remaining`, and `Confirmed Revenue`) reconcile cleanly with live event availability.
- **Token security:** A random `JWT_SECRET` is mandatory. Passwords use bcrypt; JWTs use HS256. Every protected request rechecks the current database role and revocation version. Signing out invalidates issued tokens. Browsers use an httpOnly, SameSite cookie; bearer tokens remain available to API clients but are **not stored in browser `localStorage`**.
- **Protected REST contract:** `/api/events` and `/api/events/search` require login. The public homepage is a server-rendered *preview*; guest filters operate on that preview without an extra public event API.
- **One coherent UI:** Day/night modes use semantic tokens across the homepage, details, auth, bookings, admin, dialogs and mobile layouts, backed by a StagePass SVG browser favicon (`src/app/icon.svg`) and local event artwork in `public/images/`. The site opens in light mode by default, and a single-click sun/moon icon in the header toggles dark mode and persists across every page and reload. Event-card hover/focus blends the poster into a soft category glow; concert equalizers, a theatre marionette and a sports ball animate only on interaction, with reduced-motion support.

## Run locally

**Prerequisites:** Node.js 22+, npm, PostgreSQL 15+.

```bash
# 1. Install dependencies
npm ci

# 2. Copy configuration and generate your own random signing key
cp .env.example .env
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
# Put that output in .env as JWT_SECRET=... (at least 32 characters),
# and set DATABASE_URL to your local PostgreSQL connection string (e.g. app_db).
# .env is ignored by Git.

# 3. On a NEW database, apply the committed schema and optional local demo data
npm run db:migrate
npm run db:seed

# 4. Start the frontend and REST API together
npm run dev
# Open http://localhost:3000
```

The development seed is idempotent and **refuses to run with `NODE_ENV=production`**. It provides sample events (including low-stock, sold-out and past examples) and local-only accounts:

| Role | Email | Password |
| --- | --- | --- |
| Buyer | `alex@example.com` | `UserPass123!` |
| Admin | `admin@stagepass.dev` | `AdminPass123!` |
| Another buyer | `maya@example.com` | `UserPass123!` |

**Never deploy a database containing those demo accounts to a public environment.** For a real admin, register your own account and, with operator database access, run `ADMIN_EMAIL=you@example.com npm run db:promote-admin`. Then sign in again. Production cookies default to `Secure`; use HTTPS.

For production: `npm run build && npm run start`. Set `DATABASE_URL` and a unique, secret `JWT_SECRET` in the deployment environment; missing configuration stops the build. If this project already has tables created via `drizzle-kit push`, use a fresh database for the committed initial migration rather than applying the initial migration to existing tables.

## API at a glance

All protected endpoints accept `Authorization: Bearer <token>` **or** the browser session cookie. Success responses return the resource; errors return a human-readable `error`, `code`, and optional field `details`.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/register`, `/api/auth/login` | Public | Create an attendee account / obtain a JWT |
| POST | `/api/auth/logout` | Session | Revoke current account sessions; clear cookie |
| GET | `/api/auth/me` | Signed in | Current account |
| GET | `/api/events` | Signed in | Upcoming events by default |
| GET | `/api/events/search` | Signed in | `q`, `name`, `venue`, `category`, `startDate`/`endDate`, `minPrice`/`maxPrice`, `sort` |
| GET | `/api/events/:id` | Signed in | Event details |
| POST | `/api/events` | Admin | Create unique event code |
| PUT | `/api/events/:id` | Admin | Edit details; seat changes preserve reservations |
| DELETE | `/api/events/:id` | Admin | Delete only if it has **no bookings**; otherwise `409` |
| POST | `/api/events/:id/add-seats` | Admin | Add whole-number capacity `{ "seats": 50 }` |
| POST | `/api/events/:id/book` | Signed in | Reserve `{ "tickets": 2 }` atomically |
| GET | `/api/bookings/me` | Signed in | The caller's bookings |
| POST | `/api/bookings/:id/cancel` | Booking owner | Cancel booking (all tickets by default, or `{ "tickets": N }` subset) before start |
| GET | `/api/admin/stats` | Admin | Aggregate operating metrics |
| GET | `/api/health` | Public | Database readiness |

Example bearer flow:

```bash
TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"alex@example.com","password":"UserPass123!"}' \
  | node -p 'JSON.parse(require("fs").readFileSync(0,"utf8")).token')

curl -H "Authorization: Bearer $TOKEN" http://localhost:3000/api/events
curl -H "Authorization: Bearer $TOKEN" \
  'http://localhost:3000/api/events/search?category=concert&maxPrice=100'
# POST /api/events/<event-id>/book with JSON {"tickets":2};
# the returned booking id is used with POST /api/bookings/<booking-id>/cancel.
```

Prices in requests use dollars; PostgreSQL stores integer cents and snapshots the unit and total at booking time. Search excludes past events by default even if a start-date filter is supplied.

## Tests and reproducibility

```bash
npm test                    # 50 tests: domain, JWT, real-Postgres services and route handlers
npm run lint
npx next typegen
npm exec tsc -- --noEmit --pretty false
npm run build

# Optional real-browser verification against a running, locally seeded app:
npx playwright install --with-deps chromium
npm run screenshots         # browser booking/cancellation + 21 genuine captures
```

The browser script tests default-light startup (even on dark-mode devices), single-click sun/moon toggling, persistence across routes and reloads, computed colors, category hover animations, reduced motion, registration, a 2-seat booking, cancellation, and admin access. It deletes its disposable user and bookings afterwards. CI runs migrations, unit/integration tests, lint, typegen, TypeScript and the production build on a fresh PostgreSQL service; browser screenshots are a separately reproducible local check.

See [docs/TEST_REPORT.md](docs/TEST_REPORT.md) for the executed matrix and remaining production-hardening scope.

### Issues identified & resolved during final review

- **Seed inventory vs. booking ledger reconciliation:** The initial sample events implied `2,441` reserved seats (`total_seats - seats_available`) while `bookings` contained only `9` confirmed tickets (`$1,117.50`), causing Admin KPI totals to disagree with event availability. All 9 seeded events are now reconciled 1:1 with `701` realistic 1–6 ticket confirmed orders (`2,441` tickets sold, `$318,019.50` confirmed revenue, `330` upcoming seats remaining).
- **Optional partial ticket cancellation:** Added `{ "tickets": N }` support to `POST /api/bookings/:id/cancel` and the **My bookings** cancel modal inside the same `FOR UPDATE` transaction—preserving single-click full cancellation by default while letting attendees release individual seats from multi-ticket orders.
- **SQL stats aggregation & codebase cleanup:** Moved `getAdminStats` event metrics from Node memory into PostgreSQL SQL aggregation, extracted shared `parseJsonBody`/`AuthForm` helpers, removed unused `React` imports, and split the Admin console and Discovery client into focused components.
- **Assets & browser icon:** Added the 8 poster assets in `public/images/` and [src/app/icon.svg](src/app/icon.svg) for browser tabs and link previews.

### Git history note

This repository (`Shivam96530/StagePass`) starts from the initialized project import (`bc5f268`) followed by incremental co-authored commits covering PostgreSQL verification, poster assets, browser screenshots, the favicon, reconciled seed data, partial cancellation, and code modularization. See [docs/INDEPENDENT_AUDIT.md](docs/INDEPENDENT_AUDIT.md) for the earlier baseline audit context.

## Screenshots — captured from the running application

*(Note: `08-admin-console.png` and `16-night-admin-console.png` were captured prior to the seed ledger reconciliation and partial-cancellation update; re-run `npm run screenshots` locally to refresh them.)*

| Day mode | Night mode |
| --- | --- |
| <img src="docs/screenshots/01-discover.png" alt="StagePass event discovery in day mode" width="470" /> | <img src="docs/screenshots/11-night-discover.png" alt="StagePass discovery in night mode" width="470" /> |
| <img src="docs/screenshots/02-event-detail.png" alt="Day-mode event detail" width="470" /> | <img src="docs/screenshots/13-night-event-detail.png" alt="Night-mode event detail" width="470" /> |
| <img src="docs/screenshots/08-admin-console.png" alt="Day-mode admin console" width="470" /> | <img src="docs/screenshots/16-night-admin-console.png" alt="Night-mode admin console" width="470" /> |
| <img src="docs/screenshots/05-booking-summary.png" alt="Two-ticket booking summary" width="470" /> | <img src="docs/screenshots/21-night-booking-summary.png" alt="Night-mode booking summary" width="470" /> |

[Mobile day](docs/screenshots/10-mobile.png) · [Mobile night](docs/screenshots/18-night-mobile.png) · [Theatre hover](docs/screenshots/19-night-theatre-hover.png) · [Sports hover](docs/screenshots/20-night-sports-hover.png) · [Confirmation](docs/screenshots/06-booking-confirmed.png) · [My Bookings](docs/screenshots/07-my-bookings.png) · [Admin form](docs/screenshots/09-admin-form.png). All 21 PNG files are in `docs/screenshots/`.

## My AI Usage

**Tool:** AI coding assistants (including Antigravity in this local setup, audit, and refinement session, alongside the AI assistant used on the initial prototype). No code was copied from another candidate or public solution.

**How:** AI assisted with translating kata business rules, PostgreSQL row-locking and constraint verification, diagnosing the seed-ledger arithmetic mismatch, adding optional partial ticket cancellation, modularizing oversized React components, and running the Vitest, ESLint, TypeScript, and Playwright checks.

**Reflection:** AI sped up iteration and test authoring, while human review and database-backed tests caught real gaps—such as verifying seat-inventory math directly against PostgreSQL and matching Admin KPIs to the underlying `bookings` rows. Commits in this repository include `Co-authored-by: Antigravity <antigravity@noreply.local>`.

**AI transcript status:** `prompts/antigravity-session.jsonl` contains the raw, unedited export (with credentials, personal details, and local file paths redacted) of the Antigravity verification, debugging, and refinement session. Earlier coding sessions used to author the initial baseline are not available in this environment; add those original raw session exports to `prompts/` before final submission if required by the evaluator.

## Deliberate scope boundaries

The assignment does not request payments, reserved seat maps, email delivery, rate limiting, booking idempotency keys or a per-order cap below availability. They are **not** claimed here. The site accepts whole ticket counts up to available seats (with an existing database-safe maximum), records reservation totals, and stops cancellation when the event starts. Production use would additionally require abuse protection and a payment/refund policy. See the [PRD](docs/PRD.md) for the complete scope.

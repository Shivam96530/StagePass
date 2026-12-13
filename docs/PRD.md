# Product Requirements Document — StagePass

**Version:** 2.0 · **Status:** Implemented and tested locally · **Scope:** Incubyte Event Ticket Booking System TDD kata

## 1. Purpose

StagePass lets an authenticated attendee find an upcoming event, reserve a valid number of tickets at a known price, see a durable booking reference, and cancel before showtime. An administrator manages events and capacity without being able to overwrite outstanding reservations or erase customer booking history. A responsive React interface supports the complete flow.

The product is a **reservation system**, not a payment processor. Displayed totals are booking-time price snapshots; no money is charged or refunded.

## 2. Users and outcomes

| User | Goal | Success condition |
| --- | --- | --- |
| Guest | Understand the product and explore an upcoming preview | Sees an event catalogue and sign-in/register actions, but protected REST APIs return `401` |
| Attendee | Find and reserve a live event | Can filter, select whole tickets, confirm, and find the order in My Bookings |
| Attendee changing plans | Cancel their own booking | Confirmed booking becomes cancelled before event start; seats return exactly once |
| Administrator | Manage events and capacity | Can create/update/delete unbooked events, add seats, and see operating totals; cannot erase booking history |
| Reviewer | Verify correctness | Can run tests against PostgreSQL, inspect genuine red–green commits, follow the browser flow and read the test evidence |

## 3. Requirements and acceptance criteria

### Identity

- `POST /api/auth/register` creates an attendee account with a unique email and bcrypt-hashed password. The caller cannot self-assign the admin role.
- `POST /api/auth/login` verifies credentials and issues an HS256 JWT. Wrong email or password receives the same generic response and a bcrypt comparison.
- The browser uses an httpOnly SameSite cookie; CLI clients can send a bearer token. A strong `JWT_SECRET` is required at build/startup. Protected requests check the current user, role and session version in PostgreSQL. Logout increments that version so previously issued tokens stop working.
- Only an operator with database access can promote a registered account to admin; the published demo seed refuses to run in production.

### Events

| Method | Path | Role | Acceptance |
| --- | --- | --- | --- |
| GET | `/api/events` | Signed-in user | Upcoming events, chronological by default; archived events only by explicit `includePast=true` |
| GET | `/api/events/search` | Signed-in user | Combine keyword/name, venue or city, category, date range and price range; `startDate` never removes the upcoming-only default |
| GET | `/api/events/:id` | Signed-in user | One event or clear not-found response |
| POST | `/api/events` | Admin | Creates unique, uppercase event code; duplicate returns `409` |
| PUT | `/api/events/:id` | Admin | Metadata-only changes never rewrite availability. Seat/capacity edits preserve reserved seats under an event-row lock |
| DELETE | `/api/events/:id` | Admin | Deletes only when the event has **no** booking history; otherwise returns `409` |
| POST | `/api/events/:id/add-seats` | Admin | Adds a positive whole number to both total and available capacity atomically |

Every event has a UUID, code, name, venue, category, date/time, price in cents, total capacity, available seats and optional presentation fields. PostgreSQL enforces code uniqueness and `0 <= seats_available <= total_seats`.

**Public preview decision:** The `/` page server-renders upcoming promotional event data. Guest filters work on that already-rendered preview; the REST endpoints above remain protected. There is no public `/api/events/catalog` duplicate endpoint.

### Bookings

| Method | Path | Role | Acceptance |
| --- | --- | --- | --- |
| POST | `/api/events/:id/book` | Signed-in user | `{ "tickets": 2 }`; positive whole number no greater than available seats; event has not started; one confirmed booking, tickets deducted atomically |
| GET | `/api/bookings/me` | Signed-in user | Only the caller's bookings, each with reference, event, count, snapshot total, timestamp and status |
| POST | `/api/bookings/:id/cancel` | Owner | Before event start; cancels full booking by default (`cancelled`, restores all seats) or optional `{ "tickets": N }` subset (recalculates total and restores `N` seats) |

A booking snapshots unit price and `unitPriceCents × tickets` in integer cents. A database check rejects inconsistent totals. Invalid requests return clear errors **without changing availability**. Sold-out and started event cards disable booking; expired/cancelled reservations cannot be cancelled again.

## 4. Technical design

| Layer | Implementation |
| --- | --- |
| API | Node.js/TypeScript REST via Next.js 16 App Router handlers |
| Frontend | React 19, HTML5, Tailwind CSS v4, responsive client interactions |
| Data | PostgreSQL 15+, Drizzle ORM, committed SQL migration |
| Auth | `jose` JWT + bcrypt; revocable database-backed session version |
| Validation | Zod input schemas plus pure business-rule evaluators |
| Testing | Vitest domain/auth, PostgreSQL service/route integration, real Playwright browser walkthrough |

**Framework caveat:** The assessment names Express/NestJS in parentheses for the Node.js/TypeScript option. StagePass uses Next.js route handlers instead of a separate Express/NestJS process. The REST paths and behavior match; if the parenthetical is a hard framework rule, this choice needs explicit evaluator acceptance or a backend framework change.

### Inventory transaction

1. Lock the event row (`SELECT … FOR UPDATE`).
2. Check current event time and available seats; calculate the integer-cent total.
3. Decrement seats and insert the booking inside the same transaction.
4. On cancellation, lock the booking and event rows, check owner/status/time, mark cancelled and restore seats in one transaction.
5. Admin updates take the **same event lock**; metadata edits do not touch seat fields. Deletion locks the event and rejects if any booking exists; the booking foreign key also uses `ON DELETE RESTRICT`.

This prevents the previously reproducible admin-rename race that could overwrite a concurrent booking's seat decrement. The database constraints are the final line of defense.

## 5. Interface and design

- **Discover:** photographic hero, search/filters, category tabs, event cards with date, venue, all-in price, live stock, sold-out or low-stock states, and a Book action.
- **Event details:** shareable URL, description, date/venue facts, seating meter, cancellation policy and reservation panel.
- **Booking:** quantity selector, order total before confirmation, clear invalid-state messages and digital reference on success.
- **My Bookings:** confirmed/cancelled/past views, amount snapshots, ownership-scoped cancellation and confirmation.
- **Admin:** server-side guarded console with event CRUD, add-seats control and explicit deletion protection.
- **Day/night theme:** one navbar control affects every route, form, modal and mobile screen. Opens in light mode by default; a simple sun/moon icon toggles dark mode in a single click and persists across navigation and reloads. Both palettes maintain readable text and native control styling.
- **Immersive card interaction:** hovering or keyboard-focusing an event gently blends its poster with a category-colored background. Concert equalizers, theatre marionette, sports ball and other small SVG motifs use transform/opacity animations; `prefers-reduced-motion` disables nonessential movement.

## 6. Definition of done and evidence

- **50/50** Vitest checks: input/domain rules, partial/full cancellation, auth, real PostgreSQL oversell/race/deletion/constraints, role guards and route-handler flows.
- Production build, TypeScript, ESLint, and the healthcheck pass.
- A fresh database successfully applied the committed Drizzle migration.
- A Playwright walkthrough captured **21 real screenshots** and verified registration, booking, cancellation, admin access, theme persistence, default-light single-click toggling, reduced motion and category hover animations (`admin` captures predate the later seed-ledger reconciliation).
- The `Shivam96530/StagePass` repository holds co-authored commits starting from `bc5f268`; earlier baseline audit notes are preserved in [INDEPENDENT_AUDIT.md](INDEPENDENT_AUDIT.md).
- `README.md` contains setup, screenshots, an API overview, a test report link and "My AI Usage".

### Remaining mandatory handoff item

`prompts/antigravity-session.jsonl` holds the redacted raw export of the local setup/audit/refinement session, while raw exports from earlier baseline sessions are not present in this environment. Those earlier exports must be supplied if required for final assessment submission. See the [test report](TEST_REPORT.md) for test evidence and the [historical audit](INDEPENDENT_AUDIT.md) for remediation context.

## 7. Explicit non-goals

No payment processing, refunds, seat maps, emails, waitlists, rate limiting, booking idempotency keys, or arbitrary 8–10 ticket cap (the kata only requires whole tickets from 1 through current availability). They are not claimed as implemented. Additional abuse protection and a payment/refund policy are required for real-money production use.

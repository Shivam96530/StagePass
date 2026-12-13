# StagePass — executed test report

**Result:** 50/50 Vitest tests pass (4 files), TypeScript and ESLint pass, production build and database healthcheck pass, a committed migration creates the schema on a fresh PostgreSQL database, and the real-browser walkthrough passes with 21 captured screenshots.

## Reproduce

```bash
# On a fresh PostgreSQL database after configuring .env:
npm ci
npm run db:migrate
npm test
npm run lint
npx next typegen
npm exec tsc -- --noEmit --pretty false
npm run build

# Browser walkthrough after running the local dev seed and app:
npm run db:seed
npm run dev
npx playwright install --with-deps chromium
npm run screenshots
```

CI runs the migration, `npm test`, lint, typegen, typecheck and production build with PostgreSQL 15. The browser walkthrough is reproducible locally; CI does not claim to run a browser without installing Chromium.

## Automated test matrix

| File | Tests | Evidence |
| --- | ---: | --- |
| `src/lib/__tests__/domain.test.ts` | 27 | Email normalization, code/price validation, integer tickets, last seat, sold-out/past booking rejection, owner-only full/partial cancellation, no double cancel, search ranges and bounded text |
| `src/lib/__tests__/auth.test.ts` | 5 | Bcrypt hashing, JWT claims and tamper rejection, fail-closed missing secret, production Secure cookie |
| `src/lib/__tests__/services.integration.test.ts` | 12 | **Real PostgreSQL**, two buyers racing for one seat, admin rename interleaved with booking, capacity preserving reservations, deletion protection, past-event search, literal `%`/`_`, direct DB constraint rejection, deleted/demoted user and logout revocation |
| `src/lib/__tests__/api.integration.test.ts` | 6 | **Real route handlers + PostgreSQL:** registration, login, cookie/bearer auth, protected reads, admin guards, CRUD/unique code, add seats, invalid bookings leave seats untouched, past event, booking snapshot, cancellation ownership, partial ticket cancellation, and one-time restoration |
| **Total** | **50** | **All passing** |

The second red–green loop is visible in Git: `2433934` records the failing 120-character search test and `8a03845` contains the parser fix. The earlier `ad59de6` commit contains 11 failing real service/auth regressions; `7fdb5a7` makes all 40 tests then present pass. The pre-existing baseline is explicitly **not** passed off as test-first work.

## Real-browser coverage and screenshots

`scripts/capture-screenshots.ts` runs against a locally seeded production build. It creates a disposable attendee through the real registration form, books two tickets, verifies confirmation and My Bookings, cancels the booking, signs in as the local admin, and deletes the disposable account/booking afterward. It checks that day/night mode changes **computed canvas color**, persists through navigation and reload, opens in light mode by default and switches on a single click of the sun/moon icon, applies to registration, booking dialog, admin and mobile, and honors reduced-motion. A normal-motion browser confirms `equalize`, `marionette` and `sports-bounce` animations on the appropriate cards.

| Screen | Day | Night / interaction |
| --- | --- | --- |
| Discover | `01-discover.png` | `11-night-discover.png`, `12-night-concert-hover.png` |
| Event details | `02-event-detail.png` | `13-night-event-detail.png` |
| Search/filter | `03-search-and-filters.png` | Category-tinted hover states throughout |
| Register | `04-register.png` | `14-night-register.png` |
| Booking summary | `05-booking-summary.png` | `21-night-booking-summary.png` |
| Confirmation | `06-booking-confirmed.png` | — |
| My Bookings | `07-my-bookings.png` | `15-night-my-bookings.png` |
| Admin console/form | `08-admin-console.png`, `09-admin-form.png` | `16-night-admin-console.png`, `17-night-admin-form.png` |
| Mobile (390 px) | `10-mobile.png` | `18-night-mobile.png` |
| Theatre/sports hover | — | `19-night-theatre-hover.png`, `20-night-sports-hover.png` |

All listed images are real PNGs in [`docs/screenshots/`](screenshots/) captured from the running app; no mockups are represented as test evidence. The script reports **21 captures** and cleans up its temporary user and bookings. Color contrast of themed category badges was checked via computed browser styles after a screenshot review detected and corrected a blue/purple contrast regression.

## Business rule → evidence

| Rule | Test |
| --- | --- |
| Unique event code on create and update | Route integration: duplicate POST / duplicate-code PUT → `409` |
| Whole ticket count ≥ 1 and within seats | Domain tests and route integration for `0`, `-1`, `1.5`, numeric string and over-availability |
| Invalid booking leaves seats unchanged | Route integration reads availability before and after rejected requests |
| No booking after event start | Domain test and past-event route integration |
| Stored snapshot = price × ticket count | Domain/unit, route integration and PostgreSQL constraint |
| Concurrent buyers cannot oversell | Two-buyer PostgreSQL test with one final seat |
| Admin edit cannot undo a booking | PostgreSQL transaction interleaving test; same row lock across writers |
| Cancellation owner only, before event, once | Domain and route/service integration tests |
| Optional partial cancellation (`{ "tickets": N }`) | Domain tests and route integration (`book 3 -> cancel 1 -> full cancel remaining 2`) |
| Cancellation returns exact seats | Route integration + browser E2E; database checks capacity |
| Event with bookings cannot be deleted | Service and route integration; restrictive FK |
| No stale admin permissions after demotion/logout | PostgreSQL role/version tests and logout route verification |
| Theme affects every route and respects motion settings | 21-screenshot browser walkthrough, computed styles and animation-name assertions |

**Known limits:** No claim of 100% code coverage, payment flow, distributed rate limiting or idempotency is made. Authentication and booking APIs are exercised; external deployment and raw AI transcript collection require operator action before a final company submission.

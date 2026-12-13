# StagePass — baseline audit and remediation record

This document records findings against the **imported baseline** (`ae5bbb4`) from the earlier audit phase, not vulnerabilities asserted to exist in the current build. The baseline had 27 passing unit tests but no database integration tests; the current repository (`Shivam96530/StagePass`, starting at `bc5f268`) has 50 passing tests, a fresh-database migration, reconciled seed inventory (`701` confirmed orders), and 21 browser screenshots. See [TEST_REPORT.md](TEST_REPORT.md).

## Confirmed baseline findings and current resolution

| Baseline finding | Severity | Current state / evidence |
| --- | --- | --- |
| A source-visible fallback JWT key was used when `JWT_SECRET` was missing | Critical | **Fixed.** Build/start fail without a strong secret; `signAccessToken` also fails closed. Local `.env` is ignored by Git. Auth test verifies rejection when the key is absent. |
| Admin PUT could write stale `seatsAvailable` and undo a concurrent booking | Critical | **Fixed.** `updateEvent` locks the same event row as bookings; metadata-only edits do not write capacity. Real PostgreSQL race and direct-capacity tests prove the invariant. |
| Deleting an event cascaded away confirmed booking history | Critical | **Fixed.** `DELETE` takes the event lock, returns `409` when any bookings exist; the FK is `ON DELETE RESTRICT`. Route and service tests cover it. |
| Published demo admin credentials could be seeded into production | Critical when deployed | **Mitigated.** Demo seed refuses `NODE_ENV=production`; production admin is created from a registered account via operator-only `db:promote-admin`. Demo accounts are still published for **local assessment only**. Never deploy a locally seeded database publicly. |
| `startDate` removed the upcoming-only search predicate | High | **Fixed.** Search always keeps `eventDate > now` unless explicit `includePast=true`. PostgreSQL integration test covers an older `startDate` and a past fixture. |
| Browser JWT also persisted in `localStorage`; Secure cookie off by default | High | **Fixed.** Browser uses only an httpOnly cookie; production sets `Secure` by default. Bearer token remains available to API consumers. |
| Old admin-role JWT remained valid after account deletion, role change or logout | High | **Fixed.** Every protected request looks up the current user/role/session version; logout increments version. Database and route tests exercise revocation. |
| PostgreSQL lacked capacity and booking-total check constraints | High | **Fixed.** Committed migration checks `available <= total` and `total = unit × tickets`; integration tests try invalid writes directly. Cancellation no longer silently grows venue capacity. |
| Public `/api/events/catalog` duplicated protected event APIs | Assessment ambiguity | **Removed.** `/api/events` and `/api/events/search` require authentication. The public homepage remains a server-rendered preview; guests filter that already-rendered set locally. |
| Search `%`/`_` wildcards were unescaped and terms unbounded | Medium | **Fixed.** ILIKE terms are escaped; free-text filters are limited to 120 characters. Two additional real red–green tests cover this. |
| No real screenshots, Git history, `.gitignore`, env template, migrations, CI or test script | Submission risk | **Partially addressed locally.** `.gitignore`, secret-safe env template, committed migration, CI workflow and `npm test`/`npm run screenshots` are present (`docker-compose.yml` was intentionally removed to rely directly on local PostgreSQL). Local Git repo initialized; screenshots and public repository URL or distributable bundle still need to match final submission. |
| PRD claimed route verification that did not exist | Integrity risk | **Fixed.** The PRD and README now cite specific service/route tests and the reproducible browser run, not a fictitious coverage percentage. |

### Why the original inventory race was real

With 5 total and 5 available seats, the baseline admin edit read 5 outside a transaction while a customer booked 2 under a row lock. The booking committed availability 3; the admin then wrote its stale 5 back, allowing 7 confirmations for 5 physical seats. The failing PostgreSQL regression was committed in `ad59de6`; the locked update in `7fdb5a7` made it pass. A separate test proves direct admin capacity changes preserve already-reserved seats.

## Genuine TDD evidence

- `ae5bbb4`: honest imported baseline, not presented as a reconstructed test-first history.
- `ad59de6` (**red**): 11 failing regressions for JWT, concurrency, deletion, search and constraints.
- `7fdb5a7` (**green**): 40 passing tests after auth/booking fixes.
- `2433934` (**red**): bounded-search test fails; PostgreSQL wildcard test passes.
- `8a03845` (**green**): 47 passing tests after the parser bound.

Every AI-assisted commit has a `Co-authored-by` trailer. Build, lint, typecheck, real-browser screenshot run and a healthcheck have been rerun after UI work.

## Remaining honest limitations

These items are **not** part of the kata's required behavior and are not claimed as delivered: distributed auth rate limiting, booking idempotency keys, payment/refund processing, and a per-order cap stricter than available seats. Production launch would need an abuse-control and payment policy. Initial sample seed values represent a staged catalogue, not a complete real-world historical transaction ledger.

**Submission blocker:** `prompts/antigravity-session.jsonl` contains the redacted raw export of the local verification/setup session, while `prompts/` still lacks raw exports of *every* earlier coding session. Those earlier tool exports must be added by the session owner if available; this repository does not fabricate earlier transcripts. A public repository or Git-bundle link must also be provided with final submission.

**Framework note:** The kata's Node.js option mentions Express/NestJS; this implementation uses Next.js App Router route handlers. The REST paths, auth, database and business rules are implemented, but a strictly literal framework rubric could still require an approved change.

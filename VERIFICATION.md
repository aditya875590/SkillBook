# Verification — 2026-12-01

## Passwordless Google signup/sign-in

Targeted Java 21 tests passed: **23 tests, zero failures/errors/skips** across
`GoogleAccountTest`, `GooglePasswordlessIntegrationTest`, and
`AdvancedJourneyIntegrationTest`. The frontend production build passed.

New coverage verifies new Google signup, repeat login, authenticated HttpOnly
browser sessions, automatic verified-email linking of existing student/tutor
accounts, preserved role/identity/password login, and rejection of unverified
emails, deactivated accounts, conflicting Google subjects and automatic admin
linking. Google token decoding is mocked; real Google UI verification remains a
manual check after restarting the backend. This supersedes the older baseline's
explicit-link requirement for student/tutor password accounts.

## Startup checksum correction

The user's PostgreSQL startup log reported V16 applied with checksum
`-555139909`, while the edited local file resolved to `1393256126`.
The difference was exactly the added `CHECK(student_id<>tutor_id)` constraint.
V16 was restored to its applied contents, and the constraint moved to
`V17__distinct_conversation_participants.sql`. The restored checksum was checked
locally. No database repair, history update, or migration was executed by the
agent for this correction; runtime verification of V17 is pending.

## Request-based communication update

Final Java 21 `SKILLBOOK_BROWSER_TEST=1 mvn verify` completed successfully:
**170 Java tests discovered, 169 passed, 1 skipped, zero failures/errors**.
The skipped test is `PostgresConcurrencyTest` because Docker is unavailable.
All **8 Playwright scenarios** passed inside the Java browser-suite launcher.
`npm run build` and `git diff --check` also passed.

New server coverage verifies:

* Teacher approval before messaging, private history and calling.
* Teacher-only call initiation, including rejection of approved students' attempts.
* Duplicate pending request rejection and idempotent acceptance without duplicate conversations.
* Unauthorized acceptance, declined/cancelled/expired requests, and new requests after closure.
* Real-slot consultation rescheduling, unchanged server-calculated price, and approval before checkout.
* Image upload authorization, participant-only download and unsupported-file rejection.

Updated browser journeys verify:

* Guest request draft survives login; teacher reviews and accepts through Requests.
* Both inboxes unlock live; students do not see call initiation controls.
* Messages persist and exchange between independent browser sessions.
* Separate mobile list/detail views and viewport-contained desktop/mobile composer.
* Teacher-originated audio/video calls connect to the student; rejection, media denial,
  device switching, synthetic screen sharing and late-media cleanup still pass.
* Lesson approval followed by sandbox gateway-fixture settlement and existing lesson tools.

The first browser run exposed a real mobile CSS regression: the sidebar remained
visible beside the opened thread, and viewport resize could retain a stale height.
Both were fixed; the final run passed without retries or relaxed layout assertions.

[Desktop/mobile/call screenshots](docs/screenshots/README.md) were captured from
the actual test application. These are synthetic-media browser tests, not
physical-device or cross-network TURN verification.

Migration V16 has **not** been executed on PostgreSQL or a configured application
database. Provider sandbox transactions, physical devices/mobile keyboards,
Safari/Firefox and TURN remain external checks.

## Previous extension baseline — 2026-11-30

The following baseline details are retained for context; the current results
above supersede its test counts.

## Environment

* Java 21: `/Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home`
* Spring Boot integration tests: disposable H2 databases, PostgreSQL compatibility mode.
* Browser integration tests: Chromium, two independent authenticated browser
  contexts, synthetic camera/microphone devices, random-port test API and Vite.
* Docker daemon unavailable. No configured application database was migrated.

## Checks

| Check | Result |
| --- | --- |
| `npm run build` in `frontend` | Passed: TypeScript and Vite production bundle |
| `git diff --check` | Passed |
| `docker compose --env-file .env.example --profile turn config --quiet` | Passed; syntax/configuration check only |
| Full Java 21 `mvn verify` with browser suite | Passed: 166 Java tests discovered, 165 passed, 1 skipped, 0 failures/errors |
| Playwright browser suite invoked by Java test | Passed: 8 browser scenarios, including separate-session audio and video |
| JaCoCo report generation | Passed: `backend/target/site/jacoco/index.html` |
| PostgreSQL migration/concurrency Testcontainers test | Skipped: Docker daemon unavailable |

The initial default-JDK test invocation produced JaCoCo instrumentation errors;
all subsequent checks explicitly use the project's Java 21.

The Java count includes the browser-suite launcher as one test; the eight
Playwright scenarios are reported separately rather than counted as eight
additional Java tests.

Final verification command, run from `backend`:

```sh
JAVA_HOME=/Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home \
SKILLBOOK_BROWSER_TEST=1 mvn verify \
  -Dlogging.level.org.hibernate.SQL=OFF \
  -Dlogging.level.com.skillbook=INFO \
  -Dspring.jpa.show-sql=false
```

Machine-readable Java reports are under `backend/target/surefire-reports/`.
The enabled browser runner prints the eight Playwright results in its test log.
The final run passed guest slot continuation after fixing a test-navigation
race; no retries or relaxed assertions were used to hide failures.

## Automated coverage

* Anonymous public browsing, private endpoint rejection, and public profile email redaction.
* Safe relative authentication redirects; inbox and selected-slot continuation
  through login/registration links.
* Verified Google identity claim/nonce validation, repeat-account reuse, role
  restrictions, and explicit-link requirement for existing password accounts.
  Google token decoding is mocked in integration tests.
* Pending-payment bookings, server-calculated amounts, duplicate requests/events,
  signed Stripe payload parsing, unpaid completions, delayed success after failure,
  expiration, released-slot reuse, late-payment refunds and refund completion.
* Sandbox/live key mismatch rejection and production mock prevention.
* Explicit local mock failure/pending/success/expiry/refund transitions.
* Message persistence, cursor pagination, foreign message access rejection,
  read/delivery receipts, participant blocks and private favourites.
* Call participant authorization, signaling restrictions, busy/rejected/missed
  calls, unanswered timeout, rate limits and terminal-state behavior.
* Desktop/mobile inbox viewport bounds, guest-to-conversation navigation and refresh.
* Two-browser audio/video connection, incoming acceptance/rejection, media denial,
  microphone/camera controls, device replacement and synthetic screen sharing.
* Caller cancellation while recipient permission is pending; late tracks are stopped.
* Existing booking, notifications, auth, profiles, discovery and lesson features.

## External checks still required

These have **not** been verified by the automated test environment:

1. Real Google Identity Services consent/login with your OAuth client.
2. Actual Stripe Test Mode or Razorpay test transactions and delivered provider
   webhooks. Test-backend gateways are mocked; local signature parsing is tested.
3. PostgreSQL Flyway migrations and real database concurrency. The supplied
   Testcontainers test must run with Docker available.
4. Coturn startup, public firewall/NAT configuration, and forced TURN relay calls
   between different networks.
5. Physical cameras/microphones, browser screen pickers, real mobile keyboards,
   Safari/Firefox behavior, and long calls with credential refresh.
6. Production HTTPS/WSS proxy configuration, distributed deployment, and load.

Do not interpret synthetic-media/H2 results as production readiness. Setup,
exact commands, and deployment boundaries are in [ADVANCED-FEATURES.md](ADVANCED-FEATURES.md).

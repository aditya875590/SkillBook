# SkillBook advanced features

## Architecture and implementation

The existing Spring Boot monolith, React application, JWT/browser-cookie authentication,
PostgreSQL/Flyway schema, Stripe and Razorpay integrations remain in place.

* Public browsing uses the existing tutor/search/review/availability APIs. Public tutor
  responses redact email; private owner-profile responses retain it.
* Protected routes use `RequireAuth`. A validated relative `returnTo` preserves the
  inbox peer, selected booking slot, or favourite action through password/Google
  login and registration. There is no second authentication modal; the existing
  branded login/register pages provide the authentication boundary.
* Google Identity Services supplies a signed OIDC ID token. The backend validates
  Google signatures, expiry, issuer, audience, authorized party, verified email and
  a browser nonce. New users register without a password; returning users sign in
  with Google. A verified Google email automatically links an existing active
  student/tutor account, preserving its role, password and learning records.
  Database unique email/Google subject constraints prevent duplicate accounts.
* Paid bookings start `PENDING_PAYMENT`, hold the existing unique active-slot lock,
  and expire after 30 minutes (or at lesson start, if sooner). Free/development
  bookings still confirm immediately. Confirmation comes from verified provider
  settlement, never a checkout return URL.
* Direct messages retain the existing `direct_messages` entity and HTTP API.
  Authenticated WebSocket events notify participants after database commit.
  REST fetches provide persistence, cursor pagination and reconnection recovery.
  This extends the existing raw Spring WebSocket architecture; STOMP is unnecessary.
* The application-wide call provider survives internal navigation. WebRTC transports
  media; Spring handles authorized signaling and persisted call lifecycle/history.
  User locks serialize competing calls, and call-row locks serialize transitions.
  Ring timeout is 30 seconds; stale participant heartbeat timeout is 60 seconds.
* Blocking prevents new messages/calls/signaling in either direction. Reports are
  persisted and available to administrators through `/admin/reports`.
* Favourites are private to students and accessible from Account.

Migrations `V11`–`V15` add Google pictures, reservation expiry, webhook receipts,
message receipts, blocks/reports, call sessions, favourites and refund states.
Existing migrations are not rewritten. Existing confirmed bookings are not
retroactively changed into reservations.

## Start locally

Prerequisites: Java 21, Maven, Node compatible with Vite 7 (Node 22 recommended),
Docker Compose and PostgreSQL 16.

From the repository root:

```sh
cp .env.example .env
# Edit .env: replace JWT_SECRET; configure the integrations below.
docker compose up -d postgres
```

The repository requires permission before starting database services or applying
migrations. The commands here are operator instructions; application startup runs
Flyway against `DB_URL`.

Backend, in its own terminal:

```sh
set -a
source .env
set +a
export JAVA_HOME=$(/usr/libexec/java_home -v 21) # macOS; use your Java 21 path elsewhere
export TZ=UTC
cd backend
mvn spring-boot:run
```

Frontend, in another terminal:

```sh
cd frontend
npm ci
VITE_API_BASE_URL=http://localhost:8080/api npm run dev -- --port 5173
```

Use the same hostname consistently (`localhost`, not a mixture of localhost and
127.0.0.1). Browser authentication uses HttpOnly, SameSite=Strict cookies.
`APP_ORIGINS` must contain the exact browser origin for CORS and WebSocket upgrades.

Alternatively, the existing container application is available at port 5080:

```sh
docker compose --profile app up --build
```

## Google configuration

1. Create a Google Cloud OAuth consent screen and **Web application** OAuth client.
2. Add the browser origin, e.g. `http://localhost:5173`, to Authorized JavaScript
   origins. Add your HTTPS origin for deployment. Add test users while the consent
   screen is in testing mode.
3. Set `GOOGLE_CLIENT_ID` on the backend and restart it.
4. Login and Register load the official Google button. New users choose student or
   tutor. Tutors complete teaching details in the existing tutor setup page;
   students complete their Account details.
5. Existing active student/tutor accounts with the same server-verified Google
   email are linked automatically on first Google sign-in. Subsequent sign-ins
   use Google's stable subject ID. Existing roles and passwords are preserved.
   Deactivated accounts and different existing Google identities are rejected.
   Administrator accounts require authenticated linking through Account.

This is the verified Google Identity Services ID-token flow, not an authorization
code redirect flow. It does **not** require a Google client secret or callback URL.
No client secret belongs in Vite variables. `/auth/google/challenge` issues a
five-minute HttpOnly nonce cookie and the corresponding nonce for GIS.

## Sandbox payments

```dotenv
BOOKING_PAYMENTS_ENABLED=true
PAYMENT_MODE=sandbox
LOCAL_MOCK_PAYMENTS=false
STRIPE_SECRET_KEY=sk_test_your_test_key
STRIPE_WEBHOOK_SECRET=whsec_your_signing_secret
STRIPE_RETURN_URL=http://localhost:5173/bookings
```

Configure the Stripe CLI or dashboard webhook:

```sh
stripe login
stripe listen --forward-to localhost:8080/api/payment/webhook
```

Copy the CLI's signing secret into `STRIPE_WEBHOOK_SECRET`, then restart the
backend. Configure the webhook endpoint API version to match the existing
stripe-java 25.12.0 SDK (`2024-04-10`, from `Stripe.API_VERSION`); unsupported schemas are rejected
for retry rather than silently acknowledged. Subscribe to:

* `checkout.session.completed`
* `checkout.session.async_payment_succeeded`
* `checkout.session.async_payment_failed`
* `checkout.session.expired`
* `refund.created`, `refund.updated`, `refund.failed`

Book a time, select Stripe in My Bookings, and open Checkout.

* Success: `4242 4242 4242 4242`
* Decline: `4000 0000 0000 0002`
* Authentication challenge: `4000 0025 0000 3155`
* Any future expiry and any three-digit CVC; use only test information.
* Official details: <https://docs.stripe.com/testing>

Closing/cancelling Checkout leaves the reservation pending until its deadline.
An expired reservation cannot be retried: choose the time again to create a new
reservation. Open checkout requests reuse the same session; Stripe's idempotency
key is derived from the booking UUID, including network/transaction retries.
The Stripe-hosted session can outlive the application's 30-minute reservation:
any late successful charge is refunded instead of restoring a released slot.
The expiry job runs every minute with `SCHEDULER_ENABLED=true`.

Webhook event IDs are persisted in the same transaction as settlement. Booking
locks and monotonic payment transitions protect duplicates and out-of-order
failure/expiry events. Unknown sessions request provider redelivery rather than
silently losing a webhook that arrives before checkout commits.

Existing Razorpay checkout remains available with `rzp_test_` credentials and its
signed `/api/payment/razorpay/webhook` endpoint. Razorpay's authenticated server
payment lookup may also verify capture after Checkout. Test documentation:
<https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/>

Sandbox configuration rejects live Stripe/Razorpay keys at startup. For real
payments, explicitly select `PAYMENT_MODE=production` and live keys, use HTTPS
return URLs, and review the provider-specific deployment requirements.

### Explicit local mock

When external credentials are unavailable, use:

```dotenv
BOOKING_PAYMENTS_ENABLED=true
PAYMENT_MODE=sandbox
LOCAL_MOCK_PAYMENTS=true
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
```

The Spring `local` profile is required. Startup rejects mock mode with the
`production` profile or production payment mode. My Bookings shows an explicitly
labelled local simulator for success, failure, pending and expiry; cancellation
simulates the refund. `MOCK` is stored in the transaction and displayed in the UI.
It is never an automatic fallback for a failed external charge.

## Audio/video and TURN

Both participants must be signed in with the application open. Students may call
a tutor; tutors may call students who have messaged them or booked a lesson.
Incoming calls appear across the application. Chat and confirmed bookings expose
call controls. No audio/video recording is implemented.

The default STUN server is configured by `STUN_URL`. For reliable connections
across restrictive NATs, deploy Coturn on a publicly reachable host:

```dotenv
TURN_SHARED_SECRET=generate_a_long_random_secret
TURN_REALM=turn.example.com
TURN_EXTERNAL_IP=your_public_ip
TURN_URLS=turn:turn.example.com:3478?transport=udp,turn:turn.example.com:3478?transport=tcp
```

```sh
docker compose --profile turn up -d coturn
```

Open TCP/UDP 3478 and UDP 49160–49200 in the host firewall and cloud security
group. Set the public/private address mapping Coturn requires if the host is
behind NAT. The supplied development container disables TLS; for production,
mount valid certificates, enable TLS on 5349 and expose a `turns:` URL. Use HTTPS
for SkillBook and WSS for signaling. The backend creates one-hour HMAC TURN
credentials; only the shared secret stays private. A call lasting longer than
one hour may need refreshed TURN credentials during an ICE restart.

The relay blocks loopback, multicast, link-local and common private IPv4 peer
ranges. Review IPv6/private-network restrictions for the deployment network.
Do not use this sample as an unrestricted public relay.

To verify TURN: use two browser sessions on different networks, force
`iceTransportPolicy: 'relay'` in a controlled test build, inspect
`RTCPeerConnection.getStats()` for a selected relay candidate pair, then check
audio/video in both directions and after reconnecting. Same-host browser tests
do not establish real-world TURN reliability.

## Tests

```sh
cd frontend
npm run build
npx playwright install chromium
cd ../backend
JAVA_HOME=$(/usr/libexec/java_home -v 21) mvn verify
JAVA_HOME=$(/usr/libexec/java_home -v 21) SKILLBOOK_BROWSER_TEST=1 \
  mvn -Dtest=ConnectedLessonBrowserTest test
JAVA_HOME=$(/usr/libexec/java_home -v 21) mvn -Dtest=PostgresConcurrencyTest test
```

Regular integration tests use disposable H2. `PostgresConcurrencyTest` uses a
disposable PostgreSQL container, applies every Flyway migration, validates the
Hibernate schema, and races two students for one slot. It is skipped if Docker
is unavailable. Browser tests start a random-port H2 API and a Vite server at
5199. Their Stripe gateway is explicitly mocked in test code; this is not a
live Stripe verification. Chromium uses synthetic microphone/camera devices.

See `VERIFICATION.md` for the results actually obtained in this environment.

## Deployment and remaining boundaries

* Run one backend instance for now. Socket delivery and presence are process-local;
  multiple instances need a shared event/presence transport and routing strategy.
* Set `SPRING_PROFILES_ACTIVE=production`, `SESSION_COOKIE_SECURE=true`,
  `APP_ORIGINS`, database credentials and JWT secret explicitly. Terminate HTTPS
  at a trusted proxy; do not accept forwarded headers from untrusted clients.
* Keep the scheduler enabled to expire unpaid reservations and unanswered calls.
* Deploy and test Google, payment webhooks and TURN with your own credentials.
* Reports have a protected admin API; a moderation workflow/UI is not included.
* Refunds initiated outside the application's cancellation flow and disputed
  charges need reconciliation tooling. Failed refunds require operator follow-up.
  The retained Razorpay refund adapter does not yet reconcile asynchronous refund
  processing; use Stripe for the new pending-refund workflow.
* Availability/contact APIs and reports should get edge-level abuse protection
  appropriate to deployment traffic. Calls/signaling have application-level limits.
* Conversation lists and call history use bounded history pages; very large
  contact lists need further query optimization. Message pages use stable cursors.
* Reloading a tab stops its media connection. A closed/crashed tab is ended by
  keepalive or heartbeat expiry; an active call is not restored across reload.
* Browser/device-specific screen sharing and physical mobile keyboard behavior
  require device testing. A failed direct connection needs working TURN.
* Backend media never traverses Spring; calls are not recorded.

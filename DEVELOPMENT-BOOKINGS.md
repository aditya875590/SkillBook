# Development bookings and account management

## Run locally

Use the existing frontend and backend startup instructions in `HOW-TO-RUN.md`.
The backend requires **Java 21**. On macOS, select it with
`export JAVA_HOME=$(/usr/libexec/java_home -v 21)` before running Maven.

The default `local` Spring profile now uses `BOOKING_PAYMENTS_ENABLED=false`.
No payment credentials are needed to create, view, message about, or cancel a
new development booking. The student selects an available teacher/time, confirms,
and sees the confirmed booking in My Bookings. Both participants receive in-app
notifications. Email remains optional.

Restart the backend to apply Flyway migration V10. It adds account activity and
per-booking payment flags, and replaces the old unique-slot constraint with a
unique active-slot key. Cancelled bookings retain their history while releasing
the slot for a new booking. Back up an existing database before migrations as usual.

For another Spring profile, set `APP_BOOKING_PAYMENTS_ENABLED=false` explicitly.
When payment integration is ready, set `BOOKING_PAYMENTS_ENABLED=true` for local
development (or `APP_BOOKING_PAYMENTS_ENABLED=true` in another profile), configure
the provider, and restart. This changes **new bookings only**: payment-free
bookings never become payable later. Existing bookings retain their prior payment
requirements and settlement history. Booking creation remains separate from checkout.

## Profiles and messages

The navbar photo/initials icon opens `/account`. Users can update their name and
photo. Students can edit their bio, education level, and learning goals; teachers
can edit their introduction video and follow the teaching-profile link to edit
their existing bio, subjects, experience, and rate. Email and role are read-only.

Messages opens at the top when navigating from another page. On mobile, selecting
a conversation switches from the list to the thread; “All conversations” returns
to the list. Message scrolling is contained within the thread.

## Administrators

Sign in with an account whose database role is `ADMIN` and open **Manage accounts**
(`/admin/accounts`). Public registration cannot create administrators. To provision
the first administrator, a database operator can promote a known existing account:

```sql
UPDATE users SET role = 'ADMIN' WHERE email = 'your-admin@example.com';
```

Sign in again to refresh the browser's role. No default admin password is added.

Deactivation requires an explicit confirmation and server-side ADMIN permission.
Administrator accounts cannot be deactivated through this screen. Deactivation:

- Blocks password/Google sign-in and existing authenticated API sessions.
- Hides teachers from discovery and prevents new bookings or messages to them.
- Cancels confirmed bookings without payment records, releases their slots, and
  notifies participants.
- Retains all account, booking, payment, and message history; other participants
  can still read their conversations.
- Refuses to proceed if a confirmed booking has a payment record. Resolve payment
  and cancellation through the existing payment workflow first; no payment data
  is silently removed.

## Verification

```sh
cd backend
mvn test -Dtest=DevelopmentAccountsIntegrationTest,BookingIntegrationTest,AuthFlowIntegrationTest,ChatAccessTest
```

The development integration suite uses an isolated H2 database and explicitly
disables payments. Existing payment tests retain their payment-enabled behavior.

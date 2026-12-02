# Request-based communication

This update extends the existing Spring WebSocket, WebRTC, booking and payment
flows. The existing Google/password authentication and gateway integrations remain
in use. See `ADVANCED-FEATURES.md` for environment/start commands.

## Workflow and state boundaries

* Profiles offer **Book a Lesson**, **Schedule a Consultation**, and **Request a
  Conversation**. A guest's conversation form is retained in session storage
  through sign-in and cleared after successful submission.
* A conversation request contains a subject, purpose and optional introduction.
  The introduction is request data, never an unsolicited chat message.
* Requests have `PENDING`, `ACCEPTED`, `DECLINED`, `CANCELLED`, and `EXPIRED`
  states. One pending request per student/teacher/type is enforced by a unique
  key, with student locking to serialize creation/acceptance.
* Acceptance creates exactly one `conversations` authorization row per pair.
  It is idempotent and puts both people in each other's inbox even before the
  first message. Request changes publish after-commit `request` socket events.
* New lessons and consultations reuse `Booking` and actual availability.
  They start as `PENDING_APPROVAL`, holding the entire selected slot for up to
  24 hours or its start time, whichever is sooner.
* Teacher acceptance moves a paid booking to `PENDING_PAYMENT`, starting a
  30-minute reservation (bounded by session start). Existing verified payment
  settlement moves it to `CONFIRMED`. Free/development bookings become
  `CONFIRMED` after acceptance. Acceptance does not mark a payment paid.
* Decline, student cancellation or approval expiry releases the held slot.
  Consultation rescheduling uses an available slot from the same teacher,
  with identical duration and unchanged price. The student is notified and
  can cancel while it is pending.
* Conversation requests expire after seven days. A scheduler checks every
  minute; acceptance also checks expiry synchronously.

## Permissions

Only an accepted request authorizes direct history, messages, attachments and
calls. Existing messages or a pending booking do not authorize communication.
Teachers alone initiate calls. Students can receive, accept, reject and end calls.
The same policy gates legacy booking chat/WebSocket room access.

Accepted conversation history remains readable after account deactivation or
blocking; sending and calling still check active accounts and bilateral blocks.
Image downloads additionally check active/unblocked communication.

Existing conversations are **not automatically grandfathered**: historical
messages remain stored, but a new accepted request is required to expose them.
Existing booking/payment states are not rewritten by the migration.

## HTTP API additions

All endpoints below require authenticated student/tutor access.

| Method / path | Behavior |
| --- | --- |
| `GET /requests` | Participant-only request list with names and related session details |
| `POST /requests` | Student creates conversation request: `{tutorId,subject,reason,introduction?}` |
| `POST /requests/{id}/actions` | `{action:"accept"|"decline"|"cancel"|"seen"|"reschedule",slotId?}`; teacher accept/decline/seen/reschedule, student cancel |
| `POST /inbox/{peer}/attachments` | Multipart `image`, creates a persisted image message |
| `GET /attachments/{id}` | Authorized participant-only normalized PNG, no-store response |

Modified contracts:

* `POST /bookings` additionally accepts `subject`, `purpose`, `consultation`,
  and `video`. It now returns `PENDING_APPROVAL` for new bookings.
* `GET /inbox` includes accepted conversations without messages.
* Direct and booking history reject callers without conversation approval.
* `POST /calls` rejects student initiators with HTTP 403.
* Checkout rejects `PENDING_APPROVAL` bookings.
* WebSocket `request` data is `{id,state}`. Clients reload their authorized
  lists; no private request payload is broadcast.

## UI

The viewport-contained workspace has Chats/Requests tabs, search, avatars,
unread request navigation badges, timestamps, status panels and independent
scroll areas. Header/composer remain visible; older-message loading preserves
scroll position. Mobile uses list/detail views and visualViewport keyboard
height, with safe-area padding. The information drawer starts closed.

Image sharing supports JPEG/PNG under 1 MB and 2000 × 2000 pixels. Images are
decoded and normalized to PNG with metadata stripped (4 MB output cap).
Files are stored in PostgreSQL and fetched with authenticated API requests.
Other attachment formats are not supported.

## Database

`V16__communication_approval.sql` adds:

* `conversations` with a unique participant pair.
* `conversation_requests` with unique pending key and booking association,
  foreign keys, state/type checks and participant/expiry indexes.
* `message_attachments` and `direct_messages.attachment_id`.
* `PENDING_APPROVAL` to the existing booking status constraint.

`V17__distinct_conversation_participants.sql` adds the participant inequality
constraint separately. V16 retains the checksum of the version already applied
to the user's database (`-555139909`); applied migrations must remain immutable.
V17 execution has not yet been verified against that database.

## Verification and screenshots

Updated integration tests explicitly approve their lesson/payment fixtures.
New coverage checks unapproved messaging/history/calls, participant isolation,
duplicate requests, idempotent acceptance, cancellation/decline/expiry,
consultation rescheduling, payment gating and attachment access.
The Playwright suite exercises the guest → request → teacher acceptance →
live unlock → messaging → teacher-originated WebRTC journey.

Screenshots generated by the browser suite are saved in
[docs/screenshots](docs/screenshots/README.md).
Final verification on 2026-12-01: **169 Java tests passed, 1 PostgreSQL test skipped,
all 8 browser scenarios passed**, and the frontend production build passed.
See `VERIFICATION.md` for exact scope and commands.

## Deployment boundaries

* Consultation duration equals the teacher's selected availability slot;
  no separate consultation rate or shortened sub-slot scheduling is introduced.
* Rescheduling is teacher-controlled while pending; it notifies the student
  and does not create a second student-approval state.
* Request lists and conversation summaries are currently unpaginated.
* Images are intentionally small and database-backed. Larger deployments
  should move media to authenticated object storage with retention policies.
* Existing single-instance presence/signaling limitations still apply.
* Real provider credentials, physical devices, TURN relay, and PostgreSQL
  migration execution require the external checks described in the setup guide.

# Advanced API reference

All HTTP paths below are relative to `/api`. Responses retain
`{success,data,error}`. Browser writes use the existing
`X-SkillBook-Session: cookie` header and HttpOnly session cookie; API clients can
use `Authorization: Bearer <JWT>`.

## Public endpoints

* `GET /tutors`, `/tutors/{id}`, `/skills`
* `GET /tutors/{id}/reviews`
* `GET /tutors/{id}/availability?from=<ISO>&to=<ISO>`
* `GET /people/{id}/photo`
* `GET /auth/google` → public Google client ID
* `GET /auth/google/challenge` → nonce; also sets five-minute HttpOnly cookie
* `POST /auth/google` → `{credential,role:"STUDENT"|"TUTOR"}`

Private tutor-owner endpoints (`/tutors/profile` and its subpaths) stay protected.
Public profile `email` is null. Provider webhook paths are public only because
their handlers independently verify the provider signature.

## Inbox and trust controls

An accepted communication request is required for direct/booking chat history,
sending and calling. See [request APIs](REQUEST-BASED-COMMUNICATION.md).
`GET /inbox` includes accepted conversations before their first message.

* `GET /inbox` → contacts `{id,name,preview,lastMessageAt,unread,online}`
* `GET /inbox/{peer}?before=<message UUID>` → up to 50 messages, oldest first
* `POST /inbox/{peer}` → `{body}`; 1–2000 characters
* `POST /inbox/{peer}/read` → `{ids:[message UUID,...]}`; max 50
* `GET /inbox/{peer}/presence` → boolean; relationship authorization applies
* `PUT /inbox/{peer}/block`, `DELETE /inbox/{peer}/block`
* `POST /inbox/{peer}/report` → `{reason}`; 1–2000 characters
* `GET /admin/reports?page=0` → admin-only report page
* `GET /favourites`, `PUT /favourites/{tutor}`, `DELETE /favourites/{tutor}`

Messages contain `id,senderId,recipientId,body,attachmentId,createdAt,deliveredAt,readAt`.
Delivered means the recipient fetched the message. Read is explicitly acknowledged
by the foreground conversation when following the newest messages. Foreign
message IDs never grant history or receipt access.

## Calls

* `POST /calls` → `{peer:<UUID>,video:<boolean>}`; teachers only, approved pair
* `POST /calls/{id}` → `{action:"accept"|"reject"|"connected"|"end"|"fail"|"heartbeat"}`
* `GET /calls?page=0` → 30 recent calls involving the current user
* `GET /calls/{id}` → participant-only `{call,peerId,peerName}`
* `GET /calls/ice` → WebRTC ICE server list, including short-lived TURN credentials

Call fields include participant UUIDs, video flag, lifecycle state, initiated,
connected and ended times. No SDP or ICE candidates are persisted. Only the callee
may accept/reject a ringing call. Only accepted/connecting/connected calls can
signal. A terminal call cannot be revived. Initiation is limited to five calls
per minute per caller; concurrent participant calls result in BUSY history.

## WebSocket

`/api/live/events`, subprotocol `skillbook.events`. Browser authentication uses
the session cookie. Legacy bearer clients may additionally send
`bearer.<JWT>` in the offered subprotocol list. Never put JWTs in query strings.
Exact configured origins are checked. Sockets close on JWT expiry or missing
heartbeats. Send `{"type":"ping"}` every 15 seconds.

Client frames:

```json
{"type":"ping"}
{"type":"typing","peer":"<UUID>"}
{"type":"signal","callId":"<UUID>","kind":"offer","payload":{"type":"offer","sdp":"..."}}
{"type":"signal","callId":"<UUID>","kind":"answer","payload":{"type":"answer","sdp":"..."}}
{"type":"signal","callId":"<UUID>","kind":"ice","payload":{"candidate":"...","sdpMid":"0","sdpMLineIndex":0}}
```

Server frames are `{type,data}`:

* `message`, `receipt`: `{peer}`; fetch the authorized conversation
* `inbox`: refresh conversation summaries
* `request`: `{id,state}`; refresh participant-only requests and conversations
* `typing`: `{peer}`; expires in the UI after three seconds
* `call`: call-state snapshot
* `signal`: `{callId,kind,payload}`; sent only to the other authorized participant
* `pong`; `error` for rejected events

There are no client-selectable subscription destinations or broadcast rooms.
Frames are limited to 64 KiB and approximately 100 frames/second per socket.
After reconnect, refetch inbox/call history; the initiating peer restarts ICE
where possible. Existing `/live/bookings/{id}` remains backward compatible.

## Payments

* `GET /payment/settings` → `{mode:"sandbox"|"production",mockEnabled:boolean}`
* `POST /bookings` → `{slotId,message?,subject?,purpose?,consultation?,video?}`;
  new bookings return `PENDING_APPROVAL` and `reservationExpiresAt`.
  Teacher acceptance changes the status to `PENDING_PAYMENT` for paid sessions
  or `CONFIRMED` for free/development sessions.
* `POST /bookings/{id}/checkout` → existing Stripe Checkout contract
* `POST /bookings/{id}/cancel` → cancels a payment-pending or confirmed future booking;
  approval-pending requests use `/requests/{id}/actions` with `cancel`
* `POST /bookings/{id}/mock-payment` → `{outcome:"success"|"failed"|"pending"|"expired"}`
  (local simulator must be explicitly enabled)
* `POST /payment/webhook` + `Stripe-Signature`
* Existing Razorpay order, verification and signed webhook endpoints are retained.

`REFUND_PENDING` and `REFUND_FAILED` supplement existing payment statuses.
The frontend's `?payment=success` only displays a waiting message; authoritative
payment/booking status always comes from the backend.

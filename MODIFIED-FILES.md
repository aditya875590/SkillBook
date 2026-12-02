# Advanced implementation file manifest

Paths are relative to the repository root. `+` identifies a new file.

## Passwordless Google signup and sign-in

```text
backend/src/main/java/com/skillbook/auth/GoogleAccountController.java
backend/src/main/java/com/skillbook/user/UserRepository.java
backend/src/test/java/com/skillbook/auth/GoogleAccountTest.java
+ backend/src/test/java/com/skillbook/auth/GooglePasswordlessIntegrationTest.java
frontend/src/pages/Login.tsx
frontend/src/pages/Register.tsx
ADVANCED-FEATURES.md
VERIFICATION.md
MODIFIED-FILES.md
```

## Startup checksum correction

```text
backend/src/main/resources/db/migration/V16__communication_approval.sql
+ backend/src/main/resources/db/migration/V17__distinct_conversation_participants.sql
README.md
REQUEST-BASED-COMMUNICATION.md
VERIFICATION.md
MODIFIED-FILES.md
```

## Request-based communication update — 2026-12-01

The earlier extension manifest follows this section. This update changes:

```text
README.md
REALTIME-API.md
VERIFICATION.md
MODIFIED-FILES.md
+ REQUEST-BASED-COMMUNICATION.md
backend/src/main/java/com/skillbook/booking/BookingService.java
backend/src/main/java/com/skillbook/booking/BookingStatus.java
backend/src/main/java/com/skillbook/booking/dto/BookingCreateRequest.java
backend/src/main/java/com/skillbook/call/CallService.java
backend/src/main/java/com/skillbook/chat/ChatService.java
backend/src/main/java/com/skillbook/chat/DirectController.java
backend/src/main/java/com/skillbook/chat/DirectMessage.java
backend/src/main/java/com/skillbook/chat/InteractionPolicy.java
+ backend/src/main/java/com/skillbook/chat/AttachmentController.java
+ backend/src/main/java/com/skillbook/chat/Conversation.java
+ backend/src/main/java/com/skillbook/chat/ConversationRepository.java
+ backend/src/main/java/com/skillbook/chat/ConversationRequest.java
+ backend/src/main/java/com/skillbook/chat/ConversationRequestRepository.java
+ backend/src/main/java/com/skillbook/chat/MessageAttachment.java
+ backend/src/main/java/com/skillbook/chat/MessageAttachmentRepository.java
+ backend/src/main/java/com/skillbook/chat/RequestController.java
+ backend/src/main/java/com/skillbook/chat/RequestScheduler.java
+ backend/src/main/java/com/skillbook/chat/RequestService.java
backend/src/main/java/com/skillbook/notification/NotificationService.java
backend/src/main/java/com/skillbook/notification/NotificationType.java
+ backend/src/main/resources/db/migration/V16__communication_approval.sql
+ backend/src/test/java/com/skillbook/ApprovedFixtures.java
backend/src/test/java/com/skillbook/AdvancedJourneyIntegrationTest.java
backend/src/test/java/com/skillbook/DevelopmentAccountsIntegrationTest.java
backend/src/test/java/com/skillbook/booking/BookingIntegrationTest.java
backend/src/test/java/com/skillbook/chat/ChatAccessTest.java
backend/src/test/java/com/skillbook/notification/NotificationIntegrationTest.java
backend/src/test/java/com/skillbook/payment/MockPaymentIntegrationTest.java
backend/src/test/java/com/skillbook/payment/PaymentIntegrationTest.java
frontend/e2e/advanced-journey.spec.ts
frontend/e2e/connected-lesson.spec.ts
frontend/src/components/AppShell.tsx
frontend/src/components/BookingChat.tsx
frontend/src/components/CallProvider.tsx
frontend/src/components/LessonTools.tsx
frontend/src/components/NotificationBell.tsx
+ frontend/src/components/RequestModal.tsx
frontend/src/pages/Inbox.tsx
frontend/src/pages/MyBookingsPage.tsx
frontend/src/pages/TutorProfilePage.tsx
+ frontend/src/services/requests.ts
frontend/src/styles/index.css
frontend/src/types/index.ts
+ docs/screenshots/teacher-requests-desktop.png
+ docs/screenshots/README.md
+ docs/screenshots/student-pending-mobile.png
+ docs/screenshots/conversation-desktop.png
+ docs/screenshots/conversation-student-desktop.png
+ docs/screenshots/conversation-mobile.png
+ docs/screenshots/video-call-desktop.png
```

## Configuration and documentation

```text
.env.example
README.md
docker-compose.yml
backend/pom.xml
frontend/index.html
frontend/playwright.config.ts
+ ADVANCED-FEATURES.md
+ REALTIME-API.md
+ VERIFICATION.md
+ MODIFIED-FILES.md
+ backend/src/main/resources/application-production.yml
+ backend/src/main/resources/db/migration/V11__google_profile_picture.sql
+ backend/src/main/resources/db/migration/V12__payment_reservations.sql
+ backend/src/main/resources/db/migration/V13__realtime_communication.sql
+ backend/src/main/resources/db/migration/V14__favourite_tutors.sql
+ backend/src/main/resources/db/migration/V15__pending_refunds.sql
```

## Backend implementation

All paths in this block are relative to `backend/src/main/java/com/skillbook/`.

```text
auth/GoogleAccountController.java
booking/Booking.java
booking/BookingController.java
booking/BookingRepository.java
booking/BookingService.java
booking/BookingStatus.java
booking/SessionScheduler.java
booking/dto/BookingResponse.java
+ call/CallController.java
+ call/CallRepository.java
+ call/CallScheduler.java
+ call/CallService.java
+ call/CallSession.java
+ call/CallState.java
+ chat/AbuseReport.java
+ chat/AbuseReportRepository.java
chat/ChatService.java
chat/ChatSocketConfig.java
chat/DirectController.java
chat/DirectMessage.java
chat/DirectRepository.java
+ chat/InteractionPolicy.java
+ chat/ReportController.java
+ chat/UserBlock.java
+ chat/UserBlockRepository.java
config/SecurityConfig.java
notification/NotificationService.java
+ payment/MockPaymentController.java
+ payment/PaymentEnvironment.java
payment/PaymentService.java
payment/PaymentStatus.java
payment/RazorpayService.java
payment/StripeGateway.java
payment/StripeGatewayImpl.java
+ payment/WebhookReceipt.java
+ payment/WebhookReceiptRepository.java
+ realtime/EventSocket.java
+ realtime/EventSocketConfig.java
+ realtime/Presence.java
+ realtime/UserEvent.java
+ tutor/Favourite.java
+ tutor/FavouriteController.java
+ tutor/FavouriteRepository.java
tutor/TutorProfileController.java
tutor/dto/TutorProfileResponse.java
user/AdminAccountController.java
user/MediaController.java
user/User.java
```

## Frontend implementation

All paths in this block are relative to `frontend/src/`.

```text
App.tsx
components/AppShell.tsx
components/BookingChat.tsx
+ components/CallProvider.tsx
components/GoogleButton.tsx
components/LessonTools.tsx
+ components/RequireAuth.tsx
pages/Account.tsx
pages/Inbox.tsx
pages/Login.tsx
pages/MyBookingsPage.tsx
pages/Register.tsx
pages/TutorProfilePage.tsx
services/api.ts
+ services/navigation.ts
services/payments.ts
+ services/realtime.ts
styles/index.css
types/index.ts
```

## Tests

```text
+ backend/src/test/java/com/skillbook/AdvancedJourneyIntegrationTest.java
backend/src/test/java/com/skillbook/ConnectedLessonBrowserTest.java
+ backend/src/test/java/com/skillbook/PostgresConcurrencyTest.java
backend/src/test/java/com/skillbook/auth/GoogleAccountTest.java
backend/src/test/java/com/skillbook/booking/BookingIntegrationTest.java
backend/src/test/java/com/skillbook/chat/ChatAccessTest.java
backend/src/test/java/com/skillbook/notification/NotificationIntegrationTest.java
+ backend/src/test/java/com/skillbook/payment/MockPaymentIntegrationTest.java
+ backend/src/test/java/com/skillbook/payment/PaymentEnvironmentTest.java
backend/src/test/java/com/skillbook/payment/PaymentIntegrationTest.java
backend/src/test/java/com/skillbook/payment/StripeGatewayImplTest.java
+ frontend/e2e/advanced-journey.spec.ts
frontend/e2e/connected-lesson.spec.ts
```

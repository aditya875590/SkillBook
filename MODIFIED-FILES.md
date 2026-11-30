# Advanced implementation file manifest

Paths are relative to the repository root. `+` identifies a new file.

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

# Payment setup

New tutor rates and bookings use **INR**. Existing bookings retain their original currency.
Existing numeric tutor rates now represent rupees; tutors should review their hourly rates.

## What to provide

Add these to the repository-root `.env` locally. Do not send secrets in chat or commit them:

```properties
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_RETURN_URL=http://localhost:5191/bookings
```

No Stripe publishable key is needed: Stripe uses hosted Checkout.
Razorpay's public key ID is returned by the backend; both secret keys stay on the server.
Use test-mode keys first. Tell the developer only when the keys are configured and
the public HTTPS backend URL to use for webhooks.

## Razorpay

1. Generate test API keys in Razorpay Dashboard → Account & Settings → API keys.
2. Configure automatic capture of payments.
3. Add a webhook pointing to `https://YOUR-BACKEND/api/payment/razorpay/webhook`.
4. Subscribe to **payment.captured**. Choose a strong webhook secret and put the
   same value in `RAZORPAY_WEBHOOK_SECRET`.
5. For local development use a public HTTPS tunnel to port **8081**, preserving
   `/api/payment/razorpay/webhook`. Razorpay cannot call `localhost` directly.

Browser checkout verification checks the HMAC signature, then fetches payment details
from Razorpay to verify the order, captured status, amount, and currency.
The webhook also settles payments if the browser closes before verification.
Authorized-but-not-captured payments remain pending until the capture webhook arrives.
Payment options (including UPI) depend on your Razorpay account and checkout support.
Historical USD bookings require your account to support that currency.

## Stripe

1. Use the test secret key from the Stripe Dashboard.
2. Subscribe the endpoint `https://YOUR-BACKEND/api/payment/webhook` to:
   - `checkout.session.completed`
   - `checkout.session.async_payment_succeeded`
   - `checkout.session.expired`
3. Copy that endpoint's signing secret into `STRIPE_WEBHOOK_SECRET`.
4. Alternatively, for local tests:
   `stripe listen --forward-to localhost:8081/api/payment/webhook`
   Use the `whsec_...` printed by this command.

## Run and check

Restart the backend after editing `.env` using `HOW-TO-RUN.md`. The approved V9
migration adds provider and Razorpay IDs; it does not rewrite existing bookings.

1. Sign in as a student → find a teacher → select an available time.
2. Review the amount, add a learning goal, and choose **Confirm booking**.
3. The booking appears in **My Bookings**, including the teacher and session details.
4. Choose Razorpay or Stripe, then pay. Once checkout starts, that booking stays
   with its selected provider to avoid charging through both providers.
5. Razorpay updates after server verification; Stripe updates after its webhook.
6. Sign in as the teacher to see the student in **My Bookings**.
7. Test a failed/dismissed checkout, retry, webhook delivery, and cancellation/refund.

Bookings are saved immediately and explicitly show payment pending until verified.
Cancellation refunds use the original provider. Automatic expiry of unpaid reservations
is not implemented; students can cancel a saved booking before the lesson starts.
Live charges and actual provider refund delivery require configured accounts and separate testing.

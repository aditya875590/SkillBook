package com.skillbook.payment;

import com.stripe.Stripe;
import com.stripe.exception.SignatureVerificationException;
import com.stripe.exception.StripeException;
import com.stripe.model.Event;
import com.stripe.model.Refund;
import com.stripe.model.checkout.Session;
import com.stripe.net.RequestOptions;
import com.stripe.net.Webhook;
import com.stripe.param.RefundCreateParams;
import com.stripe.param.checkout.SessionCreateParams;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.Map;

@Component
public class StripeGatewayImpl implements StripeGateway {

    private final String secretKey;
    private final String webhookSecret;

    public StripeGatewayImpl(@Value("${stripe.secret-key:}") String secretKey,
                             @Value("${stripe.webhook-secret:}") String webhookSecret) {
        this.secretKey = secretKey;
        this.webhookSecret = webhookSecret;
        Stripe.apiKey = secretKey;
    }

    @Override
    public CheckoutSessionResult createCheckoutSession(CheckoutRequest request) {
        if (secretKey.isBlank()) throw new IllegalStateException("Stripe is not configured yet. Add test keys to the backend .env.");
        var builder = SessionCreateParams.builder()
                .setMode(SessionCreateParams.Mode.PAYMENT)
                .setSuccessUrl(request.returnUrl() + "?payment=success")
                .setCancelUrl(request.returnUrl() + "?payment=cancelled")
                .putMetadata("bookingId", request.bookingId().toString())
                .addLineItem(SessionCreateParams.LineItem.builder()
                        .setQuantity(1L)
                        .setPriceData(SessionCreateParams.LineItem.PriceData.builder()
                                .setCurrency(request.currency().toLowerCase())
                                .setUnitAmount(request.unitAmountCents())
                                .setProductData(SessionCreateParams.LineItem.PriceData.ProductData.builder()
                                        .setName(request.productName())
                                        .build())
                                .build())
                        .build());
        if(secretKey.startsWith("sk_test_")) builder.setCustomText(SessionCreateParams.CustomText.builder()
                .setSubmit(SessionCreateParams.CustomText.Submit.builder()
                        .setMessage("Sandbox Mode — No Real Money Will Be Charged").build()).build());
        SessionCreateParams params = builder.build();
        try {
            Session session = Session.create(params, RequestOptions.builder().setApiKey(secretKey)
                    .setIdempotencyKey("booking-" + request.bookingId()).build());
            return new CheckoutSessionResult(session.getUrl(), session.getId());
        } catch (StripeException ex) {
            throw new PaymentGatewayException("Stripe could not create the checkout session", ex);
        }
    }

    @Override
    public CheckoutSessionResult reusableCheckoutSession(String sessionId) {
        try {
            Session session = Session.retrieve(sessionId, RequestOptions.builder().setApiKey(secretKey).build());
            if ("open".equals(session.getStatus())) return new CheckoutSessionResult(session.getUrl(), session.getId());
            if ("complete".equals(session.getStatus()))
                throw new IllegalStateException("Checkout completed. Waiting for Stripe confirmation in My Bookings.");
            return null;
        } catch (StripeException ex) {
            throw new PaymentGatewayException("Unable to check existing Stripe checkout", ex);
        }
    }

    @Override
    public RefundResult refund(RefundRequest request) {
        RefundCreateParams params = RefundCreateParams.builder()
                .setPaymentIntent(request.paymentIntentId())
                .setAmount(request.amountCents())
                .build();
        try {
            Refund refund = Refund.create(params, RequestOptions.builder().setApiKey(secretKey)
                    .setIdempotencyKey("cancel-" + request.paymentIntentId()).build());
            return new RefundResult(refund.getId(),refund.getStatus());
        } catch (StripeException ex) {
            throw new PaymentGatewayException("Stripe could not execute the refund", ex);
        }
    }

    @Override
    public WebhookEvent constructEvent(String payload, String signatureHeader) {
        if (webhookSecret.isBlank()) throw new IllegalStateException("Stripe webhook secret is not configured");
        try {
            Event event = Webhook.constructEvent(payload, signatureHeader, webhookSecret);
            return toWebhookEvent(event);
        } catch (SignatureVerificationException ex) {
            throw new PaymentSignatureException("Invalid Stripe webhook signature", ex);
        }
    }

    private WebhookEvent toWebhookEvent(Event event) {
        if (event.getType().startsWith("refund.")) {
            var refund=event.getDataObjectDeserializer().getObject().filter(Refund.class::isInstance).map(Refund.class::cast).orElse(null);
            if(refund!=null) return new WebhookEvent(event.getType(),null,refund.getPaymentIntent(),
                    Map.of("refundId",refund.getId(),"refundStatus",refund.getStatus(),"amount",String.valueOf(refund.getAmount())),event.getId());
            throw new IllegalStateException("Unsupported Stripe webhook schema; configure API version " + Stripe.API_VERSION);
        }
        if ("checkout.session.completed".equals(event.getType())
                || "checkout.session.async_payment_succeeded".equals(event.getType())
                || "checkout.session.async_payment_failed".equals(event.getType())
                || "checkout.session.expired".equals(event.getType())) {
            Session session = event.getDataObjectDeserializer()
                    .getObject()
                    .filter(Session.class::isInstance)
                    .map(Session.class::cast)
                    .orElse(null);
            if (session != null) {
                if (("checkout.session.completed".equals(event.getType()) || "checkout.session.async_payment_succeeded".equals(event.getType())) && !"paid".equals(session.getPaymentStatus()))
                    return new WebhookEvent("payment.awaiting_confirmation", null, null, Map.of());
                var metadata=new java.util.HashMap<String,String>(session.getMetadata());
                metadata.put("verifiedAmount",String.valueOf(session.getAmountTotal()));
                metadata.put("verifiedCurrency",session.getCurrency());
                return new WebhookEvent(
                        event.getType(),
                        session.getId(),
                        session.getPaymentIntent(),
                        metadata, event.getId()
                );
            }
            throw new IllegalStateException("Unsupported Stripe webhook schema; configure API version " + Stripe.API_VERSION);
        }
        return new WebhookEvent(event.getType(), null, null, Map.of());
    }
}

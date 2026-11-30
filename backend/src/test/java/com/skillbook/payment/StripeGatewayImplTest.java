package com.skillbook.payment;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

class StripeGatewayImplTest {
    String signed(String payload) throws Exception {
        long now=java.time.Instant.now().getEpochSecond();
        var mac=javax.crypto.Mac.getInstance("HmacSHA256");
        mac.init(new javax.crypto.spec.SecretKeySpec("whsec_dummy".getBytes(java.nio.charset.StandardCharsets.UTF_8),"HmacSHA256"));
        return "t="+now+",v1="+java.util.HexFormat.of().formatHex(mac.doFinal((now+"."+payload).getBytes(java.nio.charset.StandardCharsets.UTF_8)));
    }
    String event(String paymentStatus,String version) {
        return """
            {"id":"evt_verified","object":"event","api_version":"%s","type":"checkout.session.completed",
             "data":{"object":{"id":"cs_verified","object":"checkout.session","payment_status":"%s",
             "amount_total":5000,"currency":"inr","payment_intent":"pi_verified","metadata":{"bookingId":"booking"}}}}
            """.formatted(version,paymentStatus);
    }
    @Test void officialSignatureAndPaidPayloadAreVerified() throws Exception {
        var gateway=new StripeGatewayImpl("sk_test_dummy","whsec_dummy");
        String payload=event("paid",com.stripe.Stripe.API_VERSION);
        var verified=gateway.constructEvent(payload,signed(payload));
        org.assertj.core.api.Assertions.assertThat(verified.eventId()).isEqualTo("evt_verified");
        org.assertj.core.api.Assertions.assertThat(verified.checkoutSessionId()).isEqualTo("cs_verified");
        org.assertj.core.api.Assertions.assertThat(verified.metadata().get("verifiedAmount")).isEqualTo("5000");
    }
    @Test void unpaidCompletionCannotSettleAndSchemaMismatchIsNotAcknowledged() throws Exception {
        var gateway=new StripeGatewayImpl("sk_test_dummy","whsec_dummy");
        String unpaid=event("unpaid",com.stripe.Stripe.API_VERSION);
        org.assertj.core.api.Assertions.assertThat(gateway.constructEvent(unpaid,signed(unpaid)).checkoutSessionId()).isNull();
        String unsupported=event("paid","2000-01-01");
        assertThatThrownBy(()->gateway.constructEvent(unsupported,signed(unsupported))).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void rejectsBogusWebhookSignature() {
        StripeGatewayImpl gateway =
                new StripeGatewayImpl("sk_test_dummy", "whsec_dummy");

        assertThatThrownBy(() -> gateway.constructEvent("{}", "t=0,v1=not-a-real-signature"))
                .isInstanceOf(PaymentSignatureException.class)
                .hasMessage("Invalid Stripe webhook signature");
    }
}

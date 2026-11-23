package com.skillbook.payment;

import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.*;

class RazorpaySignatureTest {
    @Test
    void checksHmacAndRejectsTamperingAndMissingSecrets() {
        // Standard HMAC-SHA256 test vector.
        String signature = "f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8";
        assertThatCode(() -> RazorpayGateway.verify("The quick brown fox jumps over the lazy dog", signature, "key"))
                .doesNotThrowAnyException();
        assertThatThrownBy(() -> RazorpayGateway.verify("tampered", signature, "key")).isInstanceOf(PaymentSignatureException.class);
        assertThatThrownBy(() -> RazorpayGateway.verify("payload", signature, "")).isInstanceOf(PaymentSignatureException.class);
        assertThatThrownBy(() -> RazorpayGateway.verify("payload", null, "key")).isInstanceOf(PaymentSignatureException.class);
    }
}

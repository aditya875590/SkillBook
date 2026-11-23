package com.skillbook.payment;

import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Map;

@Component
public class RazorpayGateway {
    private final String keyId;
    private final String keySecret;
    private final String webhookSecret;
    private final RestClient client;

    public RazorpayGateway(@Value("${razorpay.key-id:}") String keyId,
                           @Value("${razorpay.key-secret:}") String keySecret,
                           @Value("${razorpay.webhook-secret:}") String webhookSecret) {
        this.keyId = keyId;
        this.keySecret = keySecret;
        this.webhookSecret = webhookSecret;
        var factory = new org.springframework.http.client.SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(10000);
        factory.setReadTimeout(20000);
        this.client = RestClient.builder().baseUrl("https://api.razorpay.com/v1")
                .requestFactory(factory)
                .defaultHeaders(h -> h.setBasicAuth(keyId, keySecret)).build();
    }

    public String keyId() { return keyId; }

    public JsonNode createOrder(long amount, String currency, String receipt) {
        return request("/orders", Map.of("amount", amount, "currency", currency, "receipt", receipt));
    }

    public JsonNode payment(String id) {
        configured();
        if (id == null || !id.matches("pay_[A-Za-z0-9]+")) throw new IllegalArgumentException("Invalid payment ID");
        try {
            return client.get().uri("/payments/{id}", id).retrieve().body(JsonNode.class);
        } catch (org.springframework.web.client.RestClientException ex) {
            throw new PaymentGatewayException("Unable to verify Razorpay payment. Please retry.", ex);
        }
    }

    public String refund(String paymentId, long amount, String receipt) {
        return request("/payments/" + paymentId + "/refund",
                Map.of("amount", amount, "receipt", receipt)).path("id").asText();
    }

    private JsonNode request(String path, Object body) {
        configured();
        try {
            return client.post().uri(path).body(body).retrieve().body(JsonNode.class);
        } catch (org.springframework.web.client.RestClientException ex) {
            throw new PaymentGatewayException("Razorpay request failed. Check payment configuration or retry.", ex);
        }
    }

    private void configured() {
        if (keyId.isBlank() || keySecret.isBlank())
            throw new IllegalStateException("Razorpay is not configured yet. Add test keys to the backend .env.");
    }

    public void verifyCheckout(String orderId, String paymentId, String signature) {
        verify(orderId + "|" + paymentId, signature, keySecret);
    }

    public void verifyWebhook(String payload, String signature) {
        verify(payload, signature, webhookSecret);
    }

    static void verify(String payload, String signature, String secret) {
        try {
            if (secret == null || secret.isBlank() || signature == null || !signature.matches("[a-fA-F0-9]{64}"))
                throw new IllegalArgumentException("Missing signature configuration");
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            if (!MessageDigest.isEqual(mac.doFinal(payload.getBytes(StandardCharsets.UTF_8)), HexFormat.of().parseHex(signature)))
                throw new IllegalArgumentException("Signature mismatch");
        } catch (Exception ex) {
            throw new PaymentSignatureException("Invalid Razorpay signature", ex);
        }
    }
}

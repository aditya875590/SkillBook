package com.skillbook.payment;

import jakarta.annotation.PostConstruct;
import lombok.Getter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;
import java.util.Arrays;

@Component @Getter
public class PaymentEnvironment {
    @Value("${PAYMENT_MODE:sandbox}") private String mode;
    @Value("${LOCAL_MOCK_PAYMENTS:false}") private boolean mock;
    @Value("${stripe.secret-key:}") private String stripe;
    @Value("${razorpay.key-id:}") private String razorpay;
    private final Environment environment;
    public PaymentEnvironment(Environment environment) { this.environment=environment; }
    @PostConstruct void validate() {
        boolean local = Arrays.asList(environment.getActiveProfiles()).contains("local");
        boolean production = Arrays.asList(environment.getActiveProfiles()).contains("production");
        if (!mode.equals("sandbox") && !mode.equals("production")) throw new IllegalStateException("Invalid PAYMENT_MODE");
        if (mock && (!local || production || !mode.equals("sandbox")))
            throw new IllegalStateException("Mock payments require local profile and sandbox mode");
        if (mode.equals("sandbox") && ((!stripe.isBlank() && !stripe.startsWith("sk_test_"))
                || (!razorpay.isBlank() && !razorpay.startsWith("rzp_test_"))))
            throw new IllegalStateException("Sandbox requires test payment credentials");
        if (mode.equals("production") && (stripe.startsWith("sk_test_") || razorpay.startsWith("rzp_test_")))
            throw new IllegalStateException("Production requires live payment credentials");
    }
}

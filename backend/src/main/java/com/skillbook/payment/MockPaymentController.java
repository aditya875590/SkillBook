package com.skillbook.payment;

import com.skillbook.booking.*;
import com.skillbook.common.ApiResponse;
import com.skillbook.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.util.*;

/** Explicit development simulator. No external payment is represented as successful. */
@RestController @RequiredArgsConstructor
public class MockPaymentController {
    private final PaymentEnvironment environment;
    private final BookingRepository bookings;
    private final PaymentRepository payments;
    private final PaymentService service;
    @GetMapping("/payment/settings")
    public ApiResponse<Map<String,Object>> settings() {
        return ApiResponse.ok(Map.of("mode",environment.getMode(),"mockEnabled",environment.isMock()));
    }
    public record Outcome(String outcome) {}
    @PostMapping("/bookings/{id}/mock-payment") @Transactional @PreAuthorize("hasRole('STUDENT')")
    public ApiResponse<String> simulate(Principal principal, @PathVariable UUID id, @RequestBody Outcome request) {
        if (!environment.isMock()) throw new ResourceNotFoundException("Local simulator is disabled");
        var booking = bookings.findByIdForUpdate(id).orElseThrow();
        if (!booking.getStudent().getEmail().equals(principal.getName())) throw new ResourceNotFoundException("Booking not found");
        if (!Set.of("success","failed","pending","expired").contains(request.outcome())) throw new IllegalArgumentException("Unknown simulation");
        if (booking.getStatus()!=BookingStatus.PENDING_PAYMENT || !booking.isPaymentRequired()) throw new IllegalStateException("Reservation is not awaiting payment");
        var payment = payments.findByBookingId(id).orElseGet(() -> {
            var p = new Payment(booking,booking.getStudent(),booking.getAmount());
            p.setProvider("MOCK"); p.setStripeCheckoutSessionId("mock_"+id);
            return payments.saveAndFlush(p);
        });
        if (!payment.getProvider().equals("MOCK")) throw new IllegalStateException("An external checkout already exists");
        var event = new StripeGateway.WebhookEvent("local.simulation",payment.getStripeCheckoutSessionId(),"mock_"+id,Map.of());
        switch(request.outcome()) {
            case "success" -> service.onCheckoutCompleted(event);
            case "expired" -> service.onCheckoutExpired(event);
            case "failed" -> payment.setStatus(PaymentStatus.FAILED);
            default -> payment.setStatus(PaymentStatus.PENDING);
        }
        return ApiResponse.ok("LOCAL MOCK — " + request.outcome() + "; no money moved");
    }
}

package com.skillbook.payment;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.skillbook.booking.*;
import com.skillbook.common.Role;
import com.skillbook.exception.ResourceNotFoundException;
import com.skillbook.notification.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class RazorpayService {
    private final PaymentRepository payments;
    private final BookingRepository bookings;
    private final RazorpayGateway gateway;
    private final PaymentService paymentService;
    private final NotificationService notifications;
    private final ObjectMapper mapper;

    public record Order(String keyId, String orderId, long amount, String currency) {}
    public record Verification(String razorpay_order_id, String razorpay_payment_id, String razorpay_signature) {}

    @Transactional
    public Order checkout(String email, UUID bookingId) {
        Booking booking = owned(email, bookingId);
        if (!booking.isPaymentRequired()) throw new IllegalStateException("No payment is required for this booking");
        if ((booking.getStatus() != BookingStatus.CONFIRMED && booking.getStatus() != BookingStatus.PENDING_PAYMENT) || booking.getAmount().signum() <= 0
                || (booking.getReservationExpiresAt() != null && !booking.getReservationExpiresAt().isAfter(OffsetDateTime.now()))
                || !booking.getSlot().getStartAt().isAfter(OffsetDateTime.now()))
            throw new IllegalStateException("This booking cannot be paid");
        Payment payment = payments.findByBookingId(bookingId).orElse(null);
        if (payment != null && payment.getStatus() != PaymentStatus.PENDING && payment.getStatus() != PaymentStatus.FAILED)
            throw new IllegalStateException("Booking is already settled");
        if (payment != null && !"RAZORPAY".equals(payment.getProvider()))
            throw new IllegalStateException("Continue the existing Stripe payment for this booking.");
        if (payment == null) {
            payment = new Payment(booking, booking.getStudent(), booking.getAmount());
            payment.setProvider("RAZORPAY");
            payment = payments.save(payment);
        }
        long amount = payment.getAmount().movePointRight(2).longValueExact();
        if (payment.getRazorpayOrderId() == null) {
            JsonNode order = gateway.createOrder(amount, payment.getCurrency(), payment.getId().toString());
            String orderId = order.path("id").asText();
            if (!orderId.startsWith("order_")) throw new IllegalStateException("Razorpay returned an invalid order");
            payment.setRazorpayOrderId(orderId);
        }
        return new Order(gateway.keyId(), payment.getRazorpayOrderId(), amount, payment.getCurrency());
    }

    @Transactional
    public void verify(String email, UUID bookingId, Verification verification) {
        owned(email, bookingId);
        Payment payment = payments.findByBookingId(bookingId).orElseThrow();
        if (!"RAZORPAY".equals(payment.getProvider()) || payment.getRazorpayOrderId() == null
                || !payment.getRazorpayOrderId().equals(verification.razorpay_order_id()))
            throw new IllegalArgumentException("Payment order does not match this booking");
        gateway.verifyCheckout(payment.getRazorpayOrderId(), verification.razorpay_payment_id(), verification.razorpay_signature());
        settle(payment, gateway.payment(verification.razorpay_payment_id()));
    }

    @Transactional
    public void webhook(String payload, String signature) {
        gateway.verifyWebhook(payload, signature);
        JsonNode event;
        try { event = mapper.readTree(payload); }
        catch (Exception ex) { throw new IllegalArgumentException("Invalid webhook payload"); }
        if (!"payment.captured".equals(event.path("event").asText())) return;
        JsonNode entity = event.path("payload").path("payment").path("entity");
        Payment found = payments.findByRazorpayOrderId(entity.path("order_id").asText()).orElse(null);
        if (found == null) throw new IllegalStateException("Payment order not committed yet; retry webhook");
        bookings.findByIdForUpdate(found.getBooking().getId()).orElseThrow();
        // Refresh after taking the booking lock: checkout verification may have settled it.
        entityManager.refresh(found);
        settle(found, entity);
    }

    private final jakarta.persistence.EntityManager entityManager;

    private Booking owned(String email, UUID bookingId) {
        Booking booking = bookings.findByIdForUpdate(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking", "id", bookingId));
        if (!booking.getStudent().getEmail().equals(email) || booking.getStudent().getRole() != Role.STUDENT)
            throw new ResourceNotFoundException("Booking", "id", bookingId);
        return booking;
    }

    private void settle(Payment payment, JsonNode entity) {
        if (!payment.getRazorpayOrderId().equals(entity.path("order_id").asText())
                || !payment.getCurrency().equals(entity.path("currency").asText())
                || payment.getAmount().movePointRight(2).longValueExact() != entity.path("amount").asLong(-1))
            throw new IllegalArgumentException("Payment details do not match the booking");
        if (!"captured".equals(entity.path("status").asText()))
            throw new IllegalStateException("Payment is awaiting capture. My Bookings will update after confirmation.");
        if (payment.getStatus() != PaymentStatus.PENDING && payment.getStatus() != PaymentStatus.FAILED) return;
        payment.setRazorpayPaymentId(entity.path("id").asText());
        payment.setStatus(PaymentStatus.PAID);
        payment.setPaidAt(OffsetDateTime.now(ZoneOffset.UTC));
        if (payment.getBooking().getStatus() == BookingStatus.CANCELLED)
            paymentService.refundForCancelIfPaid(payment.getBooking());
        else {
            var booking = payment.getBooking();
            if (booking.getStatus() == BookingStatus.PENDING_PAYMENT) {
                if (booking.getReservationExpiresAt() != null && !booking.getReservationExpiresAt().isAfter(OffsetDateTime.now())) {
                    paymentService.releaseReservation(booking);
                    paymentService.refundForCancelIfPaid(booking);
                    return;
                }
                booking.setStatus(BookingStatus.CONFIRMED);
                notifications.notifyBookingCreated(booking);
            }
            notifications.notifyPaymentReceived(booking, payment.getAmount());
        }
    }
}

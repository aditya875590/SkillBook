package com.skillbook.payment;

import com.skillbook.booking.Booking;
import com.skillbook.booking.BookingRepository;
import com.skillbook.booking.BookingStatus;
import com.skillbook.common.Role;
import com.skillbook.exception.ResourceNotFoundException;
import com.skillbook.notification.NotificationService;
import com.skillbook.payment.dto.CheckoutResponse;
import com.skillbook.payment.dto.PaymentInfo;
import com.skillbook.user.User;
import com.skillbook.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PaymentService {

    private static final Logger log = LoggerFactory.getLogger(PaymentService.class);
    private static final String PRODUCT_NAME = "SkillBook tutoring session";

    private final PaymentRepository paymentRepository;
    private final BookingRepository bookingRepository;
    private final UserRepository userRepository;
    private final StripeGateway stripeGateway;
    private final RazorpayGateway razorpayGateway;
    private final NotificationService notificationService;
    private final WebhookReceiptRepository receipts;

    @Value("${stripe.return-url:http://localhost:5173/bookings}")
    private String returnUrl;

    /**
     * Transactional so the PENDING row and its checkout session id commit
     * together. A transient Stripe failure rolls back the whole attempt,
     * leaving no dangling row; the student simply retries for a fresh session.
     */
    @Transactional
    public CheckoutResponse createCheckout(String email, UUID bookingId) {
        User student = findStudentByEmail(email);
        bookingRepository.findByIdForUpdate(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking", "id", bookingId));
        Booking booking = bookingRepository.findByIdAndStudentId(bookingId, student.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Booking", "id", bookingId));

        if (booking.getStatus() != BookingStatus.CONFIRMED && booking.getStatus() != BookingStatus.PENDING_PAYMENT) {
            throw new IllegalStateException("This reservation cannot be paid");
        }
        if (booking.getReservationExpiresAt() != null && !booking.getReservationExpiresAt().isAfter(OffsetDateTime.now()))
            throw new IllegalStateException("Reservation expired. Please select a new time.");
        if (!booking.getSlot().getStartAt().isAfter(OffsetDateTime.now(ZoneOffset.UTC)))
            throw new IllegalStateException("Cannot start payment after the lesson begins");
        if (booking.getAmount().signum() == 0) {
            return new CheckoutResponse(null, PaymentStatus.PAID.name());
        }
        if (!booking.isPaymentRequired()) throw new IllegalStateException("No payment is required for this booking");

        Payment payment = paymentRepository.findByBookingId(bookingId).orElse(null);
        if (payment != null && !"STRIPE".equals(payment.getProvider()))
            throw new IllegalStateException("Continue the existing Razorpay payment for this booking.");
        PaymentStatus current = payment != null ? payment.getStatus() : null;
        if (current == PaymentStatus.PAID || current == PaymentStatus.REFUNDED
                || current == PaymentStatus.PARTIALLY_REFUNDED) {
            throw new IllegalStateException("Booking is already settled");
        }
        if (payment == null) {
            payment = paymentRepository.save(new Payment(booking, student, booking.getAmount()));
        }

        StripeGateway.CheckoutSessionResult result = payment.getStripeCheckoutSessionId() == null ? null
                : stripeGateway.reusableCheckoutSession(payment.getStripeCheckoutSessionId());
        if (result == null && payment.getStripeCheckoutSessionId() != null)
            throw new IllegalStateException("Checkout expired. Cancel this reservation and book again.");
        if (result == null) result = createSession(payment);
        payment.setStripeCheckoutSessionId(result.sessionId());
        payment.setStatus(PaymentStatus.PENDING);
        return new CheckoutResponse(result.url(), PaymentStatus.PENDING.name());
    }

    /**
     * Transactional so the whole event handling (including lazy associations
     * such as booking status) runs in one persistence context.
     */
    @Transactional
    public void handleWebhook(String payload, String signatureHeader) {
        StripeGateway.WebhookEvent event = stripeGateway.constructEvent(payload, signatureHeader);
        if (event.type().startsWith("refund.")) { onRefund(event); return; }
        if (event.checkoutSessionId() == null) return;
        var payment = paymentRepository.findByStripeCheckoutSessionId(event.checkoutSessionId()).orElse(null);
        if (payment == null) throw new IllegalStateException("Checkout not committed yet; retry webhook");
        bookingRepository.findByIdForUpdate(payment.getBooking().getId()).orElseThrow();
        entityManager.refresh(payment);
        if (event.eventId() != null && receipts.existsById(event.eventId())) return;
        switch (event.type()) {
            case "checkout.session.completed", "checkout.session.async_payment_succeeded" -> onCheckoutCompleted(event);
            case "checkout.session.expired" -> onCheckoutExpired(event);
            case "checkout.session.async_payment_failed" -> {
                if (payment.getStatus() == PaymentStatus.PENDING) payment.setStatus(PaymentStatus.FAILED);
            }
            default -> log.info("Ignoring unhandled Stripe event: {}", event.type());
        }
        if (event.eventId() != null) receipts.save(new WebhookReceipt(event.eventId(), event.type()));
    }

    @Transactional
    public void onCheckoutCompleted(StripeGateway.WebhookEvent event) {
        String sessionId = event.checkoutSessionId();
        if (sessionId == null) {
            log.warn("checkout.session.completed delivered without a session id; ignoring");
            return;
        }
        Payment payment = paymentRepository.findByStripeCheckoutSessionId(sessionId).orElse(null);
        if (payment == null) {
            log.warn("Webhook references unknown checkout session {}; ignoring", sessionId);
            return;
        }
        bookingRepository.findByIdForUpdate(payment.getBooking().getId()).orElseThrow();
        entityManager.refresh(payment);
        if(event.metadata().containsKey("verifiedAmount") &&
                (!Long.toString(toCents(payment.getAmount())).equals(event.metadata().get("verifiedAmount"))
                || !payment.getCurrency().equalsIgnoreCase(event.metadata().get("verifiedCurrency"))))
            throw new IllegalArgumentException("Stripe amount or currency does not match the reservation");
        if (payment.getStatus() != PaymentStatus.PENDING && payment.getStatus() != PaymentStatus.FAILED) {
            log.info("Payment {} already settled ({}); ignoring duplicate webhook", payment.getId(), payment.getStatus());
            return;
        }

        payment.setStatus(PaymentStatus.PAID);
        payment.setStripePaymentIntentId(event.paymentIntentId());
        payment.setPaidAt(OffsetDateTime.now(ZoneOffset.UTC));

        Booking booking = payment.getBooking();
        if (booking.getStatus() == BookingStatus.PENDING_PAYMENT && booking.getReservationExpiresAt() != null
                && !booking.getReservationExpiresAt().isAfter(OffsetDateTime.now())) releaseReservation(booking);
        if (booking.getStatus() == BookingStatus.CANCELLED) {
            log.info("Booking {} was cancelled while paying; refunding immediately", booking.getId());
            refundForCancelIfPaid(booking);
        } else {
            if (booking.getStatus() == BookingStatus.PENDING_PAYMENT) {
                booking.setStatus(BookingStatus.CONFIRMED);
                notificationService.notifyBookingCreated(booking);
            }
            notificationService.notifyPaymentReceived(booking, payment.getAmount());
        }
    }

    @Transactional
    public void onCheckoutExpired(StripeGateway.WebhookEvent event) {
        String sessionId = event.checkoutSessionId();
        if (sessionId == null) return;
        var payment = paymentRepository.findByStripeCheckoutSessionId(sessionId).orElse(null);
        if (payment == null) return;
        bookingRepository.findByIdForUpdate(payment.getBooking().getId()).orElseThrow();
        entityManager.refresh(payment);
        if (payment.getStatus() == PaymentStatus.PENDING || payment.getStatus() == PaymentStatus.FAILED) {
            payment.setStatus(PaymentStatus.FAILED);
            releaseReservation(payment.getBooking());
        }
    }

    public void releaseReservation(Booking booking) {
        if (booking.getStatus() != BookingStatus.PENDING_PAYMENT) return;
        booking.setStatus(BookingStatus.CANCELLED);
        booking.setCancelledAt(OffsetDateTime.now(ZoneOffset.UTC));
        booking.setCancellationFee(BigDecimal.ZERO);
        booking.setRefundAmount(booking.getAmount());
        booking.getSlot().setStatus(com.skillbook.availability.AvailabilitySlotStatus.AVAILABLE);
    }

    private void onRefund(StripeGateway.WebhookEvent event) {
        String id=event.metadata().get("refundId");
        if(id==null) return;
        var payment=paymentRepository.findByStripeRefundId(id).orElse(null);
        if(payment==null) throw new IllegalStateException("Refund not committed yet; retry webhook");
        bookingRepository.findByIdForUpdate(payment.getBooking().getId()).orElseThrow();
        entityManager.refresh(payment);
        if(event.eventId()!=null && receipts.existsById(event.eventId())) return;
        if(payment.getStatus()==PaymentStatus.REFUND_PENDING) {
            String status=event.metadata().get("refundStatus");
            if("succeeded".equals(status)) finishRefund(payment);
            else if("failed".equals(status) || "canceled".equals(status)) payment.setStatus(PaymentStatus.REFUND_FAILED);
        }
        if(event.eventId()!=null) receipts.save(new WebhookReceipt(event.eventId(),event.type()));
    }

    private void finishRefund(Payment payment) {
        payment.setRefundedAt(OffsetDateTime.now(ZoneOffset.UTC));
        payment.setStatus(payment.getRefundAmount().compareTo(payment.getAmount()) >= 0
                ? PaymentStatus.REFUNDED : PaymentStatus.PARTIALLY_REFUNDED);
        notificationService.notifyPaymentRefunded(payment.getBooking(),payment.getRefundAmount());
    }

    @Transactional
    public void refundForCancelIfPaid(Booking booking) {
        Payment payment = paymentRepository.findByBookingId(booking.getId()).orElse(null);
        if (payment == null || payment.getStatus() != PaymentStatus.PAID) {
            return;
        }
        BigDecimal refundAmount = booking.getRefundAmount();
        if (refundAmount == null || refundAmount.signum() <= 0) {
            return;
        }
        payment.setRefundAmount(refundAmount);
        if ("MOCK".equals(payment.getProvider())) {
            payment.setStripeRefundId("mock-refund-" + payment.getId());
        } else if ("RAZORPAY".equals(payment.getProvider())) {
            payment.setRazorpayRefundId(razorpayGateway.refund(payment.getRazorpayPaymentId(),
                    toCents(refundAmount), payment.getId().toString()));
        } else {
            StripeGateway.RefundResult refund = stripeGateway.refund(new StripeGateway.RefundRequest(
                payment.getStripePaymentIntentId(),
                toCents(refundAmount),
                payment.getCurrency()
        ));
        payment.setStripeRefundId(refund.id());
        if(!"succeeded".equals(refund.status())) {
            payment.setStatus("failed".equals(refund.status()) || "canceled".equals(refund.status())
                    ? PaymentStatus.REFUND_FAILED : PaymentStatus.REFUND_PENDING);
            return;
        }
        }
        finishRefund(payment);
    }

    public Optional<PaymentInfo> paymentInfoForBooking(UUID bookingId) {
        return paymentRepository.findByBookingId(bookingId).map(PaymentInfo::from);
    }

    private StripeGateway.CheckoutSessionResult createSession(Payment payment) {
        StripeGateway.CheckoutRequest request = new StripeGateway.CheckoutRequest(
                payment.getBooking().getId(),
                payment.getId(),
                toCents(payment.getAmount()),
                payment.getCurrency(),
                returnUrl,
                PRODUCT_NAME
        );
        return stripeGateway.createCheckoutSession(request);
    }

    private long toCents(BigDecimal amount) {
        return amount.movePointRight(2).longValueExact();
    }

    private final jakarta.persistence.EntityManager entityManager;

    private User findStudentByEmail(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User", "email", email));
        if (user.getRole() != Role.STUDENT) {
            throw new IllegalArgumentException("Only students can pay for bookings");
        }
        return user;
    }
}

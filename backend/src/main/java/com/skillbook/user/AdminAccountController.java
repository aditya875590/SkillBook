package com.skillbook.user;

import com.skillbook.booking.*;
import com.skillbook.availability.AvailabilitySlotStatus;
import com.skillbook.common.*;
import com.skillbook.exception.ResourceNotFoundException;
import com.skillbook.notification.NotificationService;
import com.skillbook.payment.PaymentRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.math.BigDecimal;
import java.security.Principal;
import java.time.OffsetDateTime;
import java.util.UUID;

@RestController
@RequestMapping("/admin/accounts")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminAccountController {
    private final UserRepository users;
    private final BookingRepository bookings;
    private final PaymentRepository payments;
    private final NotificationService notifications;
    private final jakarta.persistence.EntityManager entityManager;
    public record Account(UUID id, String name, String email, Role role, boolean active) {
        static Account from(User u) { return new Account(u.getId(), u.getName(), u.getEmail(), u.getRole(), u.isActive()); }
    }
    public record Confirmation(@AssertTrue boolean confirmed) {}

    @GetMapping
    @Transactional(readOnly = true)
    public ApiResponse<Page<Account>> list(@RequestParam(defaultValue = "0") int page) {
        return ApiResponse.ok(users.findByRoleNot(Role.ADMIN, PageRequest.of(Math.max(0, page), 20, Sort.by("name", "id"))).map(Account::from));
    }

    @PostMapping("/{id}/deactivate")
    @Transactional
    public ApiResponse<Account> deactivate(Principal principal, @PathVariable UUID id, @Valid @RequestBody Confirmation confirmation) {
        var target = users.lockById(id).orElseThrow(() -> new ResourceNotFoundException("Account not found"));
        entityManager.refresh(target);
        if (target.getRole() == Role.ADMIN || target.getEmail().equals(principal.getName()))
            throw new IllegalArgumentException("Administrator accounts cannot be deactivated here");
        if (!target.isActive()) return ApiResponse.ok(Account.from(target));
        var related = target.getRole() == Role.TUTOR
                ? bookings.findAllBySlot_Tutor_IdOrderByCreatedAtDesc(id)
                : bookings.findAllByStudentIdOrderByCreatedAtDesc(id);
        var admin = users.findByEmail(principal.getName()).orElseThrow();
        var confirmed = related.stream().map(row -> {
            var booking = bookings.findByIdForUpdate(row.getId()).orElseThrow();
            entityManager.refresh(booking);
            return booking;
        }).filter(booking -> booking.getStatus() == BookingStatus.CONFIRMED || booking.getStatus() == BookingStatus.PENDING_PAYMENT).toList();
        // Validate all settlements before changes or notifications.
        for (var booking : confirmed) {
            if (payments.findByBookingId(booking.getId()).isPresent())
                throw new IllegalStateException("Resolve existing payments and cancel their bookings before deactivating this account.");
        }
        for (var booking : confirmed) {
            booking.setStatus(BookingStatus.CANCELLED);
            booking.setCancelledAt(OffsetDateTime.now());
            booking.setCancelledBy(admin);
            booking.setCancellationFee(BigDecimal.ZERO);
            booking.setRefundAmount(BigDecimal.ZERO);
            booking.getSlot().setStatus(AvailabilitySlotStatus.AVAILABLE);
            notifications.notifyBookingCancelled(booking);
        }
        target.setActive(false);
        return ApiResponse.ok(Account.from(target));
    }
}

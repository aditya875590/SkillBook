package com.skillbook.booking;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BookingRepository extends JpaRepository<Booking, UUID> {
    boolean existsByStudent_IdAndSlot_Tutor_Id(UUID student, UUID tutor);
    List<Booking> findByStatusAndReservationExpiresAtBefore(BookingStatus status, OffsetDateTime now);

    List<Booking> findAllByStudentIdOrderByCreatedAtDesc(UUID studentId);
    List<Booking> findAllBySlot_Tutor_IdOrderByCreatedAtDesc(UUID tutorId);

    Optional<Booking> findByIdAndStudentId(UUID id, UUID studentId);

    @org.springframework.data.jpa.repository.Query(value = "select * from bookings where id = :id for update", nativeQuery = true)
    Optional<Booking> findByIdForUpdate(@org.springframework.data.repository.query.Param("id") UUID id);

    List<Booking> findByStatusAndSlot_EndAtBefore(BookingStatus status, OffsetDateTime endAtBefore);

    List<Booking> findByStatusAndSlot_StartAtBetweenAndReminderSentAtIsNull(
            BookingStatus status, OffsetDateTime startAtFrom, OffsetDateTime startAtTo);
}

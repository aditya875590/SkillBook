package com.skillbook.chat;

import com.skillbook.booking.*;
import com.skillbook.availability.*;
import com.skillbook.common.Role;
import com.skillbook.user.*;
import com.skillbook.notification.*;
import com.skillbook.realtime.UserEvent;
import com.skillbook.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.context.ApplicationEventPublisher;
import java.time.*;
import java.util.*;

@Service @RequiredArgsConstructor
public class RequestService {
    private final ConversationRequestRepository requests;
    private final ConversationRepository conversations;
    private final UserRepository users;
    private final BookingRepository bookings;
    private final AvailabilitySlotRepository slots;
    private final InteractionPolicy policy;
    private final NotificationService notifications;
    private final ApplicationEventPublisher events;
    private final jakarta.persistence.EntityManager entityManager;

    public record View(ConversationRequest request,String studentName,String tutorName,OffsetDateTime startAt,
                       OffsetDateTime endAt,java.math.BigDecimal amount,String currency,String bookingStatus) {}
    public View view(ConversationRequest r) {
        var b=r.getBookingId()==null?null:bookings.findById(r.getBookingId()).orElseThrow();
        return new View(r,users.findById(r.getStudentId()).orElseThrow().getName(),users.findById(r.getTutorId()).orElseThrow().getName(),
                b==null?null:b.getSlot().getStartAt(),b==null?null:b.getSlot().getEndAt(),b==null?null:b.getAmount(),
                b==null?null:b.getCurrency(),b==null?null:b.getStatus().name());
    }
    @Transactional(readOnly=true)
    public List<View> list(String email) {
        var me=policy.user(email).getId();
        return requests.findByStudentIdOrTutorIdOrderByCreatedAtDesc(me,me).stream().map(this::view).toList();
    }
    @Transactional
    public ConversationRequest create(String email,UUID tutor,String subject,String reason,String introduction) {
        var student=policy.user(email);
        if(student.getRole()!=Role.STUDENT) throw new org.springframework.security.access.AccessDeniedException("Only students can request");
        users.lockById(student.getId()).orElseThrow();
        policy.eligible(student.getId(),tutor);
        if(conversations.existsByStudentIdAndTutorId(student.getId(),tutor)) throw new IllegalStateException("Conversation is already approved");
        return create(student.getId(),tutor,ConversationRequest.Kind.CONVERSATION,subject,reason,introduction,null,false,Instant.now().plusSeconds(7*86400));
    }
    public ConversationRequest forBooking(Booking booking,String subject,String reason,boolean consultation,boolean video) {
        return create(booking.getStudent().getId(),booking.getSlot().getTutor().getId(),
                consultation?ConversationRequest.Kind.CONSULTATION:ConversationRequest.Kind.LESSON,
                subject==null||subject.isBlank()?"Tutoring":subject,reason==null||reason.isBlank()?"I'd like to schedule a session.":reason,
                booking.getMessage(),booking.getId(),video,booking.getReservationExpiresAt().toInstant());
    }
    private ConversationRequest create(UUID student,UUID tutor,ConversationRequest.Kind kind,String subject,String reason,
                                       String intro,UUID booking,boolean video,Instant expires) {
        String key=student+":"+tutor+":"+kind;
        if(requests.existsByPendingKey(key)) throw new IllegalStateException("You already have a pending request of this type");
        var r=new ConversationRequest();
        r.setStudentId(student);r.setTutorId(tutor);r.setKind(kind);r.setSubject(subject.strip());r.setReason(reason.strip());
        r.setIntroduction(intro);r.setBookingId(booking);r.setVideo(video);r.setExpiresAt(expires);r.setPendingKey(key);
        requests.saveAndFlush(r);
        notifications.notifyRequest(users.findById(tutor).orElseThrow(),"New "+kind.name().toLowerCase()+" request from "+users.findById(student).orElseThrow().getName());
        changed(r);return r;
    }
    @Transactional
    public View action(String email,UUID id,String action,UUID slotId) {
        var me=policy.user(email);
        // Lock student first, matching booking creation, then request and booking.
        var snapshot=requests.findById(id).orElseThrow(()->new ResourceNotFoundException("Request not found"));
        if(!me.getId().equals(snapshot.getStudentId())&&!me.getId().equals(snapshot.getTutorId())) throw new ResourceNotFoundException("Request not found");
        users.lockById(snapshot.getStudentId()).orElseThrow();
        var r=requests.lock(id).orElseThrow();
        entityManager.refresh(r);
        boolean teacher=me.getId().equals(r.getTutorId());
        if(action.equals("seen")) {if(teacher)r.setSeen(true);changed(r);return view(r);}
        if((action.equals("cancel")&&teacher)||(!action.equals("cancel")&&!teacher))
            throw new org.springframework.security.access.AccessDeniedException("Not permitted");
        if(r.getState()==ConversationRequest.State.ACCEPTED&&action.equals("accept")) return view(r);
        if(r.getState()!=ConversationRequest.State.PENDING) throw new IllegalStateException("Request is no longer pending");
        if(!r.getExpiresAt().isAfter(Instant.now())) {finish(r,ConversationRequest.State.EXPIRED);return view(r);}
        if(action.equals("reschedule")) {
            if(r.getKind()!=ConversationRequest.Kind.CONSULTATION||slotId==null) throw new IllegalArgumentException("Choose a consultation slot");
            var b=bookings.findByIdForUpdate(r.getBookingId()).orElseThrow();
            var slot=slots.findByIdForUpdate(slotId).orElseThrow();
            if(!slot.getTutor().getId().equals(r.getTutorId())||slot.getStatus()!=AvailabilitySlotStatus.AVAILABLE||
                    !slot.getStartAt().isAfter(OffsetDateTime.now())||
                    !Duration.between(slot.getStartAt(),slot.getEndAt()).equals(Duration.between(b.getSlot().getStartAt(),b.getSlot().getEndAt())))
                throw new IllegalStateException("Choose an available slot with the same duration");
            b.getSlot().setStatus(AvailabilitySlotStatus.AVAILABLE);b.setSlot(slot);slot.setStatus(AvailabilitySlotStatus.BOOKED);
            if(slot.getStartAt().toInstant().isBefore(r.getExpiresAt()))r.setExpiresAt(slot.getStartAt().toInstant());
            b.setReservationExpiresAt(r.getExpiresAt().atOffset(ZoneOffset.UTC));
            notifications.notifyRequest(users.findById(r.getStudentId()).orElseThrow(),"Your consultation time was updated. Review it in Requests; you may cancel before approval.");
            changed(r);return view(r);
        }
        switch(action) {
            case "accept" -> {
                policy.eligible(r.getStudentId(),r.getTutorId());
                if(!conversations.existsByStudentIdAndTutorId(r.getStudentId(),r.getTutorId()))
                    conversations.saveAndFlush(new Conversation(r.getStudentId(),r.getTutorId()));
                if(r.getBookingId()!=null) {
                    var b=bookings.findByIdForUpdate(r.getBookingId()).orElseThrow();
                    if(b.getStatus()!=BookingStatus.PENDING_APPROVAL) throw new IllegalStateException("Booking is no longer awaiting approval");
                    if(!b.getSlot().getStartAt().isAfter(OffsetDateTime.now())) throw new IllegalStateException("Session has already started");
                    b.setStatus(b.isPaymentRequired()?BookingStatus.PENDING_PAYMENT:BookingStatus.CONFIRMED);
                    b.setReservationExpiresAt(OffsetDateTime.now().plusMinutes(30).isBefore(b.getSlot().getStartAt())?OffsetDateTime.now().plusMinutes(30):b.getSlot().getStartAt());
                    if(!b.isPaymentRequired()) notifications.notifyBookingCreated(b);
                }
                r.setState(ConversationRequest.State.ACCEPTED);r.setPendingKey(null);r.setSeen(true);
                notifications.notifyRequest(users.findById(r.getStudentId()).orElseThrow(),"Your request was accepted. You can now message your teacher.");
                changed(r);
            }
            case "decline" -> finish(r,ConversationRequest.State.DECLINED);
            case "cancel" -> finish(r,ConversationRequest.State.CANCELLED);
            default -> throw new IllegalArgumentException("Unknown request action");
        }
        return view(r);
    }
    private void finish(ConversationRequest r,ConversationRequest.State state) {
        r.setState(state);r.setPendingKey(null);
        if(r.getBookingId()!=null) {
            var b=bookings.findByIdForUpdate(r.getBookingId()).orElseThrow();
            if(b.getStatus()==BookingStatus.PENDING_APPROVAL) {
                b.setStatus(BookingStatus.CANCELLED);b.setCancelledAt(OffsetDateTime.now());
                b.getSlot().setStatus(AvailabilitySlotStatus.AVAILABLE);
            }
        }
        notifications.notifyRequest(users.findById(r.getStudentId()).orElseThrow(),
                state==ConversationRequest.State.DECLINED?"Your teacher couldn't accept this request. You are welcome to explore other teachers.":"Your request is "+state.name().toLowerCase()+".");
        changed(r);
    }
    @Transactional
    public void expire() {
        for(var candidate:requests.findByStateAndExpiresAtBefore(ConversationRequest.State.PENDING,Instant.now())) {
            users.lockById(candidate.getStudentId()).orElseThrow();
            var r=requests.lock(candidate.getId()).orElseThrow();
            entityManager.refresh(r);
            if(r.getState()==ConversationRequest.State.PENDING) finish(r,ConversationRequest.State.EXPIRED);
        }
    }
    private void changed(ConversationRequest r) {
        for(var id:List.of(r.getStudentId(),r.getTutorId())) events.publishEvent(new UserEvent(id,"request",Map.of("id",r.getId(),"state",r.getState().name())));
    }
}

package com.skillbook.chat;
import com.skillbook.common.Role;
import com.skillbook.user.*;
import com.skillbook.booking.BookingRepository;
import com.skillbook.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.data.domain.PageRequest;
import java.util.UUID;

@Service @RequiredArgsConstructor
public class InteractionPolicy {
    private final UserRepository users;
    private final DirectRepository messages;
    private final UserBlockRepository blocks;
    private final BookingRepository bookings;
    public User user(String email) {
        var u=users.findByEmail(email).orElseThrow(() -> new ResourceNotFoundException("Account not found"));
        if (!u.isActive() || u.getRole()==Role.ADMIN) throw new IllegalStateException("Account cannot communicate");
        return u;
    }
    public void allow(UUID me, UUID peer) {
        var sender=users.findById(me).orElseThrow();
        var recipient=users.findById(peer).orElseThrow(() -> new ResourceNotFoundException("Recipient not found"));
        if (!sender.isActive() || !recipient.isActive() || sender.getRole()==recipient.getRole()
                || sender.getRole()==Role.ADMIN || recipient.getRole()==Role.ADMIN || me.equals(peer))
            throw new IllegalStateException("Choose an active student or tutor");
        if (blocks.existsByOwnerIdAndBlockedId(me,peer) || blocks.existsByOwnerIdAndBlockedId(peer,me))
            throw new IllegalStateException("Communication is blocked");
        if (sender.getRole()==Role.TUTOR && messages.thread(me,peer,PageRequest.of(0,1)).isEmpty()
                && !bookings.existsByStudent_IdAndSlot_Tutor_Id(peer,me))
            throw new IllegalStateException("Students must start a conversation or book a lesson first");
    }
}

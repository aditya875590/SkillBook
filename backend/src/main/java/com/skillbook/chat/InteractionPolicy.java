package com.skillbook.chat;
import com.skillbook.common.Role;
import com.skillbook.user.*;
import com.skillbook.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.util.UUID;

@Service @RequiredArgsConstructor
public class InteractionPolicy {
    private final UserRepository users;
    private final ConversationRepository conversations;
    private final UserBlockRepository blocks;
    public User user(String email) {
        var u=users.findByEmail(email).orElseThrow(() -> new ResourceNotFoundException("Account not found"));
        if (!u.isActive() || u.getRole()==Role.ADMIN) throw new IllegalStateException("Account cannot communicate");
        return u;
    }
    public void allow(UUID me, UUID peer) {
        eligible(me,peer);
        history(me,peer);
    }
    public void history(UUID me,UUID peer) {
        var sender=users.findById(me).orElseThrow();
        var student=sender.getRole()==Role.STUDENT?me:peer;
        var tutor=sender.getRole()==Role.TUTOR?me:peer;
        if(!conversations.existsByStudentIdAndTutorId(student,tutor))
            throw new org.springframework.security.access.AccessDeniedException("Teacher approval is required");
    }
    public void eligible(UUID me, UUID peer) {
        var sender=users.findById(me).orElseThrow();
        var recipient=users.findById(peer).orElseThrow(() -> new ResourceNotFoundException("Recipient not found"));
        if (!sender.isActive() || !recipient.isActive() || sender.getRole()==recipient.getRole()
                || sender.getRole()==Role.ADMIN || recipient.getRole()==Role.ADMIN || me.equals(peer))
            throw new IllegalStateException("Choose an active student or tutor");
        if (blocks.existsByOwnerIdAndBlockedId(me,peer) || blocks.existsByOwnerIdAndBlockedId(peer,me))
            throw new IllegalStateException("Communication is blocked");
    }
}

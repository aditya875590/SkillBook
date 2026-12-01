package com.skillbook;
import com.skillbook.chat.*;
import com.skillbook.user.UserRepository;
import lombok.RequiredArgsConstructor;
import java.util.UUID;
/** Existing payment/lesson tests begin with an approved request. Boundary tests exercise approval explicitly. */
@RequiredArgsConstructor
public class ApprovedFixtures {
    private final RequestService service;
    private final ConversationRequestRepository requests;
    private final UserRepository users;
    public void booking(UUID id) {
        var r=requests.findByBookingId(id).orElseThrow();
        service.action(users.findById(r.getTutorId()).orElseThrow().getEmail(),r.getId(),"accept",null);
    }
    public void conversation(UUID student,UUID tutor) {
        var r=service.create(users.findById(student).orElseThrow().getEmail(),tutor,"English","Learning together",null);
        service.action(users.findById(tutor).orElseThrow().getEmail(),r.getId(),"accept",null);
    }
}

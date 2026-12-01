package com.skillbook.chat;
import org.springframework.data.jpa.repository.*;
import java.util.*;
import java.time.Instant;
public interface ConversationRequestRepository extends JpaRepository<ConversationRequest,UUID> {
    List<ConversationRequest> findByStudentIdOrTutorIdOrderByCreatedAtDesc(UUID student,UUID tutor);
    boolean existsByPendingKey(String key);
    Optional<ConversationRequest> findByBookingId(UUID booking);
    List<ConversationRequest> findByStateAndExpiresAtBefore(ConversationRequest.State state,Instant now);
    @Query(value="select * from conversation_requests where id=:id for update",nativeQuery=true)
    Optional<ConversationRequest> lock(UUID id);
}

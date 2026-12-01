package com.skillbook.chat;
import org.springframework.data.jpa.repository.*;
import java.util.*;
public interface ConversationRepository extends JpaRepository<Conversation,UUID> {
    boolean existsByStudentIdAndTutorId(UUID student,UUID tutor);
    List<Conversation> findByStudentIdOrTutorId(UUID student,UUID tutor);
}

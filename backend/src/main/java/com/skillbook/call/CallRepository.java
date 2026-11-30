package com.skillbook.call;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.domain.Pageable;
import java.util.*;
public interface CallRepository extends JpaRepository<CallSession,UUID> {
    @Query(value="select * from call_sessions where id=:id for update",nativeQuery=true)
    Optional<CallSession> lock(UUID id);
    @Query("select c from CallSession c where c.state in :states and (c.callerId=:user or c.calleeId=:user)")
    List<CallSession> active(UUID user,Collection<CallState> states);
    List<CallSession> findByStateIn(Collection<CallState> states);
    long countByCallerIdAndInitiatedAtAfter(UUID caller,java.time.Instant since);
    @Query("select c from CallSession c where c.callerId=:user or c.calleeId=:user order by c.createdAt desc")
    List<CallSession> history(UUID user,Pageable page);
}

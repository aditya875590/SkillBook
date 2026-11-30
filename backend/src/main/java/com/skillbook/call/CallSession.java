package com.skillbook.call;
import com.skillbook.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.UUID;

@Entity @Table(name="call_sessions") @Getter @Setter @NoArgsConstructor
public class CallSession extends BaseEntity {
    @Column(nullable=false) private UUID callerId;
    @Column(nullable=false) private UUID calleeId;
    @Column(nullable=false) private boolean video;
    @Enumerated(EnumType.STRING) @Column(nullable=false,length=20) private CallState state=CallState.INITIATED;
    private Instant connectedAt;
    private Instant endedAt;
    @Column(nullable=false) private Instant initiatedAt=Instant.now();
    @Column(nullable=false) private Instant callerSeen;
    @Column(nullable=false) private Instant calleeSeen;
    public CallSession(UUID caller,UUID callee,boolean video) {
        this.callerId=caller; this.calleeId=callee; this.video=video;
        callerSeen=Instant.now(); calleeSeen=callerSeen;
    }
    public boolean participant(UUID user) { return callerId.equals(user) || calleeId.equals(user); }
    public UUID peer(UUID user) { return callerId.equals(user) ? calleeId : callerId; }
}

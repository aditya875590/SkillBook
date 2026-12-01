package com.skillbook.chat;

import com.skillbook.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.UUID;

@Entity @Table(name="conversation_requests") @Getter @Setter @NoArgsConstructor
public class ConversationRequest extends BaseEntity {
    public enum State { PENDING, ACCEPTED, DECLINED, CANCELLED, EXPIRED }
    public enum Kind { CONVERSATION, CONSULTATION, LESSON }
    @Column(nullable=false) private UUID studentId;
    @Column(nullable=false) private UUID tutorId;
    @Enumerated(EnumType.STRING) @Column(nullable=false) private State state=State.PENDING;
    @Enumerated(EnumType.STRING) @Column(nullable=false) private Kind kind;
    @Column(nullable=false,length=120) private String subject;
    @Column(nullable=false,length=1000) private String reason;
    @Column(length=1000) private String introduction;
    @Column(unique=true) private UUID bookingId;
    @Column(unique=true,length=100) private String pendingKey;
    @Column(nullable=false) private Instant expiresAt;
    private boolean video;
    private boolean seen;
}

package com.skillbook.chat;
import com.skillbook.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;
import java.util.UUID;
@Entity @Table(name="abuse_reports") @Getter @NoArgsConstructor
public class AbuseReport extends BaseEntity {
    @Column(nullable=false) private UUID reporterId;
    @Column(nullable=false) private UUID reportedId;
    @Column(nullable=false,length=2000) private String reason;
    public AbuseReport(UUID reporter,UUID reported,String reason) { reporterId=reporter; reportedId=reported; this.reason=reason; }
}

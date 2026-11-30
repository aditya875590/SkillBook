package com.skillbook.payment;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity @Table(name="webhook_receipts") @Getter @NoArgsConstructor
public class WebhookReceipt {
    @Id @Column(length=255) private String id;
    @Column(nullable=false) private String eventType;
    @Column(nullable=false) private Instant receivedAt;
    public WebhookReceipt(String id, String type) {
        this.id=id; this.eventType=type; this.receivedAt=Instant.now();
    }
}

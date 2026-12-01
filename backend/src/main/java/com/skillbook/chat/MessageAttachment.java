package com.skillbook.chat;
import com.skillbook.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;
import java.util.UUID;
@Entity @Table(name="message_attachments") @Getter @Setter @NoArgsConstructor
class MessageAttachment extends BaseEntity {
    @Column(nullable=false) private UUID senderId;
    @Column(nullable=false) private UUID recipientId;
    @Column(nullable=false) private byte[] content;
}

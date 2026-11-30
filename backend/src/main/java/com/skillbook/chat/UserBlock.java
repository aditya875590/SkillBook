package com.skillbook.chat;
import com.skillbook.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;
import java.util.UUID;
@Entity @Table(name="user_blocks", uniqueConstraints=@UniqueConstraint(columnNames={"ownerId","blockedId"}))
@Getter @NoArgsConstructor
public class UserBlock extends BaseEntity {
    @Column(nullable=false) private UUID ownerId;
    @Column(nullable=false) private UUID blockedId;
    public UserBlock(UUID owner, UUID blocked) { ownerId=owner; blockedId=blocked; }
}

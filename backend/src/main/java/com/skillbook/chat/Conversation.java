package com.skillbook.chat;

import com.skillbook.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;
import java.util.UUID;

@Entity @Table(name="conversations",uniqueConstraints=@UniqueConstraint(columnNames={"student_id","tutor_id"}))
@Getter @Setter @NoArgsConstructor
public class Conversation extends BaseEntity {
    @Column(nullable=false) private UUID studentId;
    @Column(nullable=false) private UUID tutorId;
    public Conversation(UUID student,UUID tutor) { studentId=student;tutorId=tutor; }
}

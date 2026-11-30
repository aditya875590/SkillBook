package com.skillbook.tutor;
import com.skillbook.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;
import java.util.UUID;
@Entity @Table(name="favourites",uniqueConstraints=@UniqueConstraint(columnNames={"studentId","tutorId"}))
@Getter @NoArgsConstructor
public class Favourite extends BaseEntity {
    @Column(nullable=false) private UUID studentId;
    @Column(nullable=false) private UUID tutorId;
    public Favourite(UUID student,UUID tutor) {studentId=student;tutorId=tutor;}
}

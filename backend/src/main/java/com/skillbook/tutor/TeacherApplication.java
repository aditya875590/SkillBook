package com.skillbook.tutor;

import com.skillbook.common.BaseEntity;
import com.skillbook.user.User;
import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity @Table(name = "teacher_applications")
@Getter @Setter @NoArgsConstructor
public class TeacherApplication extends BaseEntity {
    public enum Status { PENDING, APPROVED, REJECTED }
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;
    @Column(nullable = false, length = 2000)
    private String bio;
    @Column(nullable = false, length = 500)
    private String subjects;
    @Column(nullable = false)
    private int experienceYears;
    @Column(nullable = false, precision = 8, scale = 2)
    private BigDecimal hourlyRate;
    @Column(nullable = false, length = 2000)
    private String qualifications;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20)
    private Status status = Status.PENDING;
    @Column(length = 1000)
    private String reviewNote;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reviewed_by")
    private User reviewedBy;
    private LocalDateTime reviewedAt;
}

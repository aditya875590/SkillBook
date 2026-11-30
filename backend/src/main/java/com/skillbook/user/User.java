package com.skillbook.user;

import com.skillbook.common.BaseEntity;
import com.skillbook.common.Role;
import com.skillbook.tutor.TutorProfile;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
public class User extends BaseEntity {
    @Column(nullable = false)
    private boolean active = true;
    private byte[] photo;
    @Column(length = 2048)
    private String introVideo;
    @Column(unique = true)
    private String googleSubject;
    @Column(length = 2048)
    private String googlePicture;

    @NotBlank
    @Email
    @Column(nullable = false, unique = true, length = 255)
    private String email;

    @NotBlank
    @Column(name = "password_hash", nullable = false, length = 255)
    private String passwordHash;

    @NotBlank
    @Size(max = 100)
    @Column(nullable = false, length = 100)
    private String name;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Role role;

    @OneToOne(mappedBy = "user", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    private TutorProfile tutorProfile;

    @OneToOne(mappedBy = "user", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    private StudentProfile studentProfile;

    public void addTutorProfile(TutorProfile profile) {
        this.tutorProfile = profile;
        if (profile != null) {
            profile.setUser(this);
        }
    }

    public void addStudentProfile(StudentProfile profile) {
        this.studentProfile = profile;
        if (profile != null) {
            profile.setUser(this);
        }
    }
}

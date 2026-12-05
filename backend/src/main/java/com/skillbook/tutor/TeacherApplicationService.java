package com.skillbook.tutor;

import com.skillbook.common.Role;
import com.skillbook.exception.ResourceNotFoundException;
import com.skillbook.skill.*;
import com.skillbook.user.*;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;

@Service @RequiredArgsConstructor
public class TeacherApplicationService {
    private final TeacherApplicationRepository applications;
    private final UserRepository users;
    private final TutorProfileRepository profiles;
    private final SkillService skills;
    private final SkillOfferedRepository offered;

    public record Submission(@NotBlank @Size(max=2000) String bio,
            @NotBlank @Size(max=500) String subjects,
            @NotNull @Min(0) @Max(80) Integer experienceYears,
            @NotNull @DecimalMin("1.00") @Digits(integer=6, fraction=2) BigDecimal hourlyRate,
            @NotBlank @Size(max=2000) String qualifications) {}
    public record Decision(@NotNull Boolean approve, @Size(max=1000) String note) {}
    public record View(UUID id, UUID userId, String name, String email, String bio, String subjects,
            int experienceYears, BigDecimal hourlyRate, String qualifications,
            TeacherApplication.Status status, String reviewNote, LocalDateTime reviewedAt) {}

    private View view(TeacherApplication a) {
        return new View(a.getId(), a.getUser().getId(), a.getUser().getName(), a.getUser().getEmail(),
                a.getBio(), a.getSubjects(), a.getExperienceYears(), a.getHourlyRate(),
                a.getQualifications(), a.getStatus(), a.getReviewNote(), a.getReviewedAt());
    }
    private User user(String email) {
        return users.findByEmail(email).orElseThrow(() -> new ResourceNotFoundException("Account not found"));
    }
    @Transactional(readOnly=true)
    public View mine(String email) {
        return applications.findByUserId(user(email).getId()).map(this::view).orElse(null);
    }
    @Transactional
    public View submit(String email, Submission request) {
        // Account lock serializes submissions and admin decisions, including first application.
        var user = users.lockById(user(email).getId()).orElseThrow();
        if (!user.isActive() || user.getRole() != Role.USER)
            throw new IllegalStateException("Only active users can apply to become a teacher");
        var application = applications.findByUserId(user.getId()).orElseGet(TeacherApplication::new);
        if (application.getId() != null && application.getStatus() != TeacherApplication.Status.REJECTED)
            throw new IllegalStateException("Your application is already pending or approved");
        var subjects = Arrays.stream(request.subjects().split(",")).map(String::trim)
                .filter(s -> !s.isEmpty()).distinct().toList();
        if (subjects.isEmpty() || subjects.size() > 10 || subjects.stream().anyMatch(s -> s.length() > 100))
            throw new IllegalArgumentException("Enter 1–10 subjects, each at most 100 characters");
        application.setUser(user);
        application.setBio(request.bio().trim());
        application.setSubjects(String.join(", ", subjects));
        application.setExperienceYears(request.experienceYears());
        application.setHourlyRate(request.hourlyRate());
        application.setQualifications(request.qualifications().trim());
        application.setStatus(TeacherApplication.Status.PENDING);
        application.setReviewNote(null);
        application.setReviewedBy(null);
        application.setReviewedAt(null);
        return view(applications.save(application));
    }
    @Transactional(readOnly=true)
    public Page<View> list(TeacherApplication.Status status, int page) {
        return applications.findByStatus(status, PageRequest.of(Math.max(0, page), 20,
                Sort.by("createdAt").ascending())).map(this::view);
    }
    @Transactional
    public View review(String email, UUID id, Decision decision) {
        var admin = user(email);
        if (!admin.isActive() || admin.getRole() != Role.ADMIN)
            throw new org.springframework.security.access.AccessDeniedException("Administrator access is required");
        // Lock before loading the application to avoid stale state after another review.
        UUID applicant = applications.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found")).getUser().getId();
        var user = users.lockById(applicant).orElseThrow();
        // Refresh the entity loaded above after acquiring the account lock.
        var application = applications.findById(id).orElseThrow();
        entityManager.refresh(application);
        if (application.getStatus() != TeacherApplication.Status.PENDING)
            throw new IllegalStateException("This application has already been reviewed");
        if (!user.isActive() || user.getRole() != Role.USER)
            throw new IllegalStateException("Applicant must be an active user");
        if (Boolean.TRUE.equals(decision.approve())) {
            var profile = profiles.findByUser_Id(user.getId()).orElseGet(TutorProfile::new);
            profile.setUser(user);
            profile.setBio(application.getBio());
            profile.setExperienceYears(application.getExperienceYears());
            profile.setHourlyRate(application.getHourlyRate());
            profiles.save(profile);
            for (String subject : application.getSubjects().split(", ")) {
                var skill = skills.getOrCreate(subject, null).skill();
                offered.save(new SkillOffered(user, skill));
            }
            user.setRole(Role.TUTOR);
            application.setStatus(TeacherApplication.Status.APPROVED);
        } else {
            application.setStatus(TeacherApplication.Status.REJECTED);
        }
        application.setReviewNote(decision.note() == null ? null : decision.note().trim());
        application.setReviewedBy(admin);
        application.setReviewedAt(LocalDateTime.now(java.time.ZoneOffset.UTC));
        return view(application);
    }
    private final jakarta.persistence.EntityManager entityManager;
}

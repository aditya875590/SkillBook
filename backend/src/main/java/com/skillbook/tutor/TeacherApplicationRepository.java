package com.skillbook.tutor;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.*;
import java.util.*;

public interface TeacherApplicationRepository extends JpaRepository<TeacherApplication, UUID> {
    Optional<TeacherApplication> findByUserId(UUID userId);
    Page<TeacherApplication> findByStatus(TeacherApplication.Status status, Pageable pageable);
}

package com.skillbook.tutor;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;
public interface FavouriteRepository extends JpaRepository<Favourite,UUID> {
    List<Favourite> findByStudentIdOrderByCreatedAtDesc(UUID student);
    boolean existsByStudentIdAndTutorId(UUID student,UUID tutor);
    void deleteByStudentIdAndTutorId(UUID student,UUID tutor);
}

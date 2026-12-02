package com.skillbook.user;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {
    @org.springframework.data.jpa.repository.Query(value = "select * from users where id = :id for update", nativeQuery = true)
    Optional<User> lockById(UUID id);

    org.springframework.data.domain.Page<User> findByRoleNot(com.skillbook.common.Role role, org.springframework.data.domain.Pageable pageable);

    Optional<User> findByEmail(String email);
    @org.springframework.data.jpa.repository.Query(value = "select * from users where email = :email for update", nativeQuery = true)
    Optional<User> findByEmailForUpdate(String email);
    Optional<User> findByGoogleSubject(String subject);

    boolean existsByEmail(String email);
}

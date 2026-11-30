package com.skillbook.chat;
import org.springframework.data.jpa.repository.*;
import java.util.*;
public interface UserBlockRepository extends JpaRepository<UserBlock,UUID> {
    boolean existsByOwnerIdAndBlockedId(UUID owner,UUID blocked);
    void deleteByOwnerIdAndBlockedId(UUID owner,UUID blocked);
}

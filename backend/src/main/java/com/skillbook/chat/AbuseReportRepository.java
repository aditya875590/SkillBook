package com.skillbook.chat;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
public interface AbuseReportRepository extends JpaRepository<AbuseReport,UUID> {}

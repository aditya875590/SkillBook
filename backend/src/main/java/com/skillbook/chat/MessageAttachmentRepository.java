package com.skillbook.chat;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
interface MessageAttachmentRepository extends JpaRepository<MessageAttachment,UUID> {}

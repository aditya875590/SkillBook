package com.skillbook.chat;

import com.skillbook.common.*;
import com.skillbook.realtime.*;
import com.skillbook.exception.ResourceNotFoundException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.*;

@RestController @RequestMapping("/inbox") @RequiredArgsConstructor
@PreAuthorize("hasAnyRole('STUDENT','TUTOR')")
public class DirectController {
    private final DirectRepository messages;
    private final InteractionPolicy policy;
    private final ApplicationEventPublisher events;
    private final Presence presence;
    private final UserBlockRepository blocks;
    private final AbuseReportRepository reports;
    private final ConversationRepository conversations;
    private final com.skillbook.user.UserRepository users;

    record Contact(UUID id, String name, String preview, LocalDateTime lastMessageAt, long unread, boolean online) {}
    @GetMapping @Transactional(readOnly=true)
    public ApiResponse<List<Contact>> contacts(Principal p) {
        var me=policy.user(p.getName()).getId();
        return ApiResponse.ok(conversations.findByStudentIdOrTutorId(me,me).stream().map(conversation -> {
            var c=users.findById(conversation.getStudentId().equals(me)?conversation.getTutorId():conversation.getStudentId()).orElseThrow();
            var rows=messages.thread(me,c.getId(),PageRequest.of(0,1));
            var latest=rows.isEmpty()?null:rows.getFirst();
            return new Contact(c.getId(),c.getName(),latest==null?"Request accepted · Say hello":latest.getBody(),latest==null?conversation.getCreatedAt():latest.getCreatedAt(),
                    messages.countByRecipientIdAndSenderIdAndReadAtIsNull(me,c.getId()),presence.online(c.getId()));
        }).toList());
    }
    @GetMapping("/{peer}") @Transactional
    public ApiResponse<List<DirectMessage>> thread(Principal p,@PathVariable UUID peer,@RequestParam(required=false) UUID before) {
        var me=policy.user(p.getName()).getId();
        policy.history(me,peer);
        List<DirectMessage> rows;
        if (before==null) rows=messages.thread(me,peer,PageRequest.of(0,50));
        else {
            var cursor=messages.findById(before).filter(m -> belongs(m,me,peer))
                    .orElseThrow(() -> new ResourceNotFoundException("Message not found"));
            rows=messages.older(me,peer,cursor.getCreatedAt(),cursor.getId(),PageRequest.of(0,50));
        }
        boolean changed=false;
        for(var m:rows) if(m.getRecipientId().equals(me) && m.getDeliveredAt()==null) {
            m.setDeliveredAt(LocalDateTime.now(ZoneOffset.UTC)); changed=true;
        }
        if(changed) events.publishEvent(new UserEvent(peer,"receipt",Map.of("peer",me)));
        return ApiResponse.ok(rows.reversed());
    }
    private boolean belongs(DirectMessage m,UUID me,UUID peer) {
        return (m.getSenderId().equals(me) && m.getRecipientId().equals(peer))
                || (m.getSenderId().equals(peer) && m.getRecipientId().equals(me));
    }
    @PostMapping("/{peer}") @Transactional
    public ApiResponse<DirectMessage> send(Principal p,@PathVariable UUID peer,@RequestBody @Valid ChatController.Draft draft) {
        var me=policy.user(p.getName()).getId(); policy.allow(me,peer);
        var message=messages.save(new DirectMessage(me,peer,draft.body().strip()));
        events.publishEvent(new UserEvent(peer,"message",Map.of("peer",me)));
        events.publishEvent(new UserEvent(me,"message",Map.of("peer",peer)));
        return ApiResponse.ok(message);
    }
    record Receipt(@NotNull @Size(max=50) List<UUID> ids) {}
    @PostMapping("/{peer}/read") @Transactional
    public ApiResponse<Void> read(Principal p,@PathVariable UUID peer,@Valid @RequestBody Receipt receipt) {
        var me=policy.user(p.getName()).getId();
        policy.history(me,peer);
        boolean changed=false;
        for(var m:messages.findAllById(receipt.ids())) {
            if(m.getSenderId().equals(peer) && m.getRecipientId().equals(me) && m.getReadAt()==null) {
                m.setReadAt(LocalDateTime.now(ZoneOffset.UTC));
                if(m.getDeliveredAt()==null) m.setDeliveredAt(m.getReadAt());
                changed=true;
            }
        }
        if(changed) {
            events.publishEvent(new UserEvent(peer,"receipt",Map.of("peer",me)));
            events.publishEvent(new UserEvent(me,"inbox",Map.of()));
        }
        return ApiResponse.ok(null);
    }
    @GetMapping("/{peer}/presence")
    public ApiResponse<Boolean> online(Principal p,@PathVariable UUID peer) {
        policy.allow(policy.user(p.getName()).getId(),peer);
        return ApiResponse.ok(presence.online(peer));
    }
    @PutMapping("/{peer}/block") @Transactional
    public ApiResponse<Void> block(Principal p,@PathVariable UUID peer) {
        var me=policy.user(p.getName()).getId();
        if(me.equals(peer)) throw new IllegalArgumentException("Cannot block yourself");
        if(!blocks.existsByOwnerIdAndBlockedId(me,peer)) blocks.save(new UserBlock(me,peer));
        return ApiResponse.ok(null);
    }
    @DeleteMapping("/{peer}/block") @Transactional
    public ApiResponse<Void> unblock(Principal p,@PathVariable UUID peer) {
        blocks.deleteByOwnerIdAndBlockedId(policy.user(p.getName()).getId(),peer);
        return ApiResponse.ok(null);
    }
    record Report(@NotBlank @Size(max=2000) String reason) {}
    @PostMapping("/{peer}/report")
    public ApiResponse<Void> report(Principal p,@PathVariable UUID peer,@Valid @RequestBody Report report) {
        reports.save(new AbuseReport(policy.user(p.getName()).getId(),peer,report.reason().strip()));
        return ApiResponse.ok(null);
    }
}

package com.skillbook.chat;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.scheduling.annotation.Scheduled;
@Component @RequiredArgsConstructor
class RequestScheduler {
    private final RequestService service;
    @Scheduled(fixedDelay=60000) void expire() {service.expire();}
}

package com.skillbook.call;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
@Component @RequiredArgsConstructor
@ConditionalOnProperty(name="app.scheduler.enabled",havingValue="true",matchIfMissing=true)
public class CallScheduler {
    private final CallService calls;
    @Scheduled(fixedDelay=10000) public void expire() { calls.expire(); }
}

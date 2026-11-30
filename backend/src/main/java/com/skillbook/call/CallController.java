package com.skillbook.call;

import com.skillbook.common.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.beans.factory.annotation.Value;
import java.security.Principal;
import java.time.Instant;
import java.util.*;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;

@RestController @RequestMapping("/calls") @RequiredArgsConstructor
@PreAuthorize("hasAnyRole('STUDENT','TUTOR')")
public class CallController {
    private final CallService service;
    @Value("${TURN_URLS:}") String turnUrls;
    @Value("${TURN_SHARED_SECRET:}") String turnSecret;
    @Value("${STUN_URL:stun:stun.l.google.com:19302}") String stun;
    record Start(@NotNull UUID peer,boolean video) {}
    record Action(@NotBlank String action) {}
    @PostMapping
    public ApiResponse<CallSession> start(Principal p,@Valid @RequestBody Start start) {
        return ApiResponse.ok(service.start(p.getName(),start.peer(),start.video()));
    }
    @PostMapping("/{id}")
    public ApiResponse<CallSession> action(Principal p,@PathVariable UUID id,@Valid @RequestBody Action action) {
        return ApiResponse.ok(service.action(p.getName(),id,action.action()));
    }
    @GetMapping
    public ApiResponse<List<CallSession>> history(Principal p,@RequestParam(defaultValue="0") int page) {
        return ApiResponse.ok(service.history(p.getName(),page));
    }
    @GetMapping("/{id}")
    public ApiResponse<CallService.Details> details(Principal p,@PathVariable UUID id) {
        return ApiResponse.ok(service.details(p.getName(),id));
    }
    @GetMapping("/ice")
    public ApiResponse<List<Map<String,Object>>> ice() throws Exception {
        var servers=new ArrayList<Map<String,Object>>();
        if(!stun.isBlank()) servers.add(Map.of("urls",List.of(stun)));
        if(!turnUrls.isBlank() && !turnSecret.isBlank()) {
            String username=(Instant.now().getEpochSecond()+3600)+":"+UUID.randomUUID();
            var mac=Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(turnSecret.getBytes(StandardCharsets.UTF_8),"HmacSHA1"));
            servers.add(Map.of("urls",turnUrls.split(","),"username",username,
                    "credential",Base64.getEncoder().encodeToString(mac.doFinal(username.getBytes(StandardCharsets.UTF_8)))));
        }
        return ApiResponse.ok(servers);
    }
}

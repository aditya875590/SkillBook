package com.skillbook.chat;
import com.skillbook.common.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.access.prepost.PreAuthorize;
import java.security.Principal;
import java.util.*;

@RestController @RequestMapping("/requests") @RequiredArgsConstructor
@PreAuthorize("hasAnyRole('STUDENT','TUTOR')")
public class RequestController {
    private final RequestService service;
    record Draft(@NotNull UUID tutorId,@NotBlank @Size(max=120) String subject,
                 @NotBlank @Size(max=1000) String reason,@Size(max=1000) String introduction) {}
    record Action(@NotBlank String action,UUID slotId) {}
    @GetMapping public ApiResponse<List<RequestService.View>> list(Principal p) {return ApiResponse.ok(service.list(p.getName()));}
    @PostMapping public ApiResponse<ConversationRequest> create(Principal p,@Valid @RequestBody Draft d) {
        return ApiResponse.ok(service.create(p.getName(),d.tutorId(),d.subject(),d.reason(),d.introduction()));
    }
    @PostMapping("/{id}/actions") public ApiResponse<RequestService.View> action(Principal p,@PathVariable UUID id,@Valid @RequestBody Action a) {
        return ApiResponse.ok(service.action(p.getName(),id,a.action(),a.slotId()));
    }
}

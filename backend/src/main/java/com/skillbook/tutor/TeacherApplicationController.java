package com.skillbook.tutor;

import com.skillbook.common.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.util.UUID;

@RestController @RequiredArgsConstructor
public class TeacherApplicationController {
    private final TeacherApplicationService service;
    @GetMapping("/teacher-applications/me")
    @PreAuthorize("hasAnyRole('USER','TUTOR')")
    public ApiResponse<TeacherApplicationService.View> mine(Principal principal) {
        return ApiResponse.ok(service.mine(principal.getName()));
    }
    @PostMapping("/teacher-applications")
    @PreAuthorize("hasRole('USER')")
    public ApiResponse<TeacherApplicationService.View> submit(Principal principal,
            @Valid @RequestBody TeacherApplicationService.Submission request) {
        return ApiResponse.ok(service.submit(principal.getName(), request));
    }
    @GetMapping("/admin/teacher-applications")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<org.springframework.data.domain.Page<TeacherApplicationService.View>> list(
            @RequestParam(defaultValue="PENDING") TeacherApplication.Status status,
            @RequestParam(defaultValue="0") int page) {
        return ApiResponse.ok(service.list(status, page));
    }
    @PostMapping("/admin/teacher-applications/{id}/review")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<TeacherApplicationService.View> review(Principal principal, @PathVariable UUID id,
            @Valid @RequestBody TeacherApplicationService.Decision decision) {
        return ApiResponse.ok(service.review(principal.getName(), id, decision));
    }
}

package com.skillbook.chat;
import com.skillbook.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.data.domain.*;
import org.springframework.web.bind.annotation.*;
@RestController @RequiredArgsConstructor
public class ReportController {
    private final AbuseReportRepository reports;
    @GetMapping("/admin/reports") @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Page<AbuseReport>> reports(@RequestParam(defaultValue="0") int page) {
        return ApiResponse.ok(reports.findAll(PageRequest.of(Math.max(0,page),30,Sort.by("createdAt").descending())));
    }
}

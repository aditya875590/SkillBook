package com.skillbook.user;

import com.skillbook.auth.dto.UserResponse;
import com.skillbook.common.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;

@RestController
@RequestMapping("/account")
@RequiredArgsConstructor
public class AccountController {
    private final UserRepository users;
    public record Details(@NotBlank @Size(max = 100) String name) {}

    @PutMapping
    @Transactional
    public ApiResponse<UserResponse> update(Principal principal, @Valid @RequestBody Details details) {
        var user = users.findByEmail(principal.getName()).orElseThrow();
        user.setName(details.name().strip());
        return ApiResponse.ok(new UserResponse(user.getId(), user.getEmail(), user.getName(), user.getRole()));
    }
}

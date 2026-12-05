package com.skillbook.auth;

import com.skillbook.auth.dto.AuthResponse;
import com.skillbook.common.*;
import com.skillbook.user.*;
import jakarta.validation.constraints.*;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.util.*;

@RestController
class GoogleAccountController {
    private final String clientId;
    private final JwtDecoder decoder;
    private final UserRepository users;
    private final AuthService auth;
    private final PasswordEncoder passwords;
    private final BrowserSession sessions;
    GoogleAccountController(@Value("${GOOGLE_CLIENT_ID:}") String clientId,UserRepository users,AuthService auth,PasswordEncoder passwords,JwtDecoder decoder,BrowserSession sessions) {
        this.clientId=clientId; this.users=users; this.auth=auth; this.passwords=passwords;
        this.decoder=decoder;
        this.sessions=sessions;
    }
    record Credential(@NotBlank @Size(max=10000) String credential, Role role) {}
    @GetMapping("/auth/google")
    public ApiResponse<String> configuration() { return ApiResponse.ok(clientId); }
    @GetMapping("/auth/google/challenge")
    public ApiResponse<String> challenge(jakarta.servlet.http.HttpServletRequest request, jakarta.servlet.http.HttpServletResponse response) {
        String nonce = UUID.randomUUID().toString();
        response.addHeader("Set-Cookie", org.springframework.http.ResponseCookie.from("skillbook_google_nonce", nonce)
                .httpOnly(true).secure(request.isSecure() || sessions.secure).sameSite("Strict")
                .path(request.getContextPath().isEmpty() ? "/" : request.getContextPath()).maxAge(300).build().toString());
        response.setHeader("Cache-Control", "no-store");
        return ApiResponse.ok(nonce);
    }
    private void verifyNonce(Jwt token, jakarta.servlet.http.HttpServletRequest request) {
        String nonce = null;
        if (request != null && request.getCookies() != null)
            for (var cookie : request.getCookies()) if ("skillbook_google_nonce".equals(cookie.getName())) nonce = cookie.getValue();
        if (nonce == null || !nonce.equals(token.getClaimAsString("nonce")))
            throw new BadCredentialsException("Google sign-in expired. Reload the page and try again.");
    }
    private Jwt verify(String credential) {
        if (clientId.isBlank()) throw new IllegalStateException("Google sign-in is not configured");
        try {
            var token=decoder.decode(credential);
            String issuer=token.getClaimAsString("iss");
            if (!("https://accounts.google.com".equals(issuer) || "accounts.google.com".equals(issuer))
                    || token.getAudience()==null || !token.getAudience().contains(clientId) || token.getExpiresAt()==null
                    || ((token.getAudience().size()>1 || token.getClaimAsString("azp")!=null) && !clientId.equals(token.getClaimAsString("azp")))
                    || token.getSubject()==null || token.getClaimAsString("email")==null
                    || !Boolean.TRUE.equals(token.getClaimAsBoolean("email_verified")))
                throw new BadCredentialsException("Google credential rejected");
            return token;
        } catch (JwtException ex) { throw new BadCredentialsException("Google credential rejected"); }
    }
    @PostMapping("/auth/google") @Transactional
    public ApiResponse<AuthResponse> signIn(@Valid @RequestBody Credential request,jakarta.servlet.http.HttpServletRequest http,jakarta.servlet.http.HttpServletResponse output) {
        var token=verify(request.credential());
        verifyNonce(token, http);
        if (request.role()!=null && request.role()!=Role.USER)
            throw new IllegalArgumentException("New accounts start as users. Apply to become a teacher after signing in.");
        var email=token.getClaimAsString("email").strip().toLowerCase(Locale.ROOT);
        var user=users.findByGoogleSubject(token.getSubject()).orElseGet(() -> {
            // Only the server-verified token supplies the email used to link accounts.
            // Keep existing identity, role, password and related learning records.
            var existing=users.findByEmailForUpdate(email);
            if(existing.isPresent()) {
                var account=existing.get();
                if(!account.isActive()) throw new BadCredentialsException("Account is deactivated");
                if(account.getRole()==Role.ADMIN)
                    throw new BadCredentialsException("Sign in to your administrator account to connect Google");
                if(account.getGoogleSubject()!=null && !account.getGoogleSubject().equals(token.getSubject()))
                    throw new BadCredentialsException("A different Google account is already connected");
                account.setGoogleSubject(token.getSubject());
                return account;
            }
            var u=new User(); u.setEmail(email); u.setGoogleSubject(token.getSubject());
            var name=Optional.ofNullable(token.getClaimAsString("name")).filter(s->!s.isBlank()).orElse(email);
            u.setName(name.substring(0,Math.min(100,name.length())));
            u.setRole(Role.USER);
            u.setPasswordHash(passwords.encode(UUID.randomUUID().toString()));
            return users.save(u);
        });
        String picture = token.getClaimAsString("picture");
        if (picture != null && picture.length() <= 2048) {
            try {
                var uri = java.net.URI.create(picture);
                if ("https".equals(uri.getScheme()) && uri.getHost() != null
                        && uri.getHost().endsWith(".googleusercontent.com") && uri.getUserInfo() == null)
                    user.setGooglePicture(picture);
            } catch (IllegalArgumentException ignored) { }
        }
        return ApiResponse.ok(sessions.issue(auth.buildAuthResponse(user),http,output));
    }
    @PostMapping("/account/google") @Transactional
    public ApiResponse<Void> connect(Principal p,@Valid @RequestBody Credential request, jakarta.servlet.http.HttpServletRequest http) {
        var token=verify(request.credential());
        verifyNonce(token, http);
        if (!p.getName().equalsIgnoreCase(token.getClaimAsString("email"))) throw new IllegalArgumentException("Choose the Google account with your SkillBook email");
        var me = users.findByEmail(p.getName()).orElseThrow();
        users.findByGoogleSubject(token.getSubject()).ifPresent(existing -> {
            if (!existing.getId().equals(me.getId())) throw new IllegalStateException("Google account already connected");
        });
        if (me.getGoogleSubject() != null && !me.getGoogleSubject().equals(token.getSubject()))
            throw new IllegalStateException("A different Google account is already connected");
        me.setGoogleSubject(token.getSubject());
        return ApiResponse.ok(null);
    }
}

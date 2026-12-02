package com.skillbook.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.skillbook.common.Role;
import com.skillbook.user.*;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import java.time.Instant;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:google_passwordless;DB_CLOSE_DELAY=-1;MODE=PostgreSQL","GOOGLE_CLIENT_ID=google-test-client"})
@ActiveProfiles("test") @AutoConfigureMockMvc
class GooglePasswordlessIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @Autowired ObjectMapper json;
    @MockBean JwtDecoder decoder;

    void token(String email,String subject,boolean verified) {
        when(decoder.decode("signed")).thenReturn(Jwt.withTokenValue("signed").header("alg","RS256")
                .issuer("https://accounts.google.com").subject(subject).audience(List.of("google-test-client"))
                .expiresAt(Instant.now().plusSeconds(300)).claim("email",email).claim("email_verified",verified)
                .claim("name","Google Learner").claim("nonce","challenge").build());
    }
    ResultActions google(String role) throws Exception {
        return mvc.perform(post("/auth/google").header(BrowserSession.HEADER,"cookie").cookie(new Cookie("skillbook_google_nonce","challenge"))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("credential","signed","role",role))));
    }
    User passwordAccount() throws Exception {
        String email=UUID.randomUUID()+"@gmail.com";
        mvc.perform(post("/auth/register").contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(
                Map.of("email",email,"name","Existing Teacher","password","Example123!","role","TUTOR")))).andExpect(status().isCreated());
        return users.findByEmail(email).orElseThrow();
    }
    @Test void newGoogleUserSignsUpAndReturnsWithoutPasswordOrDuplicateAccount() throws Exception {
        String email=UUID.randomUUID()+"@gmail.com",subject=UUID.randomUUID().toString();
        token(email,subject,true);
        google("STUDENT").andExpect(status().isOk()).andExpect(jsonPath("$.data.user.role").value("STUDENT"));
        var first=users.findByGoogleSubject(subject).orElseThrow();
        var response=google("TUTOR").andExpect(status().isOk())
                .andExpect(jsonPath("$.data.user.id").value(first.getId().toString()))
                .andExpect(jsonPath("$.data.user.role").value("STUDENT")).andReturn().getResponse();
        assertThat(response.getHeaders("Set-Cookie")).anyMatch(cookie->cookie.contains("HttpOnly"));
        mvc.perform(get("/auth/me").cookie(response.getCookie("skillbook_session")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.id").value(first.getId().toString()));
        assertThat(users.findByEmail(email).orElseThrow().getId()).isEqualTo(first.getId());
    }
    @Test void verifiedGoogleEmailLinksExistingAccountWithoutPasswordAndPreservesIdentity() throws Exception {
        var account=passwordAccount();String subject=UUID.randomUUID().toString();
        token(account.getEmail().toUpperCase(Locale.ROOT),subject,true);
        for(int i=0;i<2;i++)google("STUDENT").andExpect(status().isOk())
                .andExpect(jsonPath("$.data.user.id").value(account.getId().toString()))
                .andExpect(jsonPath("$.data.user.role").value("TUTOR"))
                .andExpect(jsonPath("$.data.user.name").value("Existing Teacher"));
        var linked=users.findById(account.getId()).orElseThrow();
        assertThat(linked.getGoogleSubject()).isEqualTo(subject);
        assertThat(linked.getPasswordHash()).isEqualTo(account.getPasswordHash());
        mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(
                Map.of("email",account.getEmail(),"password","Example123!")))).andExpect(status().isOk());
    }
    @Test void unverifiedEmailCannotLinkPasswordAccount() throws Exception {
        var account=passwordAccount();token(account.getEmail(),UUID.randomUUID().toString(),false);
        google("STUDENT").andExpect(status().isUnauthorized());
        assertThat(users.findById(account.getId()).orElseThrow().getGoogleSubject()).isNull();
    }
    @Test void deactivatedAccountCannotBeLinkedOrReactivated() throws Exception {
        var account=passwordAccount();account.setActive(false);users.save(account);
        token(account.getEmail(),UUID.randomUUID().toString(),true);
        google("STUDENT").andExpect(status().isUnauthorized());
        var saved=users.findById(account.getId()).orElseThrow();
        assertThat(saved.isActive()).isFalse();assertThat(saved.getGoogleSubject()).isNull();
    }
    @Test void anotherGoogleSubjectCannotReplaceLinkedAccount() throws Exception {
        var account=passwordAccount();account.setGoogleSubject("original-"+UUID.randomUUID());users.save(account);
        token(account.getEmail(),UUID.randomUUID().toString(),true);
        google("STUDENT").andExpect(status().isUnauthorized());
        assertThat(users.findById(account.getId()).orElseThrow().getGoogleSubject()).isEqualTo(account.getGoogleSubject());
    }
    @Test void publicGoogleLoginDoesNotAutomaticallyLinkAdministrator() throws Exception {
        var account=passwordAccount();account.setRole(Role.ADMIN);users.save(account);
        token(account.getEmail(),UUID.randomUUID().toString(),true);
        google("STUDENT").andExpect(status().isUnauthorized());
        assertThat(users.findById(account.getId()).orElseThrow().getGoogleSubject()).isNull();
    }
}

package com.skillbook;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.skillbook.common.Role;
import com.skillbook.user.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import java.time.OffsetDateTime;
import java.util.UUID;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "app.booking.payments-enabled=false",
        "spring.datasource.url=jdbc:h2:mem:development_accounts;DB_CLOSE_DELAY=-1;MODE=PostgreSQL"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
@org.springframework.context.annotation.Import(com.skillbook.ApprovedFixtures.class)
class DevelopmentAccountsIntegrationTest {
    @Autowired com.skillbook.ApprovedFixtures approved;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired UserRepository users;
    @Autowired com.skillbook.booking.BookingRepository bookings;
    @Autowired com.skillbook.payment.PaymentRepository payments;

    private JsonNode register(String role) throws Exception {
        String email = UUID.randomUUID() + "@example.org";
        return json.readTree(mvc.perform(post("/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(java.util.Map.of("name", role, "email", email, "password", "Password123!", "role", role))))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).path("data");
    }
    private String auth(JsonNode account) { return "Bearer " + account.path("token").asText(); }
    private String id(JsonNode account) { return account.path("user").path("id").asText(); }
    private JsonNode slot(JsonNode tutor) throws Exception {
        mvc.perform(put("/tutors/profile").header("Authorization", auth(tutor)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"bio\":\"English lessons\",\"hourlyRate\":500,\"experienceYears\":2}")).andExpect(status().isOk());
        var start = OffsetDateTime.now().plusDays(3);
        return json.readTree(mvc.perform(post("/tutors/availability/slots").header("Authorization", auth(tutor))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(java.util.Map.of("startAt", start.toString(), "endAt", start.plusHours(1).toString()))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).path("data");
    }
    private JsonNode book(JsonNode student, JsonNode slot) throws Exception {
        var result=json.readTree(mvc.perform(post("/bookings").header("Authorization", auth(student)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"slotId\":\"" + slot.path("id").asText() + "\"}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.status").value("PENDING_APPROVAL"))
                .andExpect(jsonPath("$.data.paymentRequired").value(false))
                .andExpect(jsonPath("$.data.payment").isEmpty())
                .andReturn().getResponse().getContentAsString()).path("data");
        approved.booking(UUID.fromString(result.path("id").asText()));
        return result;
    }

    @Test void paymentFreeBookingCancellationAndRebooking() throws Exception {
        var student = register("STUDENT");
        var tutor = register("TUTOR");
        var slot = slot(tutor);
        mvc.perform(post("/bookings").contentType(MediaType.APPLICATION_JSON).content("{\"slotId\":\""+slot.path("id").asText()+"\"}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/bookings").header("Authorization",auth(tutor)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"slotId\":\""+slot.path("id").asText()+"\"}")).andExpect(status().isForbidden());
        var booking = book(student, slot);
        mvc.perform(post("/bookings").header("Authorization",auth(student)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"slotId\":\""+slot.path("id").asText()+"\"}")).andExpect(status().isConflict());
        mvc.perform(get("/bookings").header("Authorization",auth(tutor)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data[0].id").value(booking.path("id").asText()));
        for (String suffix : new String[]{"checkout", "razorpay/order"}) {
            mvc.perform(post("/bookings/"+booking.path("id").asText()+"/"+suffix).header("Authorization",auth(student)))
                    .andExpect(status().isConflict());
        }
        mvc.perform(post("/bookings/"+booking.path("id").asText()+"/cancel").header("Authorization",auth(student)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.cancellationFee").value(0))
                .andExpect(jsonPath("$.data.refundAmount").value(0));
        book(student, slot);
    }

    @Test void onlyAdminCanDeactivateAndHistorySurvives() throws Exception {
        var student = register("STUDENT");
        var tutor = register("TUTOR");
        var admin = register("STUDENT");
        var adminUser = users.findById(UUID.fromString(id(admin))).orElseThrow();
        adminUser.setRole(Role.ADMIN);users.save(adminUser);
        var slot = slot(tutor);
        book(student,slot);
        mvc.perform(post("/inbox/"+id(tutor)).header("Authorization",auth(student)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"body\":\"Hello teacher\"}")).andExpect(status().isOk());
        mvc.perform(get("/admin/accounts")).andExpect(status().isUnauthorized());
        for (var account : new JsonNode[]{student,tutor}) {
            mvc.perform(get("/admin/accounts").header("Authorization",auth(account))).andExpect(status().isForbidden());
            mvc.perform(post("/admin/accounts/"+id(tutor)+"/deactivate").header("Authorization",auth(account))
                    .contentType(MediaType.APPLICATION_JSON).content("{\"confirmed\":true}")).andExpect(status().isForbidden());
        }
        mvc.perform(get("/admin/accounts").header("Authorization",auth(admin))).andExpect(status().isOk());
        mvc.perform(post("/admin/accounts/"+id(admin)+"/deactivate").header("Authorization",auth(admin))
                .contentType(MediaType.APPLICATION_JSON).content("{\"confirmed\":true}")).andExpect(status().isBadRequest());
        mvc.perform(post("/admin/accounts/"+id(tutor)+"/deactivate").header("Authorization",auth(admin))
                .contentType(MediaType.APPLICATION_JSON).content("{\"confirmed\":false}")).andExpect(status().isBadRequest());
        mvc.perform(post("/admin/accounts/"+id(tutor)+"/deactivate").header("Authorization",auth(admin))
                .contentType(MediaType.APPLICATION_JSON).content("{\"confirmed\":true}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.active").value(false));
        mvc.perform(get("/bookings").header("Authorization",auth(tutor))).andExpect(status().isUnauthorized());
        mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\""+tutor.path("user").path("email").asText()+"\",\"password\":\"Password123!\"}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/bookings").header("Authorization",auth(student)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data[0].status").value("CANCELLED"));
        mvc.perform(get("/inbox/"+id(tutor)).header("Authorization",auth(student)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data[0].body").value("Hello teacher"));
        mvc.perform(post("/inbox/"+id(tutor)).header("Authorization",auth(student))
                .contentType(MediaType.APPLICATION_JSON).content("{\"body\":\"New message\"}")).andExpect(status().isConflict());
        mvc.perform(get("/tutors/"+id(tutor))).andExpect(status().isNotFound());
        mvc.perform(post("/bookings").header("Authorization",auth(student)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"slotId\":\""+slot.path("id").asText()+"\"}")).andExpect(status().isConflict());
        mvc.perform(post("/admin/accounts/"+id(student)+"/deactivate").header("Authorization",auth(admin))
                .contentType(MediaType.APPLICATION_JSON).content("{\"confirmed\":true}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.active").value(false));
        mvc.perform(get("/inbox").header("Authorization",auth(student))).andExpect(status().isUnauthorized());
    }

    @Test void paymentRecordsBlockDeactivationWithoutChangingTheBooking() throws Exception {
        var student=register("STUDENT");
        var tutor=register("TUTOR");
        var admin=register("STUDENT");
        var adminUser=users.findById(UUID.fromString(id(admin))).orElseThrow();
        adminUser.setRole(Role.ADMIN);users.save(adminUser);
        var booked=book(student,slot(tutor));
        var booking=bookings.findById(UUID.fromString(booked.path("id").asText())).orElseThrow();
        var payer=users.findById(UUID.fromString(id(student))).orElseThrow();
        payments.save(new com.skillbook.payment.Payment(booking,payer,booking.getAmount()));
        mvc.perform(post("/admin/accounts/"+id(student)+"/deactivate").header("Authorization",auth(admin))
                .contentType(MediaType.APPLICATION_JSON).content("{\"confirmed\":true}")).andExpect(status().isConflict());
        mvc.perform(get("/bookings").header("Authorization",auth(student)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data[0].status").value("CONFIRMED"));
        org.junit.jupiter.api.Assertions.assertTrue(users.findById(payer.getId()).orElseThrow().isActive());
    }

    @Test void accountUpdateIsOwnedAndCannotChangeRole() throws Exception {
        var student=register("STUDENT");
        mvc.perform(put("/account").contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"New name\"}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(put("/account").header("Authorization",auth(student)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"  New name  \",\"role\":\"ADMIN\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.name").value("New name"))
                .andExpect(jsonPath("$.data.role").value("STUDENT"));
        mvc.perform(get("/auth/me").header("Authorization",auth(student)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.name").value("New name"));
        mvc.perform(put("/account").header("Authorization",auth(student)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\" \"}")).andExpect(status().isBadRequest());
    }
}

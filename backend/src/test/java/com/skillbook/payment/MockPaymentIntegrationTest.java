package com.skillbook.payment;

import com.skillbook.auth.JwtService;
import com.skillbook.availability.*;
import com.skillbook.booking.*;
import com.skillbook.booking.dto.BookingCreateRequest;
import com.skillbook.common.Role;
import com.skillbook.tutor.*;
import com.skillbook.user.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.http.MediaType;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:mock_payments;DB_CLOSE_DELAY=-1;MODE=PostgreSQL",
        "LOCAL_MOCK_PAYMENTS=true","PAYMENT_MODE=sandbox","app.booking.payments-enabled=true"})
@ActiveProfiles({"local","test"}) @AutoConfigureMockMvc
@org.springframework.context.annotation.Import(com.skillbook.ApprovedFixtures.class)
class MockPaymentIntegrationTest {
    @Autowired com.skillbook.ApprovedFixtures approved;
    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @Autowired TutorProfileRepository tutors;
    @Autowired AvailabilitySlotRepository slots;
    @Autowired BookingService service;
    @Autowired BookingRepository bookings;
    @Autowired PaymentRepository payments;
    @Autowired TransactionTemplate tx;
    @Autowired JwtService jwt;
    @MockBean StripeGateway stripe;
    @MockBean RazorpayGateway razorpay;
    @Test void explicitLocalSimulatorPersistsFailurePendingSuccessRefundAndExpiry() throws Exception {
        String email=UUID.randomUUID()+"@example.org";
        var slotId=tx.execute(status->{
            var student=new User();student.setEmail(email);student.setName("Student");student.setPasswordHash("test");student.setRole(Role.STUDENT);users.save(student);
            var tutor=new User();tutor.setEmail(UUID.randomUUID()+"@example.org");tutor.setName("Tutor");tutor.setPasswordHash("test");tutor.setRole(Role.TUTOR);users.save(tutor);
            var profile=new TutorProfile();profile.setUser(tutor);profile.setHourlyRate(new BigDecimal("20"));tutors.save(profile);
            var slot=new AvailabilitySlot();slot.setTutor(tutor);slot.setStartAt(OffsetDateTime.now().plusDays(3));slot.setEndAt(slot.getStartAt().plusHours(1));
            slot.setStatus(AvailabilitySlotStatus.AVAILABLE);slot.setSource(AvailabilitySlotSource.ONE_OFF);
            return slots.saveAndFlush(slot).getId();
        });
        String token=jwt.generateToken(email,"STUDENT");
        UUID id=service.createBooking(email,new BookingCreateRequest(slotId,null)).id();
        approved.booking(id);
        for(String outcome:new String[]{"failed","pending","success"}) {
            mvc.perform(post("/bookings/"+id+"/mock-payment").header("Authorization","Bearer "+token)
                    .contentType(MediaType.APPLICATION_JSON).content("{\"outcome\":\""+outcome+"\"}"))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.data").value(org.hamcrest.Matchers.startsWith("LOCAL MOCK")));
        }
        assertThat(payments.findByBookingId(id).orElseThrow().getProvider()).isEqualTo("MOCK");
        assertThat(bookings.findById(id).orElseThrow().getStatus()).isEqualTo(BookingStatus.CONFIRMED);
        mvc.perform(post("/bookings/"+id+"/mock-payment").header("Authorization","Bearer "+token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"outcome\":\"success\"}")).andExpect(status().isConflict());
        service.cancelBooking(email,id);
        assertThat(payments.findByBookingId(id).orElseThrow().getStatus()).isEqualTo(PaymentStatus.REFUNDED);
        UUID next=service.createBooking(email,new BookingCreateRequest(slotId,null)).id();
        approved.booking(next);
        mvc.perform(post("/bookings/"+next+"/mock-payment").header("Authorization","Bearer "+token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"outcome\":\"expired\"}")).andExpect(status().isOk());
        assertThat(bookings.findById(next).orElseThrow().getStatus()).isEqualTo(BookingStatus.CANCELLED);
        verifyNoInteractions(stripe,razorpay);
    }
}

package com.skillbook;

import com.fasterxml.jackson.databind.*;
import com.skillbook.booking.*;
import com.skillbook.payment.*;
import com.skillbook.realtime.Presence;
import com.skillbook.auth.*;
import com.skillbook.user.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.*;
import java.time.*;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:advanced;DB_CLOSE_DELAY=-1;MODE=PostgreSQL","GOOGLE_CLIENT_ID=test-google-client"})
@AutoConfigureMockMvc @ActiveProfiles("test")
@org.springframework.context.annotation.Import(com.skillbook.ApprovedFixtures.class)
class AdvancedJourneyIntegrationTest {
    @Autowired com.skillbook.ApprovedFixtures approved;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired BookingRepository bookings;
    @Autowired BookingService bookingService;
    @Autowired PaymentRepository payments;
    @Autowired WebhookReceiptRepository receipts;
    @Autowired UserRepository users;
    @Autowired com.skillbook.call.CallService callService;
    @Autowired com.skillbook.call.CallRepository calls;
    @Autowired com.skillbook.chat.ConversationRequestRepository requests;
    @Autowired com.skillbook.chat.ConversationRepository conversations;
    @Autowired com.skillbook.chat.RequestService requestService;
    @MockBean Presence presence;
    @MockBean StripeGateway stripe;
    @MockBean JwtDecoder google;
    record Account(String id,String token,String email) {}
    Account account(String role) throws Exception {
        var email=UUID.randomUUID()+"@example.org";
        var data=body(mvc.perform(post("/auth/register").contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(
                Map.of("name","Test "+role,"email",email,"password","Example123!","role",role))))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
        return new Account(data.path("user").path("id").asText(),data.path("token").asText(),email);
    }
    JsonNode body(String content) throws Exception {return json.readTree(content).path("data");}
    JsonNode postAs(String path,Account account,Object payload,int status) throws Exception {
        return body(mvc.perform(post(path).header("Authorization","Bearer "+account.token())
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(payload)))
                .andExpect(status().is(status)).andReturn().getResponse().getContentAsString());
    }
    JsonNode request(Account student,Account tutor) throws Exception {
        return postAs("/requests",student,Map.of("tutorId",tutor.id(),"subject","English","reason","Build confidence","introduction","Hello!"),200);
    }
    @Test void approvalIsRequiredAndAcceptanceIsIdempotentAndTeacherOnly() throws Exception {
        var student=account("STUDENT");var tutor=account("TUTOR");var stranger=account("TUTOR");
        postAs("/inbox/"+tutor.id(),student,Map.of("body","unapproved"),403);
        mvc.perform(get("/inbox/"+tutor.id()).header("Authorization","Bearer "+student.token())).andExpect(status().isForbidden());
        postAs("/calls",tutor,Map.of("peer",student.id(),"video",true),403);
        var r=request(student,tutor);String path="/requests/"+r.path("id").asText()+"/actions";
        postAs("/requests",student,Map.of("tutorId",tutor.id(),"subject","English","reason","Duplicate"),409);
        postAs(path,stranger,Map.of("action","accept"),404);
        postAs(path,student,Map.of("action","accept"),403);
        for(int i=0;i<2;i++)postAs(path,tutor,Map.of("action","accept"),200);
        assertThat(conversations.findByStudentIdOrTutorId(UUID.fromString(student.id()),UUID.fromString(student.id()))).hasSize(1);
        for(var actor:List.of(student,tutor))mvc.perform(get("/inbox").header("Authorization","Bearer "+actor.token())).andExpect(jsonPath("$.data.length()").value(1));
        mvc.perform(get("/inbox/"+tutor.id()).header("Authorization","Bearer "+student.token())).andExpect(jsonPath("$.data.length()").value(0));
        postAs("/inbox/"+tutor.id(),student,Map.of("body","Approved hello"),200);
        postAs("/calls",student,Map.of("peer",tutor.id(),"video",true),403);
    }
    @Test void declinedCancelledExpiredRequestsDoNotUnlockAndAllowAnotherRequest() throws Exception {
        for(String action:List.of("decline","cancel","expire")) {
            var student=account("STUDENT");var tutor=account("TUTOR");var r=request(student,tutor);
            if(action.equals("expire")){
                var entity=requests.findById(UUID.fromString(r.path("id").asText())).orElseThrow();
                entity.setExpiresAt(Instant.now().minusSeconds(1));requests.save(entity);requestService.expire();
            }else postAs("/requests/"+r.path("id").asText()+"/actions",action.equals("cancel")?student:tutor,Map.of("action",action),200);
            postAs("/inbox/"+tutor.id(),student,Map.of("body","Not permitted"),403);
            request(student,tutor);
        }
    }
    @Test void consultationReschedulesRealAvailabilityAndRequiresApprovalBeforePayment() throws Exception {
        var student=account("STUDENT");var tutor=account("TUTOR");
        mvc.perform(put("/tutors/profile").header("Authorization","Bearer "+tutor.token()).contentType(MediaType.APPLICATION_JSON).content("{\"hourlyRate\":60}")).andExpect(status().isOk());
        var start=OffsetDateTime.now().plusDays(3);
        var slot=postAs("/tutors/availability/slots",tutor,Map.of("startAt",start.toString(),"endAt",start.plusMinutes(30).toString()),200);
        var next=postAs("/tutors/availability/slots",tutor,Map.of("startAt",start.plusDays(1).toString(),"endAt",start.plusDays(1).plusMinutes(30).toString()),200);
        var b=postAs("/bookings",student,Map.of("slotId",slot.path("id").asText(),"subject","English","purpose","Introduction","consultation",true,"video",true),201);
        assertThat(b.path("status").asText()).isEqualTo("PENDING_APPROVAL");
        postAs("/bookings/"+b.path("id").asText()+"/checkout",student,Map.of(),409);
        var r=requests.findByBookingId(UUID.fromString(b.path("id").asText())).orElseThrow();
        String path="/requests/"+r.getId()+"/actions";
        postAs(path,tutor,Map.of("action","reschedule","slotId",next.path("id").asText()),200);
        var accepted=postAs(path,tutor,Map.of("action","accept"),200);
        assertThat(accepted.path("bookingStatus").asText()).isEqualTo("PENDING_PAYMENT");
        assertThat(accepted.path("amount").decimalValue()).isEqualByComparingTo("30");
        postAs("/inbox/"+tutor.id(),student,Map.of("body","Thanks!"),200);
    }
    @Test void attachmentsAreApprovedParticipantOnlyAndRejectUnsupportedContent() throws Exception {
        var student=account("STUDENT");var tutor=account("TUTOR");var stranger=account("STUDENT");
        var out=new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(new java.awt.image.BufferedImage(2,2,java.awt.image.BufferedImage.TYPE_INT_RGB),"png",out);
        var file=new org.springframework.mock.web.MockMultipartFile("image","lesson.png","image/png",out.toByteArray());
        mvc.perform(multipart("/inbox/"+tutor.id()+"/attachments").file(file).header("Authorization","Bearer "+student.token())).andExpect(status().isForbidden());
        approved.conversation(UUID.fromString(student.id()),UUID.fromString(tutor.id()));
        var result=body(mvc.perform(multipart("/inbox/"+tutor.id()+"/attachments").file(file).header("Authorization","Bearer "+student.token())).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        var path="/attachments/"+result.path("attachmentId").asText();
        mvc.perform(get(path).header("Authorization","Bearer "+tutor.token())).andExpect(status().isOk()).andExpect(content().contentType("image/png"));
        mvc.perform(get(path).header("Authorization","Bearer "+stranger.token())).andExpect(status().isNotFound());
        mvc.perform(multipart("/inbox/"+tutor.id()+"/attachments").file(new org.springframework.mock.web.MockMultipartFile("image","bad.svg","image/svg+xml","<svg/>".getBytes())).header("Authorization","Bearer "+student.token())).andExpect(status().isBadRequest());
    }
    @Test void guestPublicDataAndPrivateResources() throws Exception {
        var tutor=account("TUTOR");
        mvc.perform(put("/tutors/profile").header("Authorization","Bearer "+tutor.token())
                .contentType(MediaType.APPLICATION_JSON).content("{\"bio\":\"Math\",\"hourlyRate\":50}")).andExpect(status().isOk());
        mvc.perform(get("/tutors/"+tutor.id())).andExpect(status().isOk()).andExpect(jsonPath("$.data.email").doesNotExist());
        for(var path:List.of("/tutors","/skills","/tutors/"+tutor.id()+"/reviews"))
            mvc.perform(get(path)).andExpect(status().isOk());
        for(var path:List.of("/inbox","/bookings","/calls","/calls/ice","/tutors/profile","/admin/reports","/favourites"))
            mvc.perform(get(path)).andExpect(status().isUnauthorized());
    }
    @Test void unansweredCallsExpireEvenWithHeartbeatsAndCallFloodIsLimited() throws Exception {
        var student=account("STUDENT");var tutor=account("TUTOR");
        approved.conversation(UUID.fromString(student.id()),UUID.fromString(tutor.id()));
        when(presence.online(any())).thenReturn(true);
        var started=postAs("/calls",tutor,Map.of("peer",student.id(),"video",false),200);
        var id=UUID.fromString(started.path("id").asText());
        var call=calls.findById(id).orElseThrow();call.setInitiatedAt(Instant.now().minusSeconds(31));calls.save(call);
        callService.expire();
        assertThat(calls.findById(id).orElseThrow().getState()).isEqualTo(com.skillbook.call.CallState.MISSED);
        when(presence.online(any())).thenReturn(false);
        for(int i=0;i<4;i++) postAs("/calls",tutor,Map.of("peer",student.id(),"video",false),200);
        postAs("/calls",tutor,Map.of("peer",student.id(),"video",false),409);
    }
    @Test void favouritesAreIdempotentAndPrivate() throws Exception {
        var student=account("STUDENT");var tutor=account("TUTOR");var stranger=account("STUDENT");
        for(int i=0;i<2;i++) mvc.perform(put("/favourites/"+tutor.id()).header("Authorization","Bearer "+student.token())).andExpect(status().isOk());
        mvc.perform(get("/favourites").header("Authorization","Bearer "+student.token())).andExpect(jsonPath("$.data.length()").value(1));
        mvc.perform(get("/favourites").header("Authorization","Bearer "+stranger.token())).andExpect(jsonPath("$.data.length()").value(0));
        mvc.perform(put("/favourites/"+student.id()).header("Authorization","Bearer "+tutor.token())).andExpect(status().isForbidden());
    }
    @Test void pendingRefundWaitsForProviderAndDuplicateRefundEventsAreHarmless() throws Exception {
        var student=account("STUDENT");var tutor=account("TUTOR");var reservation=reserve(student,tutor);
        String id=reservation.path("id").asText(),session="cs_"+id,refund="re_"+id;
        when(stripe.createCheckoutSession(any())).thenReturn(new StripeGateway.CheckoutSessionResult("https://checkout.stripe.com/test",session));
        postAs("/bookings/"+id+"/checkout",student,Map.of(),200);
        webhook("checkout.session.completed",session,"evt_pay_"+id);
        when(stripe.refund(any())).thenReturn(new StripeGateway.RefundResult(refund,"pending"));
        postAs("/bookings/"+id+"/cancel",student,Map.of(),200);
        assertThat(payments.findByBookingId(UUID.fromString(id)).orElseThrow().getStatus()).isEqualTo(PaymentStatus.REFUND_PENDING);
        when(stripe.constructEvent(anyString(),anyString())).thenReturn(new StripeGateway.WebhookEvent("refund.updated",null,null,
                Map.of("refundId",refund,"refundStatus","succeeded"),"evt_refund_"+id));
        for(int i=0;i<2;i++) mvc.perform(post("/payment/webhook").header("Stripe-Signature","signed").contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isOk());
        assertThat(payments.findByBookingId(UUID.fromString(id)).orElseThrow().getStatus()).isEqualTo(PaymentStatus.REFUNDED);
    }
    @Test void privateMessagesPaginatePersistAndTrackReceiptsAndBlocks() throws Exception {
        var student=account("STUDENT");var tutor=account("TUTOR");var stranger=account("STUDENT");
        approved.conversation(UUID.fromString(student.id()),UUID.fromString(tutor.id()));
        for(int i=0;i<52;i++) postAs("/inbox/"+tutor.id(),student,Map.of("body","Message "+i),200);
        var thread=body(mvc.perform(get("/inbox/"+student.id()).header("Authorization","Bearer "+tutor.token()))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertThat(thread.size()).isEqualTo(50);
        mvc.perform(get("/inbox/"+student.id()).param("before",thread.get(0).path("id").asText())
                .header("Authorization","Bearer "+tutor.token())).andExpect(jsonPath("$.data.length()").value(2));
        mvc.perform(get("/inbox/"+tutor.id()).header("Authorization","Bearer "+stranger.token()))
                .andExpect(status().isForbidden());
        mvc.perform(get("/inbox/"+tutor.id()).param("before",thread.get(0).path("id").asText())
                .header("Authorization","Bearer "+stranger.token())).andExpect(status().isForbidden());
        postAs("/inbox/"+student.id()+"/read",tutor,Map.of("ids",List.of(thread.get(49).path("id").asText())),200);
        mvc.perform(get("/inbox/"+tutor.id()).header("Authorization","Bearer "+student.token()))
                .andExpect(jsonPath("$.data[49].readAt").isNotEmpty()).andExpect(jsonPath("$.data[49].deliveredAt").isNotEmpty());
        mvc.perform(put("/inbox/"+student.id()+"/block").header("Authorization","Bearer "+tutor.token())).andExpect(status().isOk());
        postAs("/inbox/"+tutor.id(),student,Map.of("body","blocked"),409);
        postAs("/calls",student,Map.of("peer",tutor.id(),"video",false),403);
        postAs("/inbox/"+tutor.id()+"/report",student,Map.of("reason","Abusive content"),200);
        mvc.perform(get("/admin/reports").header("Authorization","Bearer "+student.token())).andExpect(status().isForbidden());
    }
    @Test void callLifecycleAuthorizesParticipantsRejectsBusyAndRecordsMissed() throws Exception {
        var student=account("STUDENT");var tutor=account("TUTOR");var stranger=account("STUDENT");
        approved.conversation(UUID.fromString(student.id()),UUID.fromString(tutor.id()));
        approved.conversation(UUID.fromString(stranger.id()),UUID.fromString(tutor.id()));
        postAs("/inbox/"+tutor.id(),student,Map.of("body","Hello"),200);
        when(presence.online(any())).thenReturn(true);
        var call=postAs("/calls",tutor,Map.of("peer",student.id(),"video",true),200);
        String path="/calls/"+call.path("id").asText();
        assertThat(call.path("state").asText()).isEqualTo("RINGING");
        postAs(path,stranger,Map.of("action","accept"),404);
        postAs(path,tutor,Map.of("action","accept"),409);
        assertThatThrownBy(()->callService.signal(UUID.fromString(student.id()),UUID.fromString(call.path("id").asText()),"offer",json.createObjectNode()))
                .isInstanceOf(IllegalStateException.class);
        assertThat(postAs("/calls",tutor,Map.of("peer",stranger.id(),"video",false),200).path("state").asText()).isEqualTo("BUSY");
        assertThat(postAs(path,student,Map.of("action","accept"),200).path("state").asText()).isEqualTo("ACCEPTED");
        assertThatThrownBy(()->callService.signal(UUID.fromString(stranger.id()),UUID.fromString(call.path("id").asText()),"ice",json.createObjectNode()))
                .isInstanceOf(com.skillbook.exception.ResourceNotFoundException.class);
        callService.signal(UUID.fromString(tutor.id()),UUID.fromString(call.path("id").asText()),"offer",json.createObjectNode().put("type","offer").put("sdp","test"));
        assertThat(postAs(path,tutor,Map.of("action","connected"),200).path("state").asText()).isEqualTo("CONNECTED");
        postAs(path,student,Map.of("action","end"),200);
        assertThat(postAs(path,tutor,Map.of("action","accept"),200).path("state").asText()).isEqualTo("ENDED");
        var rejected=postAs("/calls",tutor,Map.of("peer",student.id(),"video",false),200);
        assertThat(postAs("/calls/"+rejected.path("id").asText(),student,Map.of("action","reject"),200).path("state").asText()).isEqualTo("REJECTED");
        when(presence.online(any())).thenReturn(false);
        assertThat(postAs("/calls",tutor,Map.of("peer",student.id(),"video",false),200).path("state").asText()).isEqualTo("MISSED");
    }
    JsonNode reserve(Account student,Account tutor) throws Exception {
        mvc.perform(put("/tutors/profile").header("Authorization","Bearer "+tutor.token())
                .contentType(MediaType.APPLICATION_JSON).content("{\"hourlyRate\":50}")).andExpect(status().isOk());
        var start=OffsetDateTime.now().plusDays(3);
        var slot=postAs("/tutors/availability/slots",tutor,Map.of("startAt",start.toString(),"endAt",start.plusHours(1).toString()),200);
        var reservation=postAs("/bookings",student,Map.of("slotId",slot.path("id").asText()),201);
        approved.booking(UUID.fromString(reservation.path("id").asText()));
        return body(mvc.perform(get("/bookings/"+reservation.path("id").asText()).header("Authorization","Bearer "+student.token())).andReturn().getResponse().getContentAsString());
    }
    void webhook(String event,String session,String eventId) throws Exception {
        when(stripe.constructEvent(anyString(),anyString())).thenReturn(new StripeGateway.WebhookEvent(event,session,"pi_"+session,Map.of(),eventId));
        mvc.perform(post("/payment/webhook").header("Stripe-Signature","verified").contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isOk());
    }
    @Test void paymentOnlyConfirmsAfterWebhookAndOutOfOrderDuplicatesCannotRevertIt() throws Exception {
        var student=account("STUDENT");var tutor=account("TUTOR");var reservation=reserve(student,tutor);
        String id=reservation.path("id").asText(),session="cs_"+id,event="evt_"+id;
        assertThat(reservation.path("status").asText()).isEqualTo("PENDING_PAYMENT");
        when(stripe.createCheckoutSession(any())).thenReturn(new StripeGateway.CheckoutSessionResult("https://checkout.stripe.com/test",session));
        postAs("/bookings/"+id+"/checkout",student,Map.of(),200);
        assertThat(bookings.findById(UUID.fromString(id)).orElseThrow().getStatus()).isEqualTo(BookingStatus.PENDING_PAYMENT);
        webhook("checkout.session.async_payment_failed",session,event+"_fail");
        webhook("checkout.session.async_payment_succeeded",session,event);
        webhook("checkout.session.async_payment_succeeded",session,event);
        webhook("checkout.session.expired",session,event+"_expired");
        assertThat(bookings.findById(UUID.fromString(id)).orElseThrow().getStatus()).isEqualTo(BookingStatus.CONFIRMED);
        assertThat(payments.findByBookingId(UUID.fromString(id)).orElseThrow().getStatus()).isEqualTo(PaymentStatus.PAID);
        assertThat(receipts.findById(event)).isPresent();
        for(var account:List.of(student,tutor))
            mvc.perform(get("/notifications").header("Authorization","Bearer "+account.token())).andExpect(jsonPath("$.data").isNotEmpty());
    }
    @Test void expiredUnpaidReservationReleasesSlotAndLatePaymentRefunds() throws Exception {
        var student=account("STUDENT");var tutor=account("TUTOR");var reservation=reserve(student,tutor);
        UUID id=UUID.fromString(reservation.path("id").asText());String session="cs_"+id;
        when(stripe.createCheckoutSession(any())).thenReturn(new StripeGateway.CheckoutSessionResult("https://checkout.stripe.com/test",session));
        postAs("/bookings/"+id+"/checkout",student,Map.of(),200);
        var b=bookings.findById(id).orElseThrow(); b.setReservationExpiresAt(OffsetDateTime.now().minusMinutes(1)); bookings.save(b);
        bookingService.expireReservations();
        postAs("/bookings",student,Map.of("slotId",reservation.path("slot").path("id").asText()),201);
        when(stripe.refund(any())).thenReturn(new StripeGateway.RefundResult("refund_"+id));
        webhook("checkout.session.completed",session,"evt_late_"+id);
        assertThat(payments.findByBookingId(id).orElseThrow().getStatus()).isEqualTo(PaymentStatus.REFUNDED);
    }
    @Test void googleVerifiedIdentityCreatesOneAccountAndRejectsReplayAndAdmin() throws Exception {
        String email=UUID.randomUUID()+"@example.org",subject=UUID.randomUUID().toString();
        when(google.decode("signed")).thenReturn(Jwt.withTokenValue("signed").header("alg","RS256")
                .issuer("https://accounts.google.com").subject(subject).audience(List.of("test-google-client"))
                .expiresAt(Instant.now().plusSeconds(300)).claim("email",email).claim("email_verified",true).claim("nonce","nonce").build());
        // Client ID is injected below through the test property source.
        for(int i=0;i<2;i++) mvc.perform(post("/auth/google").cookie(new jakarta.servlet.http.Cookie("skillbook_google_nonce","nonce"))
                .contentType(MediaType.APPLICATION_JSON).content("{\"credential\":\"signed\",\"role\":\"TUTOR\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.user.role").value("TUTOR"));
        assertThat(users.findByGoogleSubject(subject)).isPresent();
        mvc.perform(post("/auth/google").contentType(MediaType.APPLICATION_JSON).content("{\"credential\":\"signed\"}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/auth/google").cookie(new jakarta.servlet.http.Cookie("skillbook_google_nonce","nonce"))
                .contentType(MediaType.APPLICATION_JSON).content("{\"credential\":\"signed\",\"role\":\"ADMIN\"}"))
                .andExpect(status().isBadRequest());
    }
}

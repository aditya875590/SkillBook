package com.skillbook;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.ActiveProfiles;
import java.io.File;
import static org.junit.jupiter.api.Assertions.assertEquals;

/** Optional browser suite against a random-port API and the disposable H2 test profile. */
@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties="spring.datasource.url=jdbc:h2:mem:browser_suite;DB_CLOSE_DELAY=-1;MODE=PostgreSQL")
@ActiveProfiles("test")
@EnabledIfEnvironmentVariable(named="SKILLBOOK_BROWSER_TEST",matches="1")
class ConnectedLessonBrowserTest {
    @org.springframework.boot.test.mock.mockito.MockBean com.skillbook.payment.StripeGateway stripe;
    @LocalServerPort int port;
    @Test void connectAndBook() throws Exception {
        org.mockito.Mockito.when(stripe.createCheckoutSession(org.mockito.ArgumentMatchers.any()))
                .thenAnswer(inv -> {
                    var request=inv.getArgument(0,com.skillbook.payment.StripeGateway.CheckoutRequest.class);
                    return new com.skillbook.payment.StripeGateway.CheckoutSessionResult("https://checkout.stripe.com/test","cs_"+request.bookingId());
                });
        org.mockito.Mockito.when(stripe.constructEvent(org.mockito.ArgumentMatchers.anyString(),org.mockito.ArgumentMatchers.anyString()))
                .thenAnswer(inv -> new com.skillbook.payment.StripeGateway.WebhookEvent("checkout.session.completed",
                        new com.fasterxml.jackson.databind.ObjectMapper().readTree(inv.getArgument(0,String.class)).path("session").asText(),"pi_browser",java.util.Map.of()));
        var pb = new ProcessBuilder("npx","--no-install","playwright","test")
                .directory(new File("../frontend")).redirectErrorStream(true);
        pb.environment().put("SKILLBOOK_TEST_API","http://localhost:"+port+"/api");
        var process=pb.start();
        String output=new String(process.getInputStream().readAllBytes(),java.nio.charset.StandardCharsets.UTF_8);
        System.out.println(output);
        assertEquals(0,process.waitFor(),output);
    }
}

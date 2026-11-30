package com.skillbook;

import com.skillbook.availability.*;
import com.skillbook.booking.*;
import com.skillbook.booking.dto.BookingCreateRequest;
import com.skillbook.common.Role;
import com.skillbook.tutor.*;
import com.skillbook.user.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.*;
import java.time.OffsetDateTime;
import java.math.BigDecimal;
import java.util.concurrent.*;
import static org.assertj.core.api.Assertions.*;

@Testcontainers(disabledWithoutDocker=true)
@ActiveProfiles("test")
@SpringBootTest(properties={"spring.flyway.enabled=true","spring.jpa.hibernate.ddl-auto=validate"})
class PostgresConcurrencyTest {
    @Container static PostgreSQLContainer<?> postgres=new PostgreSQLContainer<>("postgres:16-alpine");
    @DynamicPropertySource static void database(DynamicPropertyRegistry properties) {
        properties.add("spring.datasource.url",postgres::getJdbcUrl);
        properties.add("spring.datasource.username",postgres::getUsername);
        properties.add("spring.datasource.password",postgres::getPassword);
        properties.add("spring.datasource.driver-class-name",()->"org.postgresql.Driver");
    }
    @Autowired UserRepository users;
    @Autowired TutorProfileRepository tutors;
    @Autowired AvailabilitySlotRepository slots;
    @Autowired BookingRepository bookings;
    @Autowired BookingService service;
    @Autowired TransactionTemplate tx;
    @Autowired org.flywaydb.core.Flyway flyway;
    User user(String name,Role role) {
        var u=new User();u.setEmail(name+"@concurrency.example");u.setName(name);u.setRole(role);u.setPasswordHash("test-only-hash");
        return users.save(u);
    }
    @Test void migrationsValidateAndTwoStudentsCannotReserveOneSlot() throws Exception {
        flyway.validate();
        var slotId=tx.execute(status -> {
            var tutor=user("tutor",Role.TUTOR);user("one",Role.STUDENT);user("two",Role.STUDENT);
            var profile=new TutorProfile();profile.setUser(tutor);profile.setHourlyRate(new BigDecimal("50"));tutors.save(profile);
            var slot=new AvailabilitySlot();slot.setTutor(tutor);slot.setStartAt(OffsetDateTime.now().plusDays(2));
            slot.setEndAt(slot.getStartAt().plusHours(1));slot.setStatus(AvailabilitySlotStatus.AVAILABLE);slot.setSource(AvailabilitySlotSource.ONE_OFF);
            return slots.saveAndFlush(slot).getId();
        });
        var ready=new CountDownLatch(2);var go=new CountDownLatch(1);
        try(var pool=Executors.newFixedThreadPool(2)) {
            var tasks=java.util.stream.Stream.of("one","two").map(name -> pool.submit(() -> {
                ready.countDown();go.await();
                try {service.createBooking(name+"@concurrency.example",new BookingCreateRequest(slotId,null));return true;}
                catch(IllegalStateException ex) {return false;}
            })).toList();
            assertThat(ready.await(10,TimeUnit.SECONDS)).isTrue();go.countDown();
            int successes=0;
            for(var task:tasks) if(task.get(20,TimeUnit.SECONDS)) successes++;
            assertThat(successes).isEqualTo(1);
            assertThat(bookings.count()).isEqualTo(1);
        }
    }
}

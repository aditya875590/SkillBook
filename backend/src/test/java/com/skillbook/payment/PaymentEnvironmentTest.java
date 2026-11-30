package com.skillbook.payment;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.test.util.ReflectionTestUtils;
import static org.assertj.core.api.Assertions.*;
class PaymentEnvironmentTest {
    PaymentEnvironment environment(String profile,String mode,boolean mock,String key) {
        var env=new MockEnvironment();env.setActiveProfiles(profile);
        var config=new PaymentEnvironment(env);
        ReflectionTestUtils.setField(config,"mode",mode);
        ReflectionTestUtils.setField(config,"mock",mock);
        ReflectionTestUtils.setField(config,"stripe",key);
        ReflectionTestUtils.setField(config,"razorpay","");
        return config;
    }
    @Test void liveKeysCannotMasqueradeAsSandbox() {
        assertThatThrownBy(()->environment("local","sandbox",false,"sk_live_example").validate()).isInstanceOf(IllegalStateException.class);
    }
    @Test void mockCannotRunInProduction() {
        assertThatThrownBy(()->environment("production","sandbox",true,"").validate()).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(()->environment("local","production",true,"").validate()).isInstanceOf(IllegalStateException.class);
        assertThatCode(()->environment("local","sandbox",true,"").validate()).doesNotThrowAnyException();
    }
}

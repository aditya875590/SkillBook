package com.skillbook.realtime;

import com.skillbook.auth.*;
import com.skillbook.chat.InteractionPolicy;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.*;
import org.springframework.http.server.*;
import org.springframework.web.socket.*;
import org.springframework.web.socket.config.annotation.*;
import org.springframework.web.socket.server.HandshakeInterceptor;
import java.util.*;

@Configuration @EnableWebSocket @RequiredArgsConstructor
public class EventSocketConfig implements WebSocketConfigurer,HandshakeInterceptor {
    private final EventSocket socket;
    private final JwtService jwt;
    private final InteractionPolicy policy;
    @Value("${APP_ORIGINS:http://localhost:5173,http://localhost:5191,http://localhost:5199,http://localhost:5080,http://127.0.0.1:5173}") String origins;
    @Override public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(socket,"/live/events").addInterceptors(this).setAllowedOrigins(origins.split(","));
    }
    @Override public boolean beforeHandshake(ServerHttpRequest req,ServerHttpResponse res,WebSocketHandler handler,Map<String,Object> attrs) {
        try {
            String token=req.getHeaders().getValuesAsList("Sec-WebSocket-Protocol").stream()
                    .filter(s -> s.startsWith("bearer.")).map(s -> s.substring(7)).findFirst()
                    .orElseGet(() -> req instanceof ServletServerHttpRequest r ? BrowserSession.token(r.getServletRequest()):null);
            var claims=jwt.parseToken(token);
            var user=policy.user(claims.getSubject());
            attrs.put("user",user.getId());attrs.put("email",user.getEmail());attrs.put("expiry",claims.getExpiration().getTime());
            return true;
        } catch(RuntimeException ex) {res.setStatusCode(HttpStatus.UNAUTHORIZED);return false;}
    }
    @Override public void afterHandshake(ServerHttpRequest req,ServerHttpResponse res,WebSocketHandler handler,Exception ex) {}
}

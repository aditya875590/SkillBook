package com.skillbook.realtime;

import org.springframework.stereotype.Component;
import org.springframework.web.socket.WebSocketSession;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class Presence {
    final Map<String,WebSocketSession> sessions = new ConcurrentHashMap<>();
    public boolean online(UUID user) {
        return sessions.values().stream().anyMatch(s -> s.isOpen() && user.equals(s.getAttributes().get("user"))
                && (long)s.getAttributes().get("expiry") > System.currentTimeMillis()
                && (long)s.getAttributes().get("seen") > System.currentTimeMillis()-45000);
    }
}

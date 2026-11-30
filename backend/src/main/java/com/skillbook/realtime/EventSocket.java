package com.skillbook.realtime;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.skillbook.call.CallService;
import com.skillbook.chat.InteractionPolicy;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.socket.*;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.springframework.scheduling.annotation.Scheduled;
import java.util.*;

@Component @RequiredArgsConstructor
public class EventSocket extends TextWebSocketHandler implements SubProtocolCapable {
    private final Presence presence;
    private final ObjectMapper mapper;
    private final CallService calls;
    private final InteractionPolicy policy;
    @Override public List<String> getSubProtocols() {return List.of("skillbook.events");}
    @Override public void afterConnectionEstablished(WebSocketSession s) {
        s.setTextMessageSizeLimit(65536);
        s.getAttributes().put("seen",System.currentTimeMillis());
        presence.sessions.put(s.getId(),s);
    }
    @Override public void afterConnectionClosed(WebSocketSession s,CloseStatus status) { presence.sessions.remove(s.getId()); }
    @Override protected void handleTextMessage(WebSocketSession s,TextMessage message) throws Exception {
        if(!valid(s)) {s.close(CloseStatus.POLICY_VIOLATION);return;}
        long second=System.currentTimeMillis()/1000;
        long window=(long)s.getAttributes().getOrDefault("window",0L);
        int count=window==second?(int)s.getAttributes().getOrDefault("count",0):0;
        s.getAttributes().put("window",second); s.getAttributes().put("count",count+1);
        if(count>100) {s.close(CloseStatus.POLICY_VIOLATION);return;}
        s.getAttributes().put("seen",System.currentTimeMillis());
        var json=mapper.readTree(message.getPayload());
        var me=(UUID)s.getAttributes().get("user");
        try {
            // Recheck deactivation on every inbound frame.
            policy.user((String)s.getAttributes().get("email"));
            switch(json.path("type").asText()) {
                case "ping" -> send(s,Map.of("type","pong"));
                case "typing" -> {
                    var peer=UUID.fromString(json.path("peer").asText()); policy.allow(me,peer);
                    deliver(new UserEvent(peer,"typing",Map.of("peer",me)));
                }
                case "signal" -> calls.signal(me,UUID.fromString(json.path("callId").asText()),
                        json.path("kind").asText(),json.get("payload"));
                default -> throw new IllegalArgumentException("Unknown event");
            }
        } catch(RuntimeException ex) {send(s,Map.of("type","error","data","Event rejected"));}
    }
    boolean valid(WebSocketSession s) {
        return s.isOpen() && (long)s.getAttributes().get("expiry")>System.currentTimeMillis();
    }
    @TransactionalEventListener
    public void deliver(UserEvent event) {
        for(var s:presence.sessions.values()) if(event.recipient().equals(s.getAttributes().get("user")) && valid(s))
            send(s,Map.of("type",event.type(),"data",event.data()));
    }
    private void send(WebSocketSession s,Object value) {
        synchronized(s) {try {s.sendMessage(new TextMessage(mapper.writeValueAsString(value)));}
            catch(Exception ex) {presence.sessions.remove(s.getId());try{s.close();}catch(Exception ignored){}}}
    }
    @Scheduled(fixedDelay=15000)
    public void expire() {
        for(var s:presence.sessions.values()) if(!valid(s) || (long)s.getAttributes().get("seen")<System.currentTimeMillis()-45000)
            try{s.close(CloseStatus.POLICY_VIOLATION);presence.sessions.remove(s.getId());}catch(Exception ignored){}
    }
}

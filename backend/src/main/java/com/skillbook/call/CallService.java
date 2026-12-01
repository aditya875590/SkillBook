package com.skillbook.call;

import com.skillbook.chat.InteractionPolicy;
import com.skillbook.user.UserRepository;
import com.skillbook.realtime.*;
import com.skillbook.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.domain.PageRequest;
import java.time.*;
import java.util.*;

@Service @RequiredArgsConstructor
public class CallService {
    public static final List<CallState> ACTIVE=List.of(CallState.INITIATED,CallState.RINGING,CallState.ACCEPTED,CallState.CONNECTING,CallState.CONNECTED);
    private final CallRepository calls;
    private final UserRepository users;
    private final InteractionPolicy policy;
    private final Presence presence;
    private final ApplicationEventPublisher events;
    private final jakarta.persistence.EntityManager entityManager;

    @Transactional
    public CallSession start(String email,UUID peer,boolean video) {
        if(policy.user(email).getRole()!=com.skillbook.common.Role.TUTOR)
            throw new org.springframework.security.access.AccessDeniedException("Only teachers can initiate calls");
        var me=policy.user(email).getId();
        // Stable user-lock order serializes simultaneous outgoing/incoming calls across nodes.
        for(var id:java.util.stream.Stream.of(me,peer).sorted().toList()) users.lockById(id).orElseThrow();
        policy.allow(me,peer);
        if(calls.countByCallerIdAndInitiatedAtAfter(me,Instant.now().minusSeconds(60))>=5)
            throw new IllegalStateException("Too many calls. Please wait a minute.");
        var call=new CallSession(me,peer,video);
        if(!calls.active(me,ACTIVE).isEmpty() || !calls.active(peer,ACTIVE).isEmpty()) call.setState(CallState.BUSY);
        else if(!presence.online(peer)) call.setState(CallState.MISSED);
        else call.setState(CallState.RINGING);
        if(!call.getState().active()) call.setEndedAt(Instant.now());
        calls.saveAndFlush(call); changed(call);
        return call;
    }
    @Transactional
    public CallSession action(String email,UUID id,String action) {
        var me=policy.user(email).getId();
        var call=owned(me,id);
        if(!call.getState().active()) return call;
        switch(action) {
            case "accept" -> {
                policy.allow(me,call.peer(me));
                if(!call.getCalleeId().equals(me) || call.getState()!=CallState.RINGING)
                    throw new IllegalStateException("Only the ringing recipient can accept");
                call.setState(CallState.ACCEPTED);
            }
            case "reject" -> {
                if(!call.getCalleeId().equals(me) || call.getState()!=CallState.RINGING)
                    throw new IllegalStateException("Only the ringing recipient can reject");
                call.setState(CallState.REJECTED);
            }
            case "connected" -> {
                if(call.getState()!=CallState.CONNECTING && call.getState()!=CallState.CONNECTED)
                    throw new IllegalStateException("Call is not connecting");
                call.setState(CallState.CONNECTED);
                if(call.getConnectedAt()==null) call.setConnectedAt(Instant.now());
            }
            case "end" -> call.setState(CallState.ENDED);
            case "fail" -> call.setState(CallState.FAILED);
            case "heartbeat" -> {
                if(call.getCallerId().equals(me)) call.setCallerSeen(Instant.now()); else call.setCalleeSeen(Instant.now());
                return call;
            }
            default -> throw new IllegalArgumentException("Unknown call action");
        }
        if(!call.getState().active()) call.setEndedAt(Instant.now());
        changed(call); return call;
    }
    @Transactional
    public void signal(UUID me,UUID id,String kind,com.fasterxml.jackson.databind.JsonNode payload) {
        var call=owned(me,id);
        policy.allow(me,call.peer(me));
        if(!Set.of(CallState.ACCEPTED,CallState.CONNECTING,CallState.CONNECTED).contains(call.getState()))
            throw new IllegalStateException("Call is not accepted");
        if(!Set.of("offer","answer","ice").contains(kind) || payload==null || !payload.isObject() || payload.toString().length()>60000)
            throw new IllegalArgumentException("Invalid signaling payload");
        if(kind.equals("offer") && !me.equals(call.getCallerId())) throw new IllegalStateException("Only caller offers");
        if(kind.equals("answer") && !me.equals(call.getCalleeId())) throw new IllegalStateException("Only recipient answers");
        if(call.getState()==CallState.ACCEPTED) {call.setState(CallState.CONNECTING); changed(call);}
        events.publishEvent(new UserEvent(call.peer(me),"signal",Map.of("callId",id,"kind",kind,"payload",payload)));
    }
    private CallSession owned(UUID me,UUID id) {
        return calls.lock(id).filter(c -> c.participant(me))
                .orElseThrow(() -> new ResourceNotFoundException("Call not found"));
    }
    public record Details(CallSession call,UUID peerId,String peerName) {}
    @Transactional
    public Details details(String email,UUID id) {
        var me=policy.user(email).getId();
        var call=owned(me,id);
        var peer=users.findById(call.peer(me)).orElseThrow();
        return new Details(call,peer.getId(),peer.getName());
    }
    private void changed(CallSession c) {
        // Snapshot: never serialize a mutable entity after the transaction.
        var data=Map.of("id",c.getId(),"callerId",c.getCallerId(),"calleeId",c.getCalleeId(),
                "video",c.isVideo(),"state",c.getState().name(),"connectedAt",c.getConnectedAt()==null?"":c.getConnectedAt().toString());
        events.publishEvent(new UserEvent(c.getCallerId(),"call",data));
        events.publishEvent(new UserEvent(c.getCalleeId(),"call",data));
    }
    @Transactional(readOnly=true)
    public List<CallSession> history(String email,int page) {
        if(page<0 || page>10000) throw new IllegalArgumentException("Invalid page");
        return calls.history(policy.user(email).getId(),PageRequest.of(page,30));
    }
    @Transactional
    public void expire() {
        for(var candidate:calls.findByStateIn(ACTIVE)) {
            var call=calls.lock(candidate.getId()).orElseThrow();
            entityManager.refresh(call);
            if(!call.getState().active()) continue;
            var cutoff=Instant.now().minusSeconds(call.getState()==CallState.RINGING?30:60);
            boolean unanswered=call.getState()==CallState.RINGING && call.getInitiatedAt().isBefore(Instant.now().minusSeconds(30));
            boolean stalled=call.getConnectedAt()==null && call.getInitiatedAt().isBefore(Instant.now().minusSeconds(90));
            if(unanswered || stalled || call.getCallerSeen().isBefore(cutoff) || call.getCalleeSeen().isBefore(cutoff)) {
                call.setState(call.getState()==CallState.RINGING?CallState.MISSED:CallState.FAILED);
                call.setEndedAt(Instant.now()); changed(call);
            }
        }
    }
}

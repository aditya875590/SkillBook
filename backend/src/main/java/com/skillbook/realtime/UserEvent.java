package com.skillbook.realtime;
import java.util.UUID;
/** Published inside a transaction and delivered only after commit. */
public record UserEvent(UUID recipient, String type, Object data) {}

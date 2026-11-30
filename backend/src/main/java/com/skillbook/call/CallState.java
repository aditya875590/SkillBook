package com.skillbook.call;
public enum CallState {
    INITIATED, RINGING, ACCEPTED, CONNECTING, CONNECTED, REJECTED, MISSED, BUSY, FAILED, ENDED;
    public boolean active() { return ordinal() <= CONNECTED.ordinal(); }
}

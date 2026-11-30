ALTER TABLE direct_messages ADD COLUMN delivered_at TIMESTAMP;
ALTER TABLE direct_messages ADD COLUMN read_at TIMESTAMP;
CREATE INDEX idx_direct_unread ON direct_messages(recipient_id,sender_id) WHERE read_at IS NULL;
CREATE INDEX idx_direct_cursor ON direct_messages(sender_id,recipient_id,created_at DESC,id DESC);
CREATE TABLE user_blocks (
    id UUID PRIMARY KEY, owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    blocked_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP NOT NULL, updated_at TIMESTAMP NOT NULL,
    UNIQUE(owner_id,blocked_id), CHECK(owner_id<>blocked_id)
);
CREATE TABLE abuse_reports (
    id UUID PRIMARY KEY, reporter_id UUID NOT NULL REFERENCES users(id),
    reported_id UUID NOT NULL REFERENCES users(id), reason VARCHAR(2000) NOT NULL,
    created_at TIMESTAMP NOT NULL, updated_at TIMESTAMP NOT NULL
);
CREATE TABLE call_sessions (
    id UUID PRIMARY KEY, caller_id UUID NOT NULL REFERENCES users(id),
    callee_id UUID NOT NULL REFERENCES users(id), video BOOLEAN NOT NULL,
    state VARCHAR(20) NOT NULL CHECK(state IN ('INITIATED','RINGING','ACCEPTED','CONNECTING','CONNECTED','REJECTED','MISSED','BUSY','FAILED','ENDED')),
    connected_at TIMESTAMPTZ, ended_at TIMESTAMPTZ, initiated_at TIMESTAMPTZ NOT NULL,
    caller_seen TIMESTAMPTZ NOT NULL, callee_seen TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMP NOT NULL, updated_at TIMESTAMP NOT NULL,
    CHECK(caller_id<>callee_id)
);
CREATE INDEX idx_calls_caller ON call_sessions(caller_id,created_at DESC);
CREATE INDEX idx_calls_callee ON call_sessions(callee_id,created_at DESC);
CREATE INDEX idx_calls_active ON call_sessions(state) WHERE state IN ('INITIATED','RINGING','ACCEPTED','CONNECTING','CONNECTED');

CREATE TABLE conversations (
 id UUID PRIMARY KEY, created_at TIMESTAMP NOT NULL, updated_at TIMESTAMP NOT NULL,
 student_id UUID NOT NULL REFERENCES users(id), tutor_id UUID NOT NULL REFERENCES users(id),
 UNIQUE(student_id,tutor_id), CHECK(student_id<>tutor_id)
);
CREATE TABLE conversation_requests (
 id UUID PRIMARY KEY, created_at TIMESTAMP NOT NULL, updated_at TIMESTAMP NOT NULL,
 student_id UUID NOT NULL REFERENCES users(id), tutor_id UUID NOT NULL REFERENCES users(id),
 state VARCHAR(255) NOT NULL CHECK(state IN ('PENDING','ACCEPTED','DECLINED','CANCELLED','EXPIRED')),
 kind VARCHAR(255) NOT NULL CHECK(kind IN ('CONVERSATION','CONSULTATION','LESSON')),
 subject VARCHAR(120) NOT NULL, reason VARCHAR(1000) NOT NULL, introduction VARCHAR(1000),
 booking_id UUID UNIQUE REFERENCES bookings(id), pending_key VARCHAR(100) UNIQUE,
 expires_at TIMESTAMP WITH TIME ZONE NOT NULL, video BOOLEAN NOT NULL DEFAULT FALSE, seen BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX request_student_idx ON conversation_requests(student_id,created_at);
CREATE INDEX request_tutor_idx ON conversation_requests(tutor_id,created_at);
CREATE INDEX request_expiry_idx ON conversation_requests(state,expires_at);
ALTER TABLE bookings DROP CONSTRAINT ck_bookings_status;
ALTER TABLE bookings ADD CONSTRAINT ck_bookings_status CHECK(status IN ('PENDING_APPROVAL','PENDING_PAYMENT','CONFIRMED','CANCELLED','COMPLETED'));
CREATE TABLE message_attachments (
 id UUID PRIMARY KEY, created_at TIMESTAMP, updated_at TIMESTAMP,
 sender_id UUID NOT NULL REFERENCES users(id), recipient_id UUID NOT NULL REFERENCES users(id),
 content BYTEA NOT NULL
);
ALTER TABLE direct_messages ADD COLUMN attachment_id UUID REFERENCES message_attachments(id);

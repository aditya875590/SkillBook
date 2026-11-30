ALTER TABLE bookings DROP CONSTRAINT ck_bookings_status;
ALTER TABLE bookings ADD CONSTRAINT ck_bookings_status CHECK (status IN ('PENDING_PAYMENT','CONFIRMED','CANCELLED','COMPLETED'));
ALTER TABLE bookings ADD COLUMN reservation_expires_at TIMESTAMPTZ;
CREATE INDEX idx_booking_reservation_expiry ON bookings(reservation_expires_at) WHERE status = 'PENDING_PAYMENT';
CREATE TABLE webhook_receipts (
    id VARCHAR(255) PRIMARY KEY,
    event_type VARCHAR(255) NOT NULL,
    received_at TIMESTAMPTZ NOT NULL
);

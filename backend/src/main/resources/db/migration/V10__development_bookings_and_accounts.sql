ALTER TABLE users ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE bookings ADD COLUMN payment_required BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE bookings DROP CONSTRAINT uk_bookings_slot;
ALTER TABLE bookings ADD COLUMN active_slot_id UUID;
UPDATE bookings SET active_slot_id = slot_id WHERE status <> 'CANCELLED';
ALTER TABLE bookings ADD CONSTRAINT uk_bookings_active_slot UNIQUE(active_slot_id);

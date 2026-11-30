ALTER TABLE payments DROP CONSTRAINT ck_payments_status;
ALTER TABLE payments ADD CONSTRAINT ck_payments_status CHECK (
    status IN ('PENDING','PAID','FAILED','REFUND_PENDING','REFUND_FAILED','REFUNDED','PARTIALLY_REFUNDED')
);
CREATE INDEX idx_payment_refund ON payments(stripe_refund_id);

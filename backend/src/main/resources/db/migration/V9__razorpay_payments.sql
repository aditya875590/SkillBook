ALTER TABLE payments ADD COLUMN provider VARCHAR(20) NOT NULL DEFAULT 'STRIPE';
ALTER TABLE payments ADD COLUMN razorpay_order_id VARCHAR(255) UNIQUE;
ALTER TABLE payments ADD COLUMN razorpay_payment_id VARCHAR(255);
ALTER TABLE payments ADD COLUMN razorpay_refund_id VARCHAR(255);

-- Preserve account IDs and all existing booking/conversation references.
ALTER TABLE users DROP CONSTRAINT users_role_check;
UPDATE users SET role = 'USER' WHERE role = 'STUDENT';
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('USER', 'TUTOR', 'ADMIN'));
ALTER TABLE student_profiles RENAME TO user_profiles;

CREATE TABLE teacher_applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id),
    bio VARCHAR(2000) NOT NULL,
    subjects VARCHAR(500) NOT NULL,
    experience_years INTEGER NOT NULL CHECK (experience_years BETWEEN 0 AND 80),
    hourly_rate NUMERIC(8,2) NOT NULL CHECK (hourly_rate > 0),
    qualifications VARCHAR(2000) NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('PENDING','APPROVED','REJECTED')),
    review_note VARCHAR(1000),
    reviewed_by UUID REFERENCES users(id),
    reviewed_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_teacher_applications_status ON teacher_applications(status, created_at);
